import { inject, Injectable, Pipe, PipeTransform } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
class RelativeTimeClock {
  readonly now = toSignal(interval(30_000).pipe(map(() => Date.now())), { initialValue: Date.now() });
}

@Pipe({ name: 'relativeTime', standalone: true, pure: false })
export class RelativeTimePipe implements PipeTransform {
  private readonly clock = inject(RelativeTimeClock);
  private readonly calendarDate = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Manila',
  });
  transform(value: string | Date | null | undefined): string {
    if (!value) return '';
    const normalized =
      typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+$/.test(value) ? value + 'Z' : value;
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return '';
    const seconds = Math.max(0, Math.floor((this.clock.now() - date.getTime()) / 1000));
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
    const days = Math.floor(hours / 24);
    if (days <= 3) return `${days} day${days === 1 ? '' : 's'} ago`;
    return this.calendarDate.format(date);
  }
}
