import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { ApiService } from '../../core/services/api.service';
import { ContentInteractionsComponent } from './content-interactions.component';

const endpoint = '/content/posts/7/interactions';

function comment(id: number, parent: number | null, text: string) {
  return {
    interaction_id: id,
    parent_interaction_id: parent,
    user_id: null,
    full_name: 'Anonymous',
    comment: text,
    created_at: '2026-11-01T00:00:00Z',
  };
}

async function setup(comments: ReturnType<typeof comment>[]) {
  const api = {
    get: vi.fn().mockResolvedValue({ comments, mine: [], summary: null }),
    post: vi.fn().mockResolvedValue(null),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: ApiService, useValue: api }],
  });
  const fixture = TestBed.createComponent(ContentInteractionsComponent);
  fixture.componentRef.setInput('kind', 'posts');
  fixture.componentRef.setInput('contentId', 7);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, api };
}

describe('Post comments', () => {
  it('opens the comments after sending and shows nested and orphaned replies', async () => {
    const { fixture, api } = await setup([
      comment(1, null, 'Original comment'),
      comment(2, 1, 'First reply'),
      comment(3, 2, 'Reply to a reply'),
      comment(4, 99, 'Reply to a removed comment'),
    ]);
    const component = fixture.componentInstance;
    component.comment = 'New comment';
    component.commentAnonymous = true;
    api.get.mockResolvedValueOnce({
      comments: [...component.data()!.comments, comment(5, null, 'New comment')],
      mine: [], summary: null,
    });

    await component.submit('Comment');
    fixture.detectChanges();

    expect(api.post).toHaveBeenCalledWith(endpoint, expect.objectContaining({
      comment: 'New comment', isAnonymous: true,
    }));
    expect(component.showComments()).toBe(true);
    const threads = Array.from(fixture.nativeElement.querySelectorAll('.comment') as NodeListOf<HTMLElement>);
    expect(threads.map(thread => thread.querySelector('.comment-body p')?.textContent)).toEqual([
      'Original comment', 'First reply', 'Reply to a reply', 'Reply to a removed comment', 'New comment',
    ]);
    expect(fixture.nativeElement.querySelector('.comment-author')).toBeNull();
  });

  it('keeps a reply draft when sending fails and clears it after retry', async () => {
    const { fixture, api } = await setup([comment(1, null, 'Original comment')]);
    const component = fixture.componentInstance;
    component.replyTo.set(1);
    component.replyText = 'My reply';
    component.replyAnonymous = true;
    api.post.mockRejectedValueOnce(new Error('Request failed'));

    await component.submitReply(1);
    expect(component.replyText).toBe('My reply');
    expect(component.replyTo()).toBe(1);

    await component.submitReply(1);
    expect(api.post).toHaveBeenLastCalledWith(endpoint, expect.objectContaining({
      comment: 'My reply', parentInteractionId: 1, isAnonymous: true,
    }));
    expect(component.replyTo()).toBeNull();
    expect(component.replyText).toBe('');
  });
});
