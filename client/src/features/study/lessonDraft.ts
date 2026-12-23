/**
 * Where the person stopped in a lesson, kept on this device. It only brings back
 * the step and the next exercise: the answers themselves are on the server, and one
 * that did not arrive is left out, so the exercise is asked again.
 */
import { LESSON_STEPS, type LessonStep } from '../../../../shared/domain/lesson.ts';

/** The latest result of each practice exercise; null when it was left without an answer. */
export type Results = Readonly<Record<string, boolean | null>>;

export interface LessonDraft {
  step: LessonStep;
  results: Results;
}

const keyOf = (personId: number, lessonId: string) => `larnape:lesson:${personId}:${lessonId}`;

export function readDraft(personId: number, lessonId: string): LessonDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(keyOf(personId, lessonId)) ?? 'null') as {
      step?: unknown;
      results?: unknown;
    } | null;
    const step = LESSON_STEPS.find((s) => s === saved?.step);
    if (!step || typeof saved?.results !== 'object' || saved.results === null) return null;
    const results = Object.fromEntries(
      Object.entries(saved.results).filter(([, v]) => v === null || typeof v === 'boolean'),
    ) as Results;
    return { step, results };
  } catch {
    return null;
  }
}

/** Takes out an answer that did not reach the server, also after leaving the lesson. */
export function forgetAnswer(personId: number, lessonId: string, exerciseId: string): void {
  const draft = readDraft(personId, lessonId);
  if (!draft || !(exerciseId in draft.results)) return;
  writeDraft(personId, lessonId, { ...draft, results: without(draft.results, [exerciseId]) });
}

export function without(results: Results, ids: readonly string[]): Results {
  return Object.fromEntries(Object.entries(results).filter(([id]) => !ids.includes(id)));
}

export function writeDraft(personId: number, lessonId: string, draft: LessonDraft | null): void {
  try {
    if (draft) localStorage.setItem(keyOf(personId, lessonId), JSON.stringify(draft));
    else localStorage.removeItem(keyOf(personId, lessonId));
  } catch {
    // Without storage the lesson only starts from the beginning next time.
  }
}
