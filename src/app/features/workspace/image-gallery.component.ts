import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

@Component({
  selector: 'app-image-gallery',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (images().length) {
      <div class="image-gallery" [class.image-gallery-grid-mode]="images().length > 1" (keydown.arrowleft)="move(-1)" (keydown.arrowright)="move(1)"
        (touchstart)="touchStart = $event.changedTouches[0].clientX"
        (touchend)="swipe($event)">
        @if (images().length === 1) {
          <button class="gallery-open" type="button" aria-label="Enlarge image" (click)="openAt(0, viewer)">
            <img [src]="currentImage()" alt="" loading="lazy" />
          </button>
        } @else {
          <div class="image-gallery-grid">
            @for (image of images().slice(0, 4); track image; let index = $index) {
              <button type="button" class="gallery-tile" (click)="openAt(index, viewer)" [attr.aria-label]="'Open image ' + (index + 1)">
                <img [src]="image" alt="" loading="lazy" />
                @if (index === 3 && images().length > 4) {
                  <span class="gallery-more">+{{ images().length - 4 }}</span>
                }
              </button>
            }
          </div>
        }
        <dialog #viewer class="gallery-viewer" aria-label="Image viewer">
          <button type="button" (click)="viewer.close()" autofocus>Close image</button>
          <img [src]="currentImage()" [alt]="'Image ' + ((position() % images().length) + 1)" />
          @if (images().length > 1) {
            <div class="gallery-navigation">
              <button type="button" (click)="move(-1)">Previous</button>
              <button type="button" (click)="move(1)">Next</button>
            </div>
          }
        </dialog>
        @if (images().length > 1) {
          <div class="gallery-navigation">
            <button type="button" aria-label="Previous image" (click)="move(-1)">‹</button>
            <span aria-live="polite"
              >{{ (position() % images().length) + 1 }} / {{ images().length }}</span
            >
            <button type="button" aria-label="Next image" (click)="move(1)">›</button>
          </div>
        }
      </div>
    }
  `,
})
export class ImageGalleryComponent {
  readonly images = input<string[]>([]);
  readonly position = signal(0);
  touchStart = 0;

  currentImage() {
    return this.images()[this.position() % this.images().length];
  }

  swipe(event: TouchEvent) {
    const distance = event.changedTouches[0].clientX - this.touchStart;
    if (Math.abs(distance) > 50) this.move(distance > 0 ? -1 : 1);
  }

  move(delta: number) {
    const count = this.images().length;
    if (count < 2) return;
    this.position.update((index) => (index + delta + count) % count);
  }

  openAt(index: number, viewer: HTMLDialogElement) {
    this.position.set(index);
    viewer.showModal();
  }
}
