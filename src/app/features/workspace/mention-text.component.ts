import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

export interface MentionReference { user_id: number; full_name: string; }

@Component({
  selector: 'app-mention-text',
  imports: [RouterLink],
  template: `@for (segment of segments(); track $index) { @if (segment.user_id) { <a class="mention-link" [routerLink]="['/workspace', 'Profile', segment.user_id]">{{ segment.text }}</a> } @else { {{ segment.text }} } }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MentionTextComponent {
  readonly text = input<string | null>('');
  readonly mentions = input<MentionReference[]>([]);
  readonly segments = computed(() => {
    const text = this.text() ?? '';
    const references = [...this.mentions()].sort((a, b) => b.full_name.length - a.full_name.length);
    if (!text || !references.length) return [{ text }];
    const escaped = references.map(reference => reference.full_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const matcher = new RegExp(`(@(?:${escaped.join('|')}))`, 'gi');
    const result: { text: string; user_id?: number }[] = [];
    let last = 0;
    for (const match of text.matchAll(matcher)) {
      const index = match.index ?? 0;
      if (index > last) result.push({ text: text.slice(last, index) });
      const name = match[1].slice(1);
      const reference = references.find(item => item.full_name.toLowerCase() === name.toLowerCase());
      result.push(reference ? { text: match[1], user_id: reference.user_id } : { text: match[1] });
      last = index + match[1].length;
    }
    if (last < text.length) result.push({ text: text.slice(last) });
    return result;
  });
}
