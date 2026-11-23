import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class BusinessRatingUpdates {
  readonly changed = signal<{ businessId: number } | null>(null);

  notify(businessId: number) {
    this.changed.set({ businessId });
  }
}
