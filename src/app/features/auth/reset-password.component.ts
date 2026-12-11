import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';

@Component({
  selector: 'app-reset-password',
  imports: [FormsModule, RouterLink],
  templateUrl: './reset-password.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly showPassword = signal(false);
  readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  password = '';
  confirmPassword = '';

  async reset(): Promise<void> {
    if (this.busy()) return;
    this.error.set(''); this.success.set('');
    if (!this.token) { this.error.set('This reset link is invalid or expired.'); return; }
    if (this.password.length < 12) { this.error.set('Use a password between 12 and 128 characters.'); return; }
    if (this.password !== this.confirmPassword) { this.error.set('Passwords do not match.'); return; }
    this.busy.set(true);
    try {
      const result = await this.api.post<{ message: string }>('/reset-password', { token: this.token, newPassword: this.password });
      this.success.set(result.message); this.password = ''; this.confirmPassword = '';
    } catch (error) { this.error.set((error as Error).message); }
    finally { this.busy.set(false); }
  }
}
