/**
 * The draft of a form whose saved version can change underneath it: this person
 * may be editing on the PC and on the phone (docs/adr/0022).
 *
 * - A field nobody touched here follows the saved version.
 * - A field being edited keeps what was typed, always: also while it is being
 *   saved and when the list is read again.
 * - When another device changed the same field, the other text becomes a
 *   conflict, shown next to the form, and the person chooses.
 */
import { useState } from 'react';

type Same<T> = (key: keyof T, a: T[keyof T], b: T[keyof T]) => boolean;

export interface DraftState<T> {
  draft: T;
  /** The saved version this draft started from, field by field. */
  base: T;
  /** What was last sent: when it comes back, it is our own change. */
  sent: Partial<T>;
  conflicts: Partial<T>;
}

export const startDraft = <T extends object>(saved: T): DraftState<T> => ({
  draft: saved,
  base: saved,
  sent: {},
  conflicts: {},
});

/** Brings a newer saved version into the draft. The same object when nothing changed. */
export function mergeDraft<T extends object>(
  state: DraftState<T>,
  saved: T,
  same: Same<T>,
): DraftState<T> {
  const keys = Object.keys(saved) as Array<keyof T>;
  const changed = keys.filter((key) => saved[key] !== state.base[key]);
  if (changed.length === 0) return state;
  const draft = { ...state.draft };
  const conflicts = { ...state.conflicts };
  for (const key of changed) {
    const now = saved[key];
    const ours = key in state.sent && same(key, now, state.sent[key] as T[keyof T]);
    if (same(key, draft[key], state.base[key])) {
      draft[key] = now;
      delete conflicts[key];
    } else if (ours || same(key, draft[key], now)) {
      delete conflicts[key];
    } else {
      conflicts[key] = now;
    }
  }
  return { ...state, draft, conflicts, base: saved };
}

export function useDraft<T extends object>(saved: T, same: Same<T>) {
  const [stored, setState] = useState(() => startDraft(saved));
  const state = mergeDraft(stored, saved, same);
  if (state !== stored) setState(state);

  const { draft, base, conflicts } = state;
  const changed = (Object.keys(draft) as Array<keyof T>).filter(
    (key) => !same(key, draft[key], base[key]),
  );
  return {
    draft,
    base,
    conflicts,
    /** The fields that are different from the saved version. */
    changed,
    set: (values: Partial<T>) => setState((s) => ({ ...s, draft: { ...s.draft, ...values } })),
    /** Call it when sending the draft, so the answer is recognized as ours. */
    markSent: () => setState((s) => ({ ...s, sent: s.draft })),
    /** Gives up what was typed in a field and takes the other device's version. */
    takeOther: (key: keyof T) =>
      setState((s) => {
        const { [key]: other, ...rest } = s.conflicts;
        return {
          ...s,
          draft: { ...s.draft, [key]: other as T[keyof T] },
          conflicts: rest as Partial<T>,
        };
      }),
  };
}
