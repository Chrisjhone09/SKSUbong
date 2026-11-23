import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-register',
  imports: [FormsModule, RouterLink],
  templateUrl: './register.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly role = ({ student: 'Student', faculty: 'Faculty', staff: 'Staff', business: 'BusinessOwner' } as Record<string, string>)[this.route.snapshot.paramMap.get('role') ?? ''] ?? '';
  readonly roleLabel = this.role === 'BusinessOwner' ? 'Business owner' : this.role;
  private resendAt = 0;
  readonly resendSeconds = signal(0);
  constructor() {
    interval(1000).pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => {
      this.resendSeconds.set(Math.max(0, Math.ceil((this.resendAt - Date.now()) / 1000)));
    });
  }
  private startResendCountdown() {
    this.resendAt = Date.now() + 60_000;
    this.resendSeconds.set(60);
  }
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly challenge = signal('');
  readonly verified = signal(false);
  readonly showPassword = signal(false);
  code = '';
  firstName = '';
  middleName = '';
  lastName = '';
  schoolId = '';
  email = '';
  password = '';
  image = '';
  imagePreview = '';
  businessNames = [''];
  addBusinessName() { this.businessNames.push(''); }
  removeBusinessName(index: number) { this.businessNames.splice(index, 1); }
  async chooseImage(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 3 * 1024 * 1024) {
      this.error.set('Choose a JPEG or PNG picture up to 3 MB.');
      field.value = '';
      return;
    }
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('The picture could not be read.'));
      reader.readAsDataURL(file);
    });
    this.imagePreview = data;
    this.image = data.split(',')[1];
    this.error.set('');
  }
  async register(): Promise<void> {
    if (this.busy()) return;
    if (!this.role) return;
    if (!new RegExp(this.role === 'BusinessOwner' ? '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' : '^[^\\s@]+@sksu\\.edu\\.ph$', 'i').test(this.email.trim())) {
      this.error.set(this.role === 'BusinessOwner' ? 'Enter a valid email address.' : 'Use your @sksu.edu.ph email address.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const result = await this.api.post<{
        challenge: string;
        delivered: boolean;
        message: string;
      }>('/register', {
        firstName: this.firstName,
        middleName: this.middleName || null,
        lastName: this.lastName,
        schoolId: this.schoolId,
        role: this.role,
        businessNames: this.role === 'BusinessOwner' ? this.businessNames.map(name => name.trim()).filter(Boolean) : [],
        email: this.email,
        password: this.password,
        image: this.image || null,
      });
      this.challenge.set(result.challenge);
      this.startResendCountdown();
      (result.delivered ? this.notice : this.error).set(result.message);
      this.password = '';
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
  async verify(resend = false): Promise<void> {
    if (this.busy() || (resend && this.resendSeconds() > 0)) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      const result = await this.api.post<{ delivered?: boolean; message: string }>(
        resend ? '/register/resend' : '/register/verify',
        { challenge: this.challenge(), ...(resend ? {} : { code: this.code }) },
      );
      (result.delivered === false ? this.error : this.notice).set(result.message);
      if (!resend) this.verified.set(true);
      if (resend) {
        this.code = '';
        this.startResendCountdown();
      }
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
