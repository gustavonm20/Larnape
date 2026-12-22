import { describe, expect, it } from 'vitest';
import { mergeDraft, startDraft, type DraftState } from './useDraft.ts';

interface Note {
  title: string;
  body: string;
}
const same = (_key: keyof Note, a: string, b: string) => a.trim() === b.trim();
const typed = (state: DraftState<Note>, values: Partial<Note>): DraftState<Note> => ({
  ...state,
  draft: { ...state.draft, ...values },
});
const v1: Note = { title: 'A', body: 'v1' };

describe('mergeDraft', () => {
  it('follows the saved version in fields nobody touched', () => {
    const state = mergeDraft(
      typed(startDraft(v1), { title: 'B' }),
      { title: 'A', body: 'v2' },
      same,
    );
    expect(state.draft).toEqual({ title: 'B', body: 'v2' });
    expect(state.conflicts).toEqual({});
  });

  it('keeps what was typed and shows the other version as a conflict', () => {
    const state = mergeDraft(typed(startDraft(v1), { body: 'mine' }), { ...v1, body: 'v2' }, same);
    expect(state.draft.body).toBe('mine');
    expect(state.conflicts).toEqual({ body: 'v2' });
  });

  it('knows its own save, even with more typed since', () => {
    const sent = typed(startDraft(v1), { body: 'mine' });
    const more = typed({ ...sent, sent: sent.draft }, { body: 'mine and more' });
    const state = mergeDraft(more, { ...v1, body: 'mine' }, same);
    expect(state.draft.body).toBe('mine and more');
    expect(state.conflicts).toEqual({});
    expect(state.base.body).toBe('mine');
  });

  it('gives back the same object when nothing changed', () => {
    const state = startDraft(v1);
    expect(mergeDraft(state, { ...v1 }, same)).toBe(state);
  });
});
