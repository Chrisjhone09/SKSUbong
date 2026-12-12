import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { RelativeTimePipe } from '../../core/relative-time.pipe';
import { BusinessRatingUpdates } from './business-rating-updates.service';
import { MentionTextComponent, MentionReference } from './mention-text.component';

interface Interactions {
  summary: {
    upvotes: number;
    downvotes: number;
    rating: number | null;
    rating_count: number;
    recommendation_count: number;
  } | null;
  mine: { interaction_type: string; rating: number | null }[];
  comments: CommentEntry[];
}

interface CommentEntry {
  interaction_id: number;
  parent_interaction_id?: number | null;
  user_id?: number | null;
  full_name: string;
  profile_picture?: string | null;
  role?: string | null;
  mentions?: MentionReference[];
  internal_author?: string | null;
  comment: string;
  created_at: string;
  edited_at?: string | null;
  can_edit?: boolean;
  upvotes: number;
  downvotes: number;
  my_vote?: 'Upvote' | 'Downvote' | null;
}

interface MentionPerson {
  user_id: number;
  full_name: string;
  profile_picture?: string | null;
  role: string;
}

@Component({
  selector: 'app-content-interactions',
  imports: [DecimalPipe, FormsModule, RelativeTimePipe, MentionTextComponent],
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
        (click)="toggleComments()"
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
      @for (row of thread(); track row.entry.interaction_id) {
        @let entry = row.entry;
        @if (isReplyVisible(entry)) {
        <article class="comment" [style.margin-inline-start.rem]="row.indent">
          <div class="comment-main">
            @if (entry.user_id; as userId) {
              <button type="button" class="comment-avatar" (click)="openProfile(userId)"
                [attr.aria-label]="'Open ' + entry.full_name + ' profile'">
                @if (entry.profile_picture) {
                  <img [src]="entry.profile_picture" alt="" />
                } @else {
                  {{ entry.full_name.slice(0, 1) }}
                }
              </button>
            } @else {
              <span class="comment-avatar" aria-hidden="true">
                @if (entry.profile_picture) {
                  <img [src]="entry.profile_picture" alt="" />
                } @else {
                  {{ entry.full_name.slice(0, 1) }}
                }
              </span>
            }
            <div class="comment-body">
              <div class="comment-meta">
                @if (entry.user_id; as userId) {
                  <button type="button" class="comment-author" (click)="openProfile(userId)">
                    <strong>{{ entry.full_name }}</strong>
                  </button>
                } @else {
                  <strong>{{ entry.full_name }}</strong>
                }
                @if (entry.can_edit) { <span class="comment-you">You</span> }
                @if (entry.role && entry.role !== 'Student') { <small class="comment-role">{{ roleLabel(entry.role) }}</small> }
                <small>{{ entry.created_at | relativeTime }} @if (entry.edited_at) { · edited }</small>
              </div>
              @if (entry.internal_author) { <small>Author: {{ entry.internal_author }} · System administrators only</small> }
              <p><app-mention-text [text]="entry.comment" [mentions]="entry.mentions ?? []" /></p>
            </div>
          </div>
          @if (kind() === 'posts' || kind() === 'places') {
            <div class="comment-actions">
              <button type="button" [disabled]="busy()" [attr.aria-pressed]="entry.my_vote === 'Upvote'"
                (click)="submit('Upvote', undefined, entry.interaction_id)">↑ {{ entry.upvotes }}</button>
              <button type="button" [disabled]="busy()" [attr.aria-pressed]="entry.my_vote === 'Downvote'"
                (click)="submit('Downvote', undefined, entry.interaction_id)">↓ {{ entry.downvotes }}</button>
              <button type="button" (click)="startReply(entry)">Reply</button>
              @if (entry.can_edit) {
                <button type="button" (click)="startEdit(entry)">Edit</button>
                <button type="button" [disabled]="busy()" (click)="remove(entry)">Delete</button>
              } @else if (kind() === 'posts') {
                <button type="button" [disabled]="busy()" (click)="report(entry)">Report</button>
              }
            </div>
          }
          @if ((replyCounts().get(entry.interaction_id) ?? 0) > 0) {
            <button type="button" class="view-replies" (click)="toggleReplies(entry.interaction_id)"
              [attr.aria-expanded]="expandedReplies().has(entry.interaction_id)">
              {{ expandedReplies().has(entry.interaction_id) ? 'Hide replies' : 'View replies' }}
              ({{ replyCounts().get(entry.interaction_id) }})
            </button>
          }
          @if (replyTo() === entry.interaction_id) {
            <form class="comment-form nested-form" (ngSubmit)="submitReply(entry.interaction_id)">
              <label class="replying-to" [attr.for]="'reply-' + entry.interaction_id">Replying to {{ entry.full_name }}</label>
              <textarea name="reply" [id]="'reply-' + entry.interaction_id" [(ngModel)]="replyText"
                (input)="onMentionInput(replyText, $event, 'reply')" rows="2" maxlength="2000" placeholder="Write a reply…"></textarea>
              @if (mentionField() === 'reply' && mentionSuggestions().length) {
                <div class="mention-suggestions" role="listbox" aria-label="People to mention">
                  @for (person of mentionSuggestions(); track person.user_id) {
                    <button type="button" role="option" (click)="selectMention(person)">
                      @if (person.profile_picture) { <img [src]="person.profile_picture" alt="" /> } @else { <span class="mention-avatar">{{ person.full_name.slice(0, 1) }}</span> }
                      <span><strong>{{ person.full_name }}</strong><small>{{ roleLabel(person.role) }}</small></span>
                    </button>
                  }
                </div>
              }
              <div class="comment-form-actions">
                <select name="replyPrivacy" [(ngModel)]="replyAnonymous" aria-label="Reply visibility">
                  <option [ngValue]="false">Public</option>
                  <option [ngValue]="true">Anonymous</option>
                </select>
                <button type="button" (click)="cancelReply()">Cancel</button>
                <button class="primary" type="submit" [disabled]="busy() || !replyText.trim()">Reply</button>
              </div>
            </form>
          }
          @if (editingId() === entry.interaction_id) {
            <form class="comment-form nested-form" (ngSubmit)="saveEdit(entry)">
              <textarea name="edit" aria-label="Edit comment" [(ngModel)]="editText" rows="2" maxlength="2000"></textarea>
              <div class="comment-form-actions">
                <button type="button" (click)="editingId.set(null)">Cancel</button>
                <button type="submit" [disabled]="busy() || !editText.trim()">Save edit</button>
              </div>
            </form>
          }
        </article>
        }
      } @empty {
        @if (data()) { <p class="muted">No comments yet. Be the first to comment.</p> }
      }
    }
    <form class="comment-form" (ngSubmit)="submit('Comment')">
      <textarea name="comment" [(ngModel)]="comment" (input)="onMentionInput(comment, $event, 'comment')" rows="2" maxlength="2000"
        placeholder="Write a comment…" aria-label="Comment"></textarea>
      @if (mentionField() === 'comment' && mentionSuggestions().length) {
        <div class="mention-suggestions" role="listbox" aria-label="People to mention">
          @for (person of mentionSuggestions(); track person.user_id) {
            <button type="button" role="option" (click)="selectMention(person)">
              @if (person.profile_picture) { <img [src]="person.profile_picture" alt="" /> } @else { <span class="mention-avatar">{{ person.full_name.slice(0, 1) }}</span> }
              <span><strong>{{ person.full_name }}</strong><small>{{ roleLabel(person.role) }}</small></span>
            </button>
          }
        </div>
      }
      <div class="comment-form-actions">
        @if (kind() === 'posts') {
          <select name="commentPrivacy" [(ngModel)]="commentAnonymous" aria-label="Comment visibility">
            <option [ngValue]="false">Public</option>
            <option [ngValue]="true">Anonymous</option>
          </select>
        }
        <button type="submit" [disabled]="busy() || !comment.trim()">Comment</button>
      </div>
    </form>
    @if (notice()) {
      <p class="muted" role="status">{{ notice() }}</p>
    }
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
  readonly initiallyOpen = input(false);
  readonly stars = [1, 2, 3, 4, 5];
  readonly data = signal<Interactions | null>(null);
  readonly showComments = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly mentionSuggestions = signal<MentionPerson[]>([]);
  readonly mentionField = signal<'comment' | 'reply' | ''>('');
  readonly replyTo = signal<number | null>(null);
  readonly editingId = signal<number | null>(null);
  readonly expandedReplies = signal<Set<number>>(new Set());
  comment = '';
  replyText = '';
  editText = '';
  commentAnonymous = false;
  replyAnonymous = false;
  private loadSequence = 0;
  private mentionStart = -1;
  private mentionEnd = -1;
  private mentionSequence = 0;

  constructor() {
    effect(() => {
      const endpoint = this.endpoint();
      this.showComments.set(this.initiallyOpen());
      this.data.set(null);
      void this.load(endpoint);
    });
    effect(() => {
      const changed = this.ratingUpdates.changed();
      if (changed && changed.businessId === this.businessId()) void this.load(this.endpoint());
    });
  }

  private endpoint() {
    return `/content/${this.kind()}/${this.contentId()}/interactions`;
  }

  toggleComments() {
    const open = !this.showComments();
    this.showComments.set(open);
    if (open) {
      this.error.set('');
      void this.load(this.endpoint());
    }
  }

  private async load(endpoint: string) {
    const sequence = ++this.loadSequence;
    this.expandedReplies.set(new Set());
    try {
      const result = await this.api.get<Interactions>(endpoint);
      if (sequence === this.loadSequence && endpoint === this.endpoint()) this.data.set(result);
    } catch (error) {
      if (sequence === this.loadSequence && endpoint === this.endpoint()) this.error.set((error as Error).message);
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
    void this.router.navigate(['/workspace', 'Profile', userId]);
  }

  roleLabel(role: string): string {
    return role === 'OrganizationOfficer'
      ? 'Organization Officer'
      : role.replace(/([a-z])([A-Z])/g, '$1 $2');
  }

  async onMentionInput(text: string, event: Event, field: 'comment' | 'reply'): Promise<void> {
    const target = event.target as HTMLTextAreaElement;
    const cursor = target.selectionStart ?? text.length;
    const match = text.slice(0, cursor).match(/(?:^|\s)@([^\s@]*)$/);
    if (!match) { this.mentionSuggestions.set([]); this.mentionField.set(''); return; }
    this.mentionStart = cursor - match[1].length - 1;
    this.mentionEnd = cursor;
    this.mentionField.set(field);
    const sequence = ++this.mentionSequence;
    try {
      const people = await this.api.get<MentionPerson[]>('/users/mention-search?q=' + encodeURIComponent(match[1]));
      if (sequence === this.mentionSequence) this.mentionSuggestions.set(people);
    } catch { if (sequence === this.mentionSequence) this.mentionSuggestions.set([]); }
  }

  selectMention(person: MentionPerson): void {
    const field = this.mentionField();
    const text = field === 'reply' ? this.replyText : this.comment;
    if (!field || this.mentionStart < 0) return;
    const next = text.slice(0, this.mentionStart) + '@' + person.full_name + ' ' + text.slice(this.mentionEnd);
    if (field === 'reply') this.replyText = next; else this.comment = next;
    this.mentionSuggestions.set([]); this.mentionField.set(''); this.mentionStart = this.mentionEnd = -1;
  }

  readonly thread = computed(() => {
    const comments = this.data()?.comments ?? [];
    const ids = new Set(comments.map(entry => entry.interaction_id));
    const children = new Map<number, CommentEntry[]>();
    const roots: CommentEntry[] = [];
    for (const entry of comments) {
      const parent = entry.parent_interaction_id;
      if (parent == null || !ids.has(parent)) {
        roots.push(entry);
      } else {
        const replies = children.get(parent) ?? [];
        replies.push(entry);
        children.set(parent, replies);
      }
    }

    const rows: { entry: CommentEntry; indent: number }[] = [];
    const seen = new Set<number>();
    const append = (entries: CommentEntry[]) => {
      const stack = entries.slice().reverse().map(entry => ({ entry, indent: 0 }));
      while (stack.length) {
        const row = stack.pop()!;
        const id = row.entry.interaction_id;
        if (seen.has(id)) continue;
        seen.add(id);
        rows.push(row);
        const replies = children.get(id) ?? [];
        for (let index = replies.length - 1; index >= 0; index--) {
          stack.push({ entry: replies[index], indent: Math.min(row.indent + 1, 2) });
        }
      }
    };
    append(roots);
    append(comments.filter(entry => !seen.has(entry.interaction_id)));
    return rows;
  });

  readonly replyCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const entry of this.data()?.comments ?? []) {
      const parent = entry.parent_interaction_id;
      if (parent != null) counts.set(parent, (counts.get(parent) ?? 0) + 1);
    }
    return counts;
  });

  isReplyVisible(entry: CommentEntry): boolean {
    const comments = this.data()?.comments ?? [];
    const byId = new Map(comments.map(comment => [comment.interaction_id, comment]));
    let parentId = entry.parent_interaction_id ?? null;
    while (parentId != null) {
      if (!this.expandedReplies().has(parentId)) return false;
      parentId = byId.get(parentId)?.parent_interaction_id ?? null;
    }
    return true;
  }

  toggleReplies(interactionId: number): void {
    this.expandedReplies.update(current => {
      const next = new Set(current);
      if (next.has(interactionId)) next.delete(interactionId);
      else next.add(interactionId);
      return next;
    });
  }

  startReply(entry: CommentEntry) {
    this.editingId.set(null);
    this.cancelReply();
    this.replyTo.set(entry.interaction_id);
  }

  startEdit(entry: CommentEntry) {
    this.cancelReply();
    this.editingId.set(entry.interaction_id);
    this.editText = entry.comment;
  }

  async submitReply(parentId: number) {
    if (!this.replyText.trim()) return;
    if (await this.submit('Comment', undefined, parentId)) this.cancelReply();
  }

  cancelReply() {
    this.replyTo.set(null);
    this.replyText = '';
    this.replyAnonymous = false;
  }

  async saveEdit(entry: CommentEntry) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.put(`/content/${this.kind()}/interactions/${entry.interaction_id}`, { type: 'Comment', comment: this.editText });
      this.editingId.set(null);
      await this.load(this.endpoint());
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async remove(entry: CommentEntry) {
    if (this.busy() || !window.confirm('Delete this comment?')) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.api.delete(`/content/${this.kind()}/interactions/${entry.interaction_id}`);
      if (this.editingId() === entry.interaction_id) this.editingId.set(null);
      if (this.replyTo() === entry.interaction_id) this.cancelReply();
      await this.load(this.endpoint());
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async report(entry: CommentEntry) {
    if (this.busy()) return;
    const reason = window.prompt('Why are you reporting this comment or reply?');
    if (!reason?.trim()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.api.post('/reports', {
        kind: 'posts', id: this.contentId(), commentId: entry.interaction_id,
        reason: 'Other', otherReason: reason.trim(),
      });
      this.notice.set('Report submitted.');
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(false);
    }
  }

  async submit(type: string, rating?: number, parentInteractionId?: number): Promise<boolean> {
    if (this.busy()) return false;
    const isComment = type === 'Comment';
    const isReply = parentInteractionId != null;
    const message = (isReply ? this.replyText : this.comment).trim();
    if (isComment && !message) return false;

    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    const endpoint = this.endpoint();
    try {
      await this.api.post(endpoint, {
        type, rating, parentInteractionId,
        comment: isComment ? message : undefined,
        isAnonymous: isComment && this.kind() === 'posts' && (isReply ? this.replyAnonymous : this.commentAnonymous),
      });
      if (isComment) {
        this.showComments.set(true);
        if (!isReply) {
          this.comment = '';
          this.commentAnonymous = false;
        }
      }
      if (type === 'Rating' && this.businessId()) this.ratingUpdates.notify(this.businessId()!);
      else await this.load(endpoint);
      return true;
    } catch (error) {
      this.error.set((error as Error).message);
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
