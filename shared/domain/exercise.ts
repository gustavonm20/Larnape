/**
 * Grading of the 11 exercise types (briefing §7.1 E, docs/adr/0023). Pure: the player
 * grades on the spot and sends the result as an attempt.
 *
 * Every grade says what was wrong in words: the feedback of the chosen wrong
 * option, of the wrong blank or of the wrong pair. Parts count: a fill-in with
 * two of three blanks right scores 2/3, so the mastery of a topic moves in steps.
 */
import type { ExerciseView } from '../schemas/lesson.ts';

export type ExerciseAnswer =
  | { type: 'multiple-choice'; choice: string }
  | { type: 'predict-output'; choice: string }
  | { type: 'true-false'; value: boolean; justification: string }
  | { type: 'fill-code'; blanks: Record<string, string> }
  | { type: 'parsons'; order: string[] }
  | { type: 'match-pairs'; matches: Record<string, string> }
  | { type: 'find-bug'; line: number }
  | { type: 'type-command'; command: string }
  | { type: 'open-answer'; text: string; checked: number[] }
  | { type: 'dictation'; text: string }
  | { type: 'build-sentence'; words: string[] };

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
  // Phone keyboards type curly quotes ("smart punctuation"); commands use straight ones.
  const straight = text.replace(/[“”„‟]/g, '"').replace(/[‘’‚‛]/g, "'");
  const collapsed = straight.trim().replace(/\s+/g, ' ');
  return caseSensitive ? collapsed : collapsed.toLowerCase();
}

/** Languages in which SELECT and select, or Get-Service and get-service, are the same. */
const CASELESS_SHELLS = new Set(['PowerShell', 'SQL']);

/** A typed command: letter case only counts where it does for real, and always inside quotes. */
function normalizeCommand(command: string, shell: string): string {
  const text = normalizeAnswer(command);
  if (!CASELESS_SHELLS.has(shell)) return text;
  return text.replace(/'[^']*'|"[^"]*"|[^'"]+/g, (part) =>
    /^['"]/.test(part) ? part : part.toLowerCase(),
  );
}

/** The words of a spoken sentence: case, punctuation and the kind of apostrophe do not count. */
export function spokenWords(text: string): string[] {
  return normalizeAnswer(text, false)
    .replace(/[^\p{L}\p{N}'\s-]/gu, ' ')
    .split(/[\s-]+/)
    .map((word) => word.replace(/^'+|'+$/g, ''))
    .filter(Boolean);
}

/** How many words of `given` appear in `right` in the same order. */
function wordsInOrder(right: readonly string[], given: readonly string[]): number {
  let row = new Array<number>(given.length + 1).fill(0);
  for (const word of right) {
    const next = [0];
    for (let j = 1; j <= given.length; j++) {
      next[j] = word === given[j - 1] ? row[j - 1]! + 1 : Math.max(row[j]!, next[j - 1]!);
    }
    row = next;
  }
  return row[given.length]!;
}

/** The share of the best accepted sentence that came out right, from 0 to 1. */
function sentenceScore(accepted: readonly string[], given: readonly string[]): number {
  return Math.max(
    ...accepted.map((sentence) => {
      const right = spokenWords(sentence);
      return wordsInOrder(right, given) / Math.max(right.length, given.length, 1);
    }),
  );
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
      const norm = (text: string) => normalizeCommand(text, exercise.shell);
      const given = norm(command);
      if (exercise.accept.some((a) => norm(a) === given)) return whole(true, []);
      const near = exercise.near.find((n) => norm(n.answer) === given);
      return whole(false, [near ? near.feedback : exercise.wrongFeedback]);
    }
    case 'open-answer': {
      const { checked } = answer as Extract<ExerciseAnswer, { type: 'open-answer' }>;
      const valid = new Set(checked.filter((i) => i >= 0 && i < exercise.rubric.length));
      const score = share(valid.size, exercise.rubric.length);
      return { correct: score >= OPEN_ANSWER_PASS - 1e-9, score, feedback: [] };
    }
    case 'dictation': {
      const { text } = answer as Extract<ExerciseAnswer, { type: 'dictation' }>;
      const score = sentenceScore([exercise.audio, ...exercise.accept], spokenWords(text));
      return { correct: score === 1, score, feedback: score === 1 ? [] : [exercise.wrongFeedback] };
    }
    case 'build-sentence': {
      const { words } = answer as Extract<ExerciseAnswer, { type: 'build-sentence' }>;
      const accepted = [exercise.words.join(' '), ...exercise.accept];
      const score = sentenceScore(accepted, spokenWords(words.join(' ')));
      return { correct: score === 1, score, feedback: score === 1 ? [] : [exercise.wrongFeedback] };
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

const sideText = (side: { text: string } | { code: string }): string =>
  'code' in side ? side.code : side.text;

/**
 * The right answer as plain text, for the back of a card made from a mistake.
 * `labels` are the words around it, in the person's language.
 */
export function rightAnswerText(
  exercise: ExerciseView,
  labels: { true: string; false: string; line: string },
): string {
  switch (exercise.type) {
    case 'multiple-choice':
    case 'predict-output': {
      const right = exercise.options.find((o) => o.correct);
      return right?.code ?? right?.text ?? '';
    }
    case 'true-false': {
      const why = exercise.justifications.find((j) => j.correct);
      return `${exercise.answer ? labels.true : labels.false}. ${why?.text ?? ''}`.trim();
    }
    case 'fill-code':
      return exercise.code.replace(
        /\[\[(\d+)\]\]/g,
        (_, id: string) => exercise.blanks.find((b) => b.id === id)?.accept[0] ?? '',
      );
    case 'parsons':
      return exercise.lines.join('\n');
    case 'match-pairs':
      return exercise.pairs.map((p) => `${sideText(p.left)} → ${sideText(p.right)}`).join('\n');
    case 'find-bug':
      return `${labels.line} ${exercise.bugLine}: ${exercise.fix}`;
    case 'type-command':
      return exercise.accept[0] ?? '';
    case 'open-answer':
      return exercise.modelAnswer;
    case 'dictation':
      return exercise.audio;
    case 'build-sentence':
      return exercise.words.join(' ');
  }
}

/** The words around a right answer, in each language of the app. */
export const ANSWER_WORDS: Record<'pt-BR' | 'en', { true: string; false: string; line: string }> = {
  'pt-BR': { true: 'Verdadeira', false: 'Falsa', line: 'Linha' },
  en: { true: 'True', false: 'False', line: 'Line' },
};

const clip = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

/**
 * The card made from a mistake (Sala de edição → Ensaios): the question, with its
 * code, on the front; the right answer and why on the back.
 */
export function mistakeCard(
  exercise: ExerciseView,
  language: 'pt-BR' | 'en',
): { front: string; back: string } {
  const code =
    'code' in exercise && typeof exercise.code === 'string'
      ? exercise.code.replace(/\[\[\d+\]\]/g, '___')
      : '';
  const front = code ? `${exercise.prompt}\n\n${code}` : exercise.prompt;
  const back = `${rightAnswerText(exercise, ANSWER_WORDS[language])}\n\n${exercise.explanation}`;
  return { front: clip(front, 2000), back: clip(back, 4000) };
}
