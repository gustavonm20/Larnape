/**
 * Grading of the 9 exercise types (briefing §7.1 E, Phase 2.4). Pure: the player
 * grades on the spot and sends the result as an attempt.
 *
 * Every grade says what was wrong in words: the feedback of the chosen wrong
 * option, of the wrong blank or of the wrong pair. Parts count: a fill-in with
 * two of three blanks right scores 2/3, so the mastery of a topic moves in steps.
 */
import type { ExerciseView } from '../schemas/episode.ts';

export type ExerciseAnswer =
  | { type: 'multiple-choice'; choice: string }
  | { type: 'predict-output'; choice: string }
  | { type: 'true-false'; value: boolean; justification: string }
  | { type: 'fill-code'; blanks: Record<string, string> }
  | { type: 'parsons'; order: string[] }
  | { type: 'match-pairs'; matches: Record<string, string> }
  | { type: 'find-bug'; line: number }
  | { type: 'type-command'; command: string }
  | { type: 'open-answer'; text: string; checked: number[] };

export interface Grade {
  correct: boolean;
  /** 0 to 1. */
  score: number;
  /** What to say about each wrong part, without repeats. */
  feedback: string[];
}

/** A self-assessed open answer passes with two thirds of the rubric. */
export const OPEN_ANSWER_PASS = 2 / 3;

/** Trims and collapses spaces; case only matters when asked. */
export function normalizeAnswer(text: string, caseSensitive = true): string {
  const collapsed = text.trim().replace(/\s+/g, ' ');
  return caseSensitive ? collapsed : collapsed.toLowerCase();
}

const unique = (list: string[]): string[] => [...new Set(list)];
const share = (right: number, total: number): number => (total === 0 ? 0 : right / total);

function whole(ok: boolean, feedback: string[]): Grade {
  return { correct: ok, score: ok ? 1 : 0, feedback: ok ? [] : unique(feedback) };
}

export function gradeExercise(exercise: ExerciseView, answer: ExerciseAnswer): Grade {
  if (exercise.type !== answer.type) {
    throw new Error(`Answer of type ${answer.type} for a ${exercise.type} exercise.`);
  }
  switch (exercise.type) {
    case 'multiple-choice':
    case 'predict-output': {
      const { choice } = answer as { choice: string };
      const picked = exercise.options.find((o) => o.id === choice);
      return whole(picked?.correct === true, picked?.feedback ? [picked.feedback] : []);
    }
    case 'true-false': {
      const { value, justification } = answer as Extract<ExerciseAnswer, { type: 'true-false' }>;
      const valueOk = value === exercise.answer;
      const why = exercise.justifications.find((j) => j.id === justification);
      const whyOk = why?.correct === true;
      const feedback = [
        ...(valueOk ? [] : [exercise.wrongFeedback]),
        ...(!whyOk && why?.feedback ? [why.feedback] : []),
      ];
      return {
        correct: valueOk && whyOk,
        score: (valueOk ? 0.5 : 0) + (whyOk ? 0.5 : 0),
        feedback: unique(feedback),
      };
    }
    case 'fill-code': {
      const { blanks } = answer as Extract<ExerciseAnswer, { type: 'fill-code' }>;
      const norm = (text: string) => normalizeAnswer(text, exercise.caseSensitive);
      let right = 0;
      const feedback: string[] = [];
      for (const blank of exercise.blanks) {
        const given = norm(blanks[blank.id] ?? '');
        if (blank.accept.some((a) => norm(a) === given)) {
          right += 1;
          continue;
        }
        const near = blank.near.find((n) => norm(n.answer) === given);
        feedback.push(near ? near.feedback : exercise.wrongFeedback);
      }
      return {
        correct: right === exercise.blanks.length,
        score: share(right, exercise.blanks.length),
        feedback: unique(feedback),
      };
    }
    case 'parsons': {
      const { order } = answer as Extract<ExerciseAnswer, { type: 'parsons' }>;
      const right = exercise.lines.filter((line, i) => order[i] === line).length;
      const ok = right === exercise.lines.length && order.length === exercise.lines.length;
      return {
        correct: ok,
        score: share(right, exercise.lines.length),
        feedback: ok ? [] : [exercise.wrongFeedback],
      };
    }
    case 'match-pairs': {
      const { matches } = answer as Extract<ExerciseAnswer, { type: 'match-pairs' }>;
      const wrong = exercise.pairs.filter((pair) => matches[pair.id] !== pair.id);
      const right = exercise.pairs.length - wrong.length;
      return {
        correct: wrong.length === 0,
        score: share(right, exercise.pairs.length),
        feedback: unique(wrong.map((pair) => pair.feedback)),
      };
    }
    case 'find-bug': {
      const { line } = answer as Extract<ExerciseAnswer, { type: 'find-bug' }>;
      const note = exercise.lineFeedback[String(line)];
      return whole(line === exercise.bugLine, [note ?? exercise.wrongFeedback]);
    }
    case 'type-command': {
      const { command } = answer as Extract<ExerciseAnswer, { type: 'type-command' }>;
      const given = normalizeAnswer(command);
      if (exercise.accept.some((a) => normalizeAnswer(a) === given)) return whole(true, []);
      const near = exercise.near.find((n) => normalizeAnswer(n.answer) === given);
      return whole(false, [near ? near.feedback : exercise.wrongFeedback]);
    }
    case 'open-answer': {
      const { checked } = answer as Extract<ExerciseAnswer, { type: 'open-answer' }>;
      const valid = new Set(checked.filter((i) => i >= 0 && i < exercise.rubric.length));
      const score = share(valid.size, exercise.rubric.length);
      return { correct: score >= OPEN_ANSWER_PASS - 1e-9, score, feedback: [] };
    }
  }
}

/** A number from a text, the same every time (FNV-1a). */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Shuffles with a seed, so the same exercise shows the same order on a reload.
 * Never returns the original order when there are two or more items (a Parsons
 * problem must not start solved).
 */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let state = hash(seed) || 1;
  const next = () => {
    // mulberry32
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  if (out.length > 1 && out.every((item, i) => item === items[i])) out.push(out.shift() as T);
  return out;
}
