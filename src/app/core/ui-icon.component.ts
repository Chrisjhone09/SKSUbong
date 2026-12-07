import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-ui-icon',
  host: { 'aria-hidden': 'true' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
    >
      <path [attr.d]="paths[name()]" />
    </svg>
  `,
})
export class UiIconComponent {
  readonly name = input.required<string>();

  protected readonly paths: Readonly<Record<string, string>> = {
    Home: 'm3 10 9-7 9 7M5 9v11h14V9m-10 11v-6h6v6',
    'To Go': 'M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 0 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    Announcements: 'M3 10v5h5l11 4V6L8 10H3Zm5 5 2 6m9-11h2m-2 5h2',
    'Campus Info': 'M5 4.5A2.5 2.5 0 0 1 7.5 2H20v16H7.5A2.5 2.5 0 0 0 5 20.5v-16ZM5 20.5A2.5 2.5 0 0 1 7.5 18H20M14 13l5-5 2 2-5 5-3 1 1-3Z',
    'My Class': 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14',
    'Get to Know':
      'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-4a4 4 0 0 1 0 8',
    'Saved Items': 'M6 4h12v17l-6-4-6 4V4Z',
    Notifications: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0',
    Profile: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 18c2-5 10-5 12 0',
    Post: 'M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5',
    'My Account':
      'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-6-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 18c2-5 10-5 12 0',
    'Reported Content': 'M5 21V3m0 1c4-3 9 3 14 0v11c-5 3-10-3-14 0',
    'User Accounts':
      'M4 5h16v14H4V5Zm5 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm-3 4c0-3 6-3 6 0m2-6h3m-3 4h3',
    Permissions: 'M15 3a5 5 0 0 0-4.8 6.3L3 16.5V21h4v-2h3v-2.5l3.7-3.7A5 5 0 1 0 15 3Zm2 5h.01',
    'System Security': 'M12 22S4 18 4 11V6l8-4 8 4v5c0 7-8 11-8 11Zm-3-10 2 2 4-4',
    Database:
      'M20 6c0 2-3.6 3-8 3S4 8 4 6s3.6-3 8-3 8 1 8 3Zm0 0v12c0 2-3.6 3-8 3s-8-1-8-3V6m16 6c0 2-3.6 3-8 3s-8-1-8-3',
    menu: 'M4 6h16M4 12h16M4 18h16',
    close: 'm6 6 12 12M18 6 6 18',
    logout: 'M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m4-4 4-4-4-4m-5 4h11',
    search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-2 4 5 5',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    chevron: 'm9 6 6 6-6 6',
    plus: 'M12 5v14M5 12h14',
    calendar: 'M4 6h16v14H4V6Zm0 5h16M8 3v5m8-5v5',
  };
}
