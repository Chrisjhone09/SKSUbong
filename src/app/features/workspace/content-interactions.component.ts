import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { RelativeTimePipe } from '../../core/relative-time.pipe';
import { BusinessRatingUpdates } from './business-rating-updates.service';

interface Interactions {
  summary: {
    upvotes: number;
    downvotes: number;
    rating: number | null;
    rating_count: number;
    recommendation_count: number;
  } | null;
  mine: { interaction_type: string; rating: number | null }[];
  comments: { interaction_id: number; parent_interaction_id: number | null; user_id: number; full_name: string; profile_picture?: string | null; comment: string; created_at: string; edited_at?: string | null; can_edit: boolean }[];
}

@Component({
  selector: 'app-content-interactions',
  imports: [DecimalPipe, FormsModule, RelativeTimePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="interaction-bar" aria-label="Comments and business rating">
      @if (kind() === 'posts') {
        <button
          type="button"
          [disabled]="busy()"
          [attr.aria-pressed]="selected('Upvote')"
          aria-label="Upvote"
          (click)="submit('Upvote')"
        >↑</button>
        <span class="vote-score" aria-label="Vote score">{{ score() }}</span>
        <button
          type="button"
          [disabled]="busy()"
          [attr.aria-pressed]="selected('Downvote')"
          aria-label="Downvote"
          (click)="submit('Downvote')"
        >↓</button>
      }
      <button
        type="button"
        [attr.aria-expanded]="showComments()"
        (click)="showComments.set(!showComments())"
      >
        Comments ({{ data()?.comments?.length ?? 0 }})
      </button>
      @if (ratings()) {
        @for (star of stars; track star) {
          <button
            type="button"
            class="star"
            [disabled]="busy()"
            [attr.aria-label]="'Rate ' + star + ' out of 5'"
            [attr.aria-pressed]="rating() === star"
            (click)="submit('Rating', star)"
          >
            {{ star <= rating() ? '★' : '☆' }}
          </button>
        }
        <span aria-label="Average business rating"
          >Average {{ (data()?.summary?.rating | number: '1.1-1') ?? '—' }}
          @if (data()?.summary?.rating_count; as count) {
            ({{ count }})
          }
        </span>
      }
    </div>
    @if (showComments()) {
      <div class="comments-header">
        <div>
          <span class="eyebrow">Conversation</span>
          <h3>Comments <span>{{ data()?.comments?.length ?? 0 }}</span></h3>
        </div>
        <span class="muted">Be respectful and helpful.</span>
      </div>
      @for (entry of topLevelComments(); track entry.interaction_id) {
        <article class="comment" [class.reply-comment]="entry.parent_interaction_id">
          <div class="comment-main">
            <button type="button" class="comment-avatar" (click)="openProfile(entry.user_id)" [attr.aria-label]="'Open ' + entry.full_name + ' profile'">
              @if (entry.profile_picture) { <img [src]="entry.profile_picture" alt="" /> } @else { {{ entry.full_name.slice(0, 1) }} }
            </button>
            <div class="comment-body">
              <div class="comment-meta">
                <button type="button" class="comment-author" (click)="openProfile(entry.user_id)">
                  <strong>{{ entry.full_name }}</strong>
                </button>
                @if (entry.can_edit) { <span class="comment-you">You</span> }
                <small>{{ entry.created_at | relativeTime }} @if (entry.edited_at) { · edited }</small>
              </div>
              <p>{{ entry.comment }}</p>
            </div>
          </div>
          <div class="comment-actions">
            @if (kind() === 'posts') {
              <button type="button" (click)="replyTo.set(entry.interaction_id)">Reply</button>
              @if (entry.can_edit) { <button type="button" (click)="startEdit(entry)">Edit</button> }
            }
            <button type="button" (click)="report(entry)">Report</button>
          </div>
          @if (replyTo() === entry.interaction_id) {
            <form class="comment-form nested-form" (ngSubmit)="submitReply(entry.interaction_id)">
              <span class="replying-to">Replying to {{ entry.full_name }}</span>
              <textarea name="reply" [(ngModel)]="replyText" rows="2" maxlength="2000" placeholder="Write a reply…"></textarea>
              <div class="comment-form-actions"><button type="button" (click)="cancelReply()">Cancel</button><button class="primary" type="submit" [disabled]="busy() || !replyText.trim()">Reply</button></div>
            </form>
          }
          @if (editingId() === entry.interaction_id) {
            <form class="comment-form nested-form" (ngSubmit)="saveEdit(entry)">
              <textarea name="edit" [(ngModel)]="editText" rows="2" maxlength="2000"></textarea>
              <button type="submit" [disabled]="busy() || !editText.trim()">Save edit</button>
            </form>
          }
          @for (reply of replies(entry.interaction_id); track reply.interaction_id) {
            <article class="comment reply-comment">
              <div class="comment-main">
                <button type="button" class="comment-avatar" (click)="openProfile(reply.user_id)" [attr.aria-label]="'Open ' + reply.full_name + ' profile'">
                  @if (reply.profile_picture) { <img [src]="reply.profile_picture" alt="" /> } @else { {{ reply.full_name.slice(0, 1) }} }
                </button>
                <div class="comment-body">
                  <div class="comment-meta"><button type="button" class="comment-author" (click)="openProfile(reply.user_id)"><strong>{{ reply.full_name }}</strong></button>@if (reply.can_edit) { <span class="comment-you">You</span> }<small>{{ reply.created_at | relativeTime }} @if (reply.edited_at) { · edited }</small></div>
                  <p>{{ reply.comment }}</p>
                </div>
              </div>
              <div class="comment-actions"><button type="button" (click)="replyTo.set(reply.interaction_id)">Reply</button>@if (reply.can_edit) { <button type="button" (click)="startEdit(reply)">Edit</button> }<button type="button" (click)="report(reply)">Report</button></div>
              @if (replyTo() === reply.interaction_id) { <form class="comment-form nested-form" (ngSubmit)="submitReply(reply.interaction_id)"><span class="replying-to">Replying to {{ reply.full_name }}</span><textarea name="nestedReply" [(ngModel)]="replyText" rows="2" maxlength="2000" placeholder="Write a reply…"></textarea><div class="comment-form-actions"><button type="button" (click)="cancelReply()">Cancel</button><button class="primary" type="submit" [disabled]="busy() || !replyText.trim()">Reply</button></div></form> }
              @if (editingId() === reply.interaction_id) { <form class="comment-form nested-form" (ngSubmit)="saveEdit(reply)"><textarea name="nestedEdit" [(ngModel)]="editText" rows="2" maxlength="2000"></textarea><button class="primary" type="submit" [disabled]="busy() || !editText.trim()">Save edit</button></form> }
            </article>
          }
        </article>
      } @empty {
        <p class="muted">No comments yet. Be the first to comment.</p>
      }
    }
      <form class="comment-form" (ngSubmit)="submit('Comment')">
        <textarea
          name="comment"
          [(ngModel)]="comment"
          rows="2"
          maxlength="2000"
          placeholder="Write a comment…"
          aria-label="Comment"
        ></textarea>
        <button type="submit" [disabled]="busy() || !comment.trim()">Comment</button>
      </form>
    @if (error()) {
      <p class="alert error" role="alert">{{ error() }}</p>
    }
  `,
})
export class ContentInteractionsComponent {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly ratingUpdates = inject(BusinessRatingUpdates);
  readonly kind = input.required<string>();
  readonly contentId = input.required<number>();
  readonly businessId = input<number | null>(null);
  readonly ratings = input(false);
  readonly stars = [1, 2, 3, 4, 5];
  readonly data = signal<Interactions | null>(null);
  readonly showComments = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly replyTo = signal<number | null>(null);
  readonly editingId = signal<number | null>(null);
  comment = '';
  replyText = '';
  editText = '';

  constructor() {
    effect(() => void this.load(this.endpoint()));
    effect(() => {
      const changed = this.ratingUpdates.changed();
      if (changed && changed.businessId === this.businessId()) void this.load(this.endpoint());
    });
  }

  private endpoint() {
    return `/content/${this.kind()}/${this.contentId()}/interactions`;
  }

  private async load(endpoint: string) {
    try {
      const result = await this.api.get<Interactions>(endpoint);
      if (endpoint === this.endpoint()) this.data.set(result);
    } catch (error) {
      if (endpoint === this.endpoint()) this.error.set((error as Error).message);
    }
  }

  selected(type: string) {
    return this.data()?.mine.some((entry) => entry.interaction_type === type) ?? false;
  }

  rating() {
    return this.data()?.mine.find((entry) => entry.interaction_type === 'Rating')?.rating ?? 0;
  }
  score() {
    const summary = this.data()?.summary;
    return (summary?.upvotes ?? 0) - (summary?.downvotes ?? 0);
  }
  openProfile(userId: number) {
    void this.router.navigate(['/workspace', 'Get to Know'], { queryParams: { profile: userId } });
  }
  startEdit(entry: Interactions['comments'][number]) {
    this.editingId.set(entry.interaction_id);
    this.editText = entry.comment;
  }
  topLevelComments() {
    return (this.data()?.comments ?? []).filter((entry) => !entry.parent_interaction_id);
  }
  replies(parentId: number) {
    return (this.data()?.comments ?? []).filter((entry) => entry.parent_interaction_id === parentId);
  }
  async submitReply(parentInteractionId: number) {
    await this.submit('Comment', undefined, parentInteractionId, this.replyText);
    this.replyText = '';
    this.replyTo.set(null);
  }
  cancelReply() {
    this.replyTo.set(null);
    this.replyText = '';
  }
  async saveEdit(entry: Interactions['comments'][number]) {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      await this.api.put(`/content/posts/interactions/${entry.interaction_id}`, { type: 'Comment', comment: this.editText });
      this.editingId.set(null); await this.load(this.endpoint());
    } catch (error) { this.error.set((error as Error).message); } finally { this.busy.set(false); }
  }
  async report(entry: Interactions['comments'][number]) {
    const reason = window.prompt('Why are you reporting this comment?', 'Inappropriate content');
    if (!reason?.trim() || this.busy()) return;
    this.busy.set(true); this.error.set('');
    try {
      await this.api.post('/reports', { kind: this.kind(), id: this.contentId(), reason: reason.trim(), details: `Comment ${entry.interaction_id}: ${entry.comment}` });
    } catch (error) { this.error.set((error as Error).message); } finally { this.busy.set(false); }
  }

  async submit(type: string, rating?: number, parentInteractionId?: number, commentText?: string) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const endpoint = this.endpoint();
    try {
      await this.api.post(endpoint, {
        type,
        rating,
        comment: type === 'Comment' ? (commentText ?? this.comment).trim() : undefined,
        parentInteractionId,
      });
      if (type === 'Comment') this.comment = '';
      if (type === 'Rating' && this.businessId()) this.ratingUpdates.notify(this.businessId()!);
      else await this.load(endpoint);
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
