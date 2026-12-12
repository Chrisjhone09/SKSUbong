import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RelativeTimePipe } from '../../core/relative-time.pipe';
import { ContentInteractionsComponent } from './content-interactions.component';
import { ImageGalleryComponent } from './image-gallery.component';
import { MentionTextComponent } from './mention-text.component';

@Component({
  selector: 'app-social-post',
  templateUrl: './social-post.component.html',
  imports: [DatePipe, DecimalPipe, RelativeTimePipe, ContentInteractionsComponent, ImageGalleryComponent, MentionTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SocialPostComponent {
  readonly post = input.required<Record<string, any>>();
  readonly openComments = input(false);
  readonly saved = input(false);
  readonly profile = output<number>();
  readonly edit = output<void>();
  readonly remove = output<void>();
  readonly report = output<void>();
  readonly save = output<void>();

  roleLabel(role: string): string {
    return role === 'OrganizationOfficer'
      ? 'Organization Officer'
      : role.replace(/([a-z])([A-Z])/g, '$1 $2');
  }
}
