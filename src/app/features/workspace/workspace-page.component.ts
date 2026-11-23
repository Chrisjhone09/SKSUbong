import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError, ApiService } from '../../core/services/api.service';
import { AuthStore } from '../../core/services/auth.store';
import { RelativeTimePipe } from '../../core/relative-time.pipe';
import { UiIconComponent } from '../../core/ui-icon.component';

import { ContentInteractionsComponent } from './content-interactions.component';
import { ImageGalleryComponent } from './image-gallery.component';
import { SocialPostComponent } from './social-post.component';

type Row = Record<string, any>;
@Component({
  selector: 'app-workspace-page',
  host: { class: 'sk-app' },
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RelativeTimePipe,
    UiIconComponent,
    ContentInteractionsComponent,
    ImageGalleryComponent,
    SocialPostComponent,
  ],
  templateUrl: './workspace-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspacePage {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly editorTitle = viewChild<ElementRef<HTMLHeadingElement>>('editorTitle');
  private readonly reportDialog = viewChild<ElementRef<HTMLDialogElement>>('reportDialog');
  private readonly userChangeDialog = viewChild<ElementRef<HTMLDialogElement>>('userChangeDialog');

  readonly account = this.auth.account;
  readonly permissions = this.auth.permissions;
  readonly menuOpen = signal(false);
  readonly showClassBrowser = signal(false);
  readonly pageDescriptions: Record<string, string> = {
    Home: 'Updates and conversations from your campus community.',
    'To Go': 'Explore campus places and discover upcoming events.',
    Announcements: 'Official notices from your school.',
    'Campus Info': 'Find campus services, guidelines, and contact information.',
    'My Class': 'Browse classes and keep up with teacher updates.',
    'Get to Know': 'Meet campus faculty, staff, and organization officers.',
    'Saved Items': 'Return to posts, places, events, and notices you’ve saved.',
    'My Account': 'Manage your profile and password.',
    'Reported Content': 'Review reports and record moderation decisions.',
    'User Accounts': 'Manage campus accounts, roles, and verification.',
    Permissions: 'Review the actions each role can perform.',
    'System Security': 'Manage posting and interactions across campus.',
    Database: 'View the connected database and schema information.',
  };
  page = signal('Home');
  rows = signal<Row[]>([]);
  registrationRequests = signal<Row[]>([]);
  businessNames = signal<string[]>([]);
  businessOptions = signal<Row[]>([]);
  pendingUserChange = signal<Row | null>(null);
  organizations = signal<Row[]>([]);
  details = signal<Row | null>(null);
  revisions = signal<Row[]>([]);
  busy = signal(false);
  loadingList = signal(false);
  error = signal('');
  notice = signal('');
  form = signal('');
  search = '';
  teacher = '';
  subject = '';
  section = '';
  profileId = '';
  announcementSort = 'newest';
  announcementAudience = '';
  kind = 'posts';
  draft: Row = {};
  readonly pictures = signal<string[]>([]);
  roles = [
    'Student',
    'Faculty',
    'Staff',
    'BusinessOwner',
    'OrganizationOfficer',
    'SchoolAdministrator',
  ];
  constructor() {
    this.route.paramMap.subscribe((params) => {
      const requestedPage = params.get('page') ?? this.auth.landing();
      const page = this.auth.pages().includes(requestedPage) ? requestedPage : this.auth.landing();
      if (page !== requestedPage) {
        void this.router.navigate(['/workspace', page], { replaceUrl: true });
        return;
      }
      void this.activate(page);
    });
    this.route.queryParamMap.subscribe((params) => {
      this.profileId = params.get('profile') ?? '';
      if (this.page() === 'Get to Know') {
        this.details.set(null);
        if (this.profileId) void this.performLoad();
      }
    });
  }
  async request<T = any>(path: string, method = 'GET', data?: unknown): Promise<T> {
    try {
      return await this.api.request(path, method, data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.auth.clear();
        await this.router.navigate(['/sign-in']);
      }
      throw error;
    }
  }
  async perform(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
  can(permission: string) {
    return this.auth.can(permission);
  }
  landing() {
    return this.auth.landing();
  }
  reportHistory(row: Row): Row[] {
    try {
      return JSON.parse(row['history'] || '[]');
    } catch {
      return [];
    }
  }
  pages() {
    return this.auth.pages();
  }
  initials() {
    return this.auth.initials();
  }
  roleLabel(role: string) {
    return role.replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  openProfile(userId: number) {
    void this.router.navigate(['/workspace', 'Get to Know'], { queryParams: { profile: userId } });
  }
  formTitle() {
    const titles: Record<string, string> = {
      post: 'Create a post',
      'edit-post': 'Edit post',
      place: this.draft['place_id'] ? 'Edit place' : 'Add a place',
      event: this.draft['event_id'] ? 'Edit event' : 'Create an event',
      directory: this.draft['directory_id'] ? 'Edit directory entry' : 'Add a directory entry',
      update: 'Publish a class update',
      'class': 'Create a class',
      announcement: this.draft['announcement_id'] ? 'Edit announcement' : 'Create an announcement',
      information: this.draft['information_id']
        ? 'Edit campus information'
        : 'Add campus information',
      'meeting-status': 'Update class status',
      report: 'Report content',
      resolution: 'Review report',
      profile: 'Edit profile',
      password: 'Change password',
    };
    return titles[this.form()];
  }
  private async activate(page: string) {
    this.page.set(page);
    this.menuOpen.set(false);
    this.form.set('');
    this.showClassBrowser.set(false);
    this.details.set(null);
    this.revisions.set([]);
    this.rows.set([]);
    this.visibleFeedCount.set(15);
    this.registrationRequests.set([]);
    this.search = '';
    this.teacher = '';
    this.subject = '';
    this.section = '';
    if (page === 'To Go') this.kind = 'places';
    if (page === 'Announcements') this.kind = 'announcements';
    if (page === 'Saved Items') this.kind = 'posts';
    await this.performLoad();
  }
  async performLoad() {
    this.error.set('');
    try {
      await this.load();
    } catch (error) {
      this.error.set((error as Error).message);
    }
  }
  async load() {
    const currentPage = this.page();
    const currentKind = this.kind;
    const paths: Record<string, string> = {
      Home: '/feed',
      'To Go': '/content/' + this.kind,
      Announcements: '/content/announcements',
      'Campus Info': '/information',
      'My Class': '/classes',
      'Get to Know': '/directory',
      'Saved Items': '/saved/' + this.kind,
      'Reported Content': '/admin/reports',
      'User Accounts': '/admin/users',
      Permissions: '/admin/permissions',
      'System Security': '/admin/settings',
      Database: '/admin/database',
    };
    if (this.page() === 'My Account') {
      this.rows.set([]);
      if (this.account()?.role === 'BusinessOwner')
        this.businessNames.set(await this.request<string[]>('/me/businesses'));
      return;
    }
    this.loadingList.set(true);
    const stillCurrent = () =>
      this.page() === currentPage && this.kind === currentKind;
    try {
      const data = await this.request(paths[currentPage]);
      if (!stillCurrent()) return;
      const loadedRows = Array.isArray(data) ? data : [data];
      this.rows.set(loadedRows.map(row => ({
        ...row,
        business_names_text: (row['business_names'] ?? []).join(', '),
      })));
      if (currentPage === 'To Go' && this.account()?.role === 'BusinessOwner')
        this.businessOptions.set(await this.request<Row[]>('/me/businesses/options'));
      if (currentPage === 'Get to Know' && this.profileId) {
        const profile = await this.request<Row>(`/users/${encodeURIComponent(this.profileId)}/profile`);
        if (stillCurrent() && this.profileId === String(profile['user_id']))
          this.details.set({ ...profile, kind: 'profile', id: profile['user_id'] });
      }
      if (currentPage === 'User Accounts' && stillCurrent()) {
        this.registrationRequests.set(await this.request<Row[]>('/admin/registrations'));
      }
      if (this.can('organizations.publish')) {
        const organizations = await this.request<Row[]>('/organizations/mine');
        if (stillCurrent()) this.organizations.set(organizations);
      }
    } finally {
      if (stillCurrent()) this.loadingList.set(false);
    }
  }
  filtered() {
    const q = this.search.toLowerCase();
    const matches = this.rows().filter(
      (r) =>
        JSON.stringify(r).toLowerCase().includes(q),
    );
    if (this.page() === 'My Class') {
      const classes = matches.filter(r =>
      (!this.teacher || String(r['faculty_user_id']) === this.teacher) &&
      (!this.subject || r['subject'] === this.subject) &&
      (!this.section || r['section'] === this.section));
      return this.account()?.role === 'Student'
        ? classes.filter(r => r['enrolled'])
        : classes;
    }
    if (this.page() !== 'Announcements') return matches;
    const announcements = matches.filter(
      (r) => !this.announcementAudience || r['audience'] === this.announcementAudience,
    );
    return this.announcementSort === 'oldest' ? announcements.reverse() : announcements;
  }
  classCandidates() {
    const q = this.search.toLowerCase();
    return this.rows().filter(r =>
      !r['enrolled'] &&
      JSON.stringify(r).toLowerCase().includes(q) &&
      (!this.teacher || String(r['faculty_user_id']) === this.teacher) &&
      (!this.subject || r['subject'] === this.subject) &&
      (!this.section || r['section'] === this.section));
  }
  openAddClass() {
    this.showClassBrowser.set(true);
  }
  closeAddClass() {
    this.showClassBrowser.set(false);
  }
  readonly visibleFeedCount = signal(15);
  showMorePosts() {
    this.visibleFeedCount.update(count => count + 15);
  }
  isFeed() {
    return this.page() === 'Home';
  }
  isExplore() {
    return this.page() === 'To Go';
  }
  canPostPlace() {
    return this.can('official.manage') || (['Staff', 'BusinessOwner'].includes(this.account()?.role ?? '') && this.can('posts.write'));
  }
  addBusinessName() { this.businessNames.update(names => [...names, '']); }
  removeBusinessName(index: number) { this.businessNames.update(names => names.filter((_, i) => i !== index)); }
  async saveBusinessNames() {
    await this.perform(async () => {
      await this.request('/me/businesses', 'PUT', { names: this.businessNames().map(name => name.trim()).filter(Boolean) });
      this.businessNames.set(await this.request<string[]>('/me/businesses'));
      this.notice.set('Business names saved.');
    });
  }
  canPostAnnouncement() {
    return this.account()?.role === 'SchoolAdministrator' ? this.can('official.manage')
      : this.account()?.role === 'OrganizationOfficer' && this.can('organizations.publish');
  }
  hasFilters() {
    return !!(this.search ||
      (this.page() === 'Announcements' && this.announcementAudience) ||
      (this.page() === 'My Class' && (this.teacher || this.subject || this.section)));
  }
  clearFilters() {
    this.search = this.announcementAudience = this.teacher = this.subject = this.section = '';
  }
  emptyMessage() {
    if (this.hasFilters()) return 'No matching results';
    return ({
      Home: 'No posts yet',
      'To Go': this.kind === 'events' ? 'No events listed yet' : 'No places listed yet',
      Announcements: 'No announcements available',
      'My Class': 'No classes found',
      'Reported Content': 'No reports to review',
      'Saved Items': 'No saved ' + this.kind,
    } as Record<string, string>)[this.page()] ?? 'Nothing to show yet';
  }
  classInstructors(): Row[] {
    return this.rows().filter((row, index, rows) =>
      rows.findIndex(other => other['faculty_user_id'] === row['faculty_user_id']) === index);
  }
  classSubjects(): string[] {
    return [...new Set(this.rows().filter(row => !this.teacher || String(row['faculty_user_id']) === this.teacher)
      .map(row => String(row['subject'])))];
  }
  classSections(): string[] {
    return [...new Set(this.rows().filter(row =>
      (!this.teacher || String(row['faculty_user_id']) === this.teacher) &&
      (!this.subject || row['subject'] === this.subject)).map(row => String(row['section'])))];
  }
  async tab(kind: string) {
    this.kind = kind;
    this.details.set(null);
    this.form.set('');
    await this.performLoad();
  }
  openForm(type: string, row?: Row) {
    if (type === 'place' && this.account()?.role === 'BusinessOwner')
      void this.request<Row[]>('/me/businesses/options').then(options => {
        this.businessOptions.set(options);
        if (this.form() === 'place' && !this.draft['business_id'] && options.length === 1)
          this.draft['business_id'] = options[0]['id'];
      })
        .catch(error => this.error.set((error as Error).message));
    this.form.set(type);
    this.pictures.set([]);
    this.draft = {
      isAnonymous: false,
      organizationId: null,
      category: 'Services',
      status: 'Published',
      audience: 'All students',
      type: 'Comment',
      rating: 5,
      action: 'Retain',
      ...row,
    };
    if (row?.['kind'] === 'places' && type === 'place') {
      this.draft['place_id'] = row['place_id'] ?? row['id'];
      this.draft['description'] = row['description'] ?? row['content'];
    }
    if (type === 'place' && this.account()?.role === 'BusinessOwner' && !this.draft['business_id'] && this.businessOptions().length === 1)
      this.draft['business_id'] = this.businessOptions()[0]['id'];
    if (row && type === 'directory') this.draft['name'] = row['full_name'];
    if (row && type === 'announcement') this.draft['content'] = this.combinedText(row);
    if (row?.['event_id'] && type === 'event') {
      this.draft['organizationId'] = row['organization_id'];
      this.draft['start'] = this.localInputDate(row['start_datetime']);
      this.draft['end'] = this.localInputDate(row['end_datetime']);
    }
    afterNextRender(() => {
      const dialog = this.reportDialog()?.nativeElement;
      if (dialog && !dialog.open) dialog.showModal();
      this.editorTitle()?.nativeElement.focus();
    }, { injector: this.injector });
  }
  private localInputDate(date: string): string {
    const dateTime = new Date(this.absoluteTime(date));
    return new Date(dateTime.getTime() - dateTime.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  absoluteTime(date: string): string {
    return /Z$|[+-]\d{2}:\d{2}$/.test(date) ? date : date + 'Z';
  }
  todayForCampus(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  report(kind: string, row: Row) {
    this.details.set({ ...row, kind, id: this.id(row) });
    this.openForm('report');
  }
  async deleteContent(path: string, row: Row) {
    if (!window.confirm(`Delete "${this.rowTitle(row)}"?`)) return;
    await this.perform(async () => {
      await this.request(path, 'DELETE');
      this.details.set(null);
      await this.load();
      this.notice.set('Item deleted.');
    });
  }
  rowTitle(row: Row) {
    return row['title'] || row['name'] || row['full_name'] || row['subject'] || '';
  }
  combinedText(row: Row): string {
    const body = String(row['content'] ?? '');
    const title = String(row['title'] ?? '');
    return title && !body.startsWith(title) ? title + '\n\n' + body : body;
  }
  rowKey(row: Row): string {
    if (row['directory_id']) return 'directory:' + row['directory_id'];
    if (row['user_id']) return 'user:' + row['user_id'];
    if (row['class_id']) return 'class:' + row['class_id'];
    return (row['kind'] ?? this.kind) + ':' + this.id(row);
  }
  async pickImages(event: Event) {
    const field = event.target as HTMLInputElement;
    const files = Array.from(field.files ?? []);
    field.value = '';
    const limit = this.form() === 'profile' ? 1 : 4;
    if (
      this.pictures().length + files.length > limit ||
      files.some(
        (file) => !['image/jpeg', 'image/png'].includes(file.type) || file.size > 3 * 1024 * 1024,
      )
    ) {
      this.error.set(`Select up to ${limit} JPEG or PNG images, each at most 3 MB.`);
      return;
    }
    const draft = this.draft;
    await this.perform(async () => {
      const previews = await Promise.all(
        files.map(
          (file) =>
            new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(new Error('The image could not be read.'));
              reader.readAsDataURL(file);
            }),
        ),
      );
      if (this.draft === draft) this.pictures.update((current) => [...current, ...previews]);
    });
  }
  removePicture(index: number) {
    this.pictures.update((current) => current.filter((_, position) => position !== index));
  }
  id(row: Row) {
    return (
      row['id'] || row['post_id'] || row['place_id'] || row['event_id'] || row['announcement_id']
    );
  }
  async open(row: Row) {
    await this.perform(async () => {
      let item = row;
      const itemKind =
        this.page() === 'Home'
          ? row['kind']
          : this.page() === 'Announcements'
            ? 'announcements'
            : this.kind;
      if (this.page() === 'Saved Items') {
        const all = await this.request('/content/' + itemKind);
        item = all.find((r: Row) => this.id(r) === row['id']);
        if (!item) throw new Error('This saved item is no longer available.');
      }
      this.details.set({ ...item, kind: itemKind, id: this.id(item) });
      this.form.set('');
    });
  }
  async deletePost(row: Row) {
    if (!window.confirm('Delete this ' + (row['kind'] === 'places' ? 'place' : 'post') + '?')) return;
    await this.perform(async () => {
      await this.request((row['kind'] === 'places' ? '/admin/places/' : '/posts/') + this.id(row), 'DELETE');
      this.details.set(null);
      await this.load();
      this.notice.set('Post deleted.');
    });
  }
  async saveBookmark(saved = true, row = this.details()) {
    await this.perform(async () => {
      const d = row!;
      await this.request(`/content/${d['kind']}/${d['id']}/saved`, 'PUT', { saved });
      this.notice.set(saved ? 'Item saved.' : 'Bookmark removed.');
    });
  }
  async enroll(row: Row) {
    await this.perform(async () => {
      await this.request(`/classes/${row['class_id']}/enroll`, 'POST', {});
      await this.load();
      this.notice.set('Class added. Its updates now appear in your Home feed.');
    });
  }
  async submit() {
    await this.perform(async () => {
      const type = this.form();
      const d = this.draft;
      const detail = this.details();
      const pictures = this.pictures().map((image) => image.split(',')[1]);
      const attachments = pictures.length || d['clearImages'] ? pictures : undefined;
      if (type === 'post')
        await this.request('/posts', 'POST', {
          ...d,
          images: pictures,
          organizationId: d['organizationId'] ? Number(d['organizationId']) : null,
        });
      if (type === 'edit-post')
        await this.request('/posts/' + this.id(d), 'PUT', {
          content: d['content'],
          images: attachments,
        });
      if (type === 'event')
        await this.request(
          '/events' + (d['event_id'] ? '/' + d['event_id'] : ''),
          d['event_id'] ? 'PUT' : 'POST',
          {
            ...d,
            organizationId: Number(d['organizationId']),
            images: attachments,
            start: new Date(d['start']).toISOString(),
            end: new Date(d['end']).toISOString(),
          },
        );
      if (type === 'meeting-status')
        await this.request(`/classes/${d['class_id']}/meeting-status`, 'PUT', {
          date: d['date'],
          status: d['status'],
          instructions: d['instructions'],
          rescheduledAt: d['status'] === 'Rescheduled' && d['rescheduledAt']
            ? d['rescheduledAt'] + ':00+08:00'
            : null,
        });
      if (type === 'class') await this.request('/classes', 'POST', d);
      if (type === 'update') await this.request(`/classes/${d['class_id']}/updates`, 'POST', d);
      if (type === 'announcement')
        await this.request(
          '/admin/announcements' + (d['announcement_id'] ? '/' + d['announcement_id'] : ''),
          d['announcement_id'] ? 'PUT' : 'POST',
          { audience: d['audience'], content: d['content'], images: attachments },
        );
      if (type === 'directory' || type === 'place') {
        const id = type === 'directory' ? d['directory_id'] : d['place_id'];
        await this.request(
          type === 'directory'
            ? '/admin/directory' + (id ? '/' + id : '')
            : '/admin/places' + (id ? '/' + id : ''),
          id ? 'PUT' : 'POST',
          { ...d, images: attachments, ...(type === 'place' ? { businessId: d['business_id'] ? Number(d['business_id']) : null } : {}) },
        );
      }
      if (type === 'information')
        await this.request(
          '/admin/information' + (d['information_id'] ? '/' + d['information_id'] : ''),
          d['information_id'] ? 'PUT' : 'POST',
          { ...d, images: attachments },
        );
      if (type === 'resolution')
        await this.request(`/admin/reports/${d['report_id']}/resolve`, 'POST', d);
      if (type === 'report')
        await this.request('/reports', 'POST', { ...d, kind: detail!['kind'], id: detail!['id'] });
      if (type === 'profile' || type === 'password') {
        if (type === 'password' && (!d['currentPassword'] || !d['newPassword']))
          throw new Error('Enter your current and new passwords.');
        if (type === 'password' && d['newPassword'] !== d['confirmPassword'])
          throw new Error('The new passwords do not match.');
        await this.request('/profile', 'PUT', type === 'password'
          ? { fullName: this.account()!.full_name, currentPassword: d['currentPassword'], newPassword: d['newPassword'] }
          : { fullName: d['fullName'], schoolId: d['schoolId'], images: attachments });
        const me = await this.request('/me');
        this.auth.account.set(me.account);
      }
      this.form.set('');
      if (type === 'edit-post' || type === 'report') this.details.set(null);
      await this.load();
      this.notice.set(
        type === 'report' ? 'Your report was submitted.'
          : type === 'announcement' && this.account()?.role === 'OrganizationOfficer'
            ? 'Announcement submitted for school administrator review.'
            : 'Changes saved successfully.',
      );
    });
  }
  async announcementStatus(row: Row) {
    if (row['status'] === 'Published' && !window.confirm('Delete this announcement?')) return;
    await this.perform(async () => {
      await this.request('/admin/announcements/' + row['announcement_id'] + '/status', 'PUT', {
        status: row['status'] === 'Published' ? 'Inactive' : 'Published',
      });
      await this.load();
    });
  }
  async reviewAnnouncement(row: Row, status: 'Approved' | 'Rejected') {
    await this.perform(async () => {
      await this.request(`/admin/announcements/${row['announcement_id']}/review`, 'PUT', { status });
      await this.load();
      this.notice.set(status === 'Approved' ? 'Announcement approved and published.' : 'Announcement rejected.');
    });
  }
  async updateUser(row: Row) {
    this.pendingUserChange.set(row);
    this.userChangeDialog()?.nativeElement.showModal();
  }
  closeUserChangeDialog() {
    this.userChangeDialog()?.nativeElement.close();
    this.pendingUserChange.set(null);
  }
  async confirmUserChange() {
    const row = this.pendingUserChange();
    if (!row) return;
    await this.perform(async () => {
      await this.request('/admin/users/' + row['user_id'], 'PUT', {
        role: row['role'],
        accountStatus: row['account_status'],
        verificationStatus: row['verification_status'],
        email: row['email'],
        newPassword: row['new_password'] || null,
        businessNames: row['role'] === 'BusinessOwner'
          ? String(row['business_names_text'] ?? '').split(',').map((name: string) => name.trim()).filter(Boolean)
          : null,
      });
      this.closeUserChangeDialog();
      await this.load();
      this.notice.set('Account and verified profile updated.');
    });
  }
  async approveRegistration(row: Row) {
    await this.perform(async () => {
      await this.request(`/admin/users/${row['user_id']}/approve`, 'POST', {
        role: row['role'],
      });
      await this.load();
      this.notice.set(`${row['full_name']} was approved as ${this.roleLabel(row['role'])}.`);
    });
  }
  async rejectRegistrationRequest(row: Row) {
    if (!window.confirm(`Reject the registration from ${row['full_name']}? They will need to apply again.`)) return;
    await this.perform(async () => {
      await this.request('/admin/registrations/reject', 'POST', { email: row['email'] });
      await this.load();
      this.notice.set('Registration rejected. The applicant may apply again.');
    });
  }
  async verifyRegistrationManually(row: Row) {
    if (!window.confirm(`Manually verify ${row['email']}? This bypasses the email code.`)) return;
    await this.perform(async () => {
      await this.request('/admin/registrations/verify', 'POST', { email: row['email'] });
      await this.load();
      this.notice.set(`${row['full_name']}'s email was verified manually.`);
    });
  }
  async rejectRegistration(row: Row) {
    if (!window.confirm(`Reject ${row['full_name']}'s registration?`)) return;
    await this.perform(async () => {
      await this.request(`/admin/users/${row['user_id']}/reject`, 'POST', {});
      await this.load();
      this.notice.set('Registration rejected. The account cannot sign in.');
    });
  }
  async deleteUser(row: Row) {
    if (!window.confirm(`Deactivate ${row['full_name']}? Their history will be retained.`)) return;
    await this.perform(async () => {
      await this.request(`/admin/users/${row['user_id']}`, 'DELETE');
      await this.load();
      this.notice.set('Account deactivated. Its history was retained.');
    });
  }
  async deleteOwnAccount() {
    if (!window.confirm('Deactivate your System Administrator account? You will be signed out immediately.')) return;
    await this.perform(async () => {
      await this.request('/profile', 'DELETE');
      this.auth.clear();
      await this.router.navigate(['/sign-in']);
    });
  }

  async togglePermission(row: Row) {
    await this.perform(async () => {
      await this.request('/admin/permissions', 'PUT', {
        role: row['role'],
        permission: row['permission'],
        enabled: !row['enabled'],
      });
      await this.load();
    });
  }
  async toggleSetting(row: Row) {
    await this.perform(async () => {
      await this.request('/admin/settings', 'PUT', {
        key: row['setting_key'],
        value: row['setting_value'] === 'true' ? 'false' : 'true',
      });
      await this.load();
    });
  }
  async history(row: Row) {
    await this.perform(async () => {
      this.details.set(row);
      this.revisions.set(
        await this.request(`/admin/information/${row['information_id']}/revisions`),
      );
    });
  }
  async restoreRevision(row: Row) {
    await this.perform(async () => {
      await this.request(
        `/admin/information/${row['information_id']}/restore/${row['revision_id']}`,
        'POST',
        {},
      );
      this.revisions.set(
        await this.request(`/admin/information/${row['information_id']}/revisions`),
      );
      await this.load();
      this.notice.set('Revision restored. A new history entry records this change.');
    });
  }
  async logout() {
    await this.perform(async () => {
      await this.auth.logout();
      this.form.set('');
      this.details.set(null);
      this.rows.set([]);
      await this.router.navigate(['/sign-in']);
    });
  }
}
