import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';

type UserDetails = Record<string, any>;

@Component({
  selector: 'app-user-details',
  imports: [FormsModule, RouterLink],
  templateUrl: './user-details.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserDetailsComponent {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly auth = inject(AuthStore);
  readonly busy = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly notice = signal('');
  readonly user = signal<UserDetails | null>(null);
  readonly roles = ['Student', 'Faculty', 'Staff', 'BusinessOwner', 'OrganizationOfficer', 'SchoolAdministrator'];
  readonly userId = Number(this.route.snapshot.paramMap.get('id'));
  newPassword = '';

  constructor() { void this.load(); }

  async load(): Promise<void> {
    try { this.user.set(await this.api.get<UserDetails>(`/admin/users/${this.userId}`)); }
    catch (error) { this.error.set((error as Error).message); }
    finally { this.loading.set(false); }
  }

  roleLabel(role: string): string {
    return role === 'OrganizationOfficer'
      ? 'Organization Officer'
      : role.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  roleChanged(role: string, row: UserDetails): void {
    if (role !== 'Student') row['school_id'] = '';
  }

  async save(): Promise<void> {
    const row = this.user();
    if (!row || this.busy()) return;
    this.busy.set(true); this.error.set(''); this.notice.set('');
    try {
      await this.api.put(`/admin/users/${this.userId}`, {
        role: row['role'], accountStatus: row['account_status'], verificationStatus: row['verification_status'],
        email: row['email'], fullName: row['full_name'], schoolId: row['school_id'],
        newPassword: this.newPassword || null,
        businessNames: row['role'] === 'BusinessOwner' ? String(row['business_names_text'] ?? '').split(',').map((name: string) => name.trim()).filter(Boolean) : null,
      });
      this.newPassword = ''; this.notice.set('User details saved successfully.'); await this.load();
    } catch (error) { this.error.set((error as Error).message); }
    finally { this.busy.set(false); }
  }

  async delete(): Promise<void> {
    const row = this.user();
    if (!row || this.busy() || !window.confirm(`Permanently delete ${row['full_name']} and all related records?`)) return;
    this.busy.set(true); this.error.set('');
    try { await this.api.delete(`/admin/users/${this.userId}`); await this.router.navigate(['/workspace/User Accounts']); }
    catch (error) { this.error.set((error as Error).message); this.busy.set(false); }
  }
}
