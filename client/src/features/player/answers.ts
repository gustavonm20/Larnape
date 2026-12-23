/** What the exercise screens know about an answer before it is graded. Pure. */
import { msg } from '../../i18n/index.tsx';
import { seededShuffle, spokenWords } from '../../../../shared/domain/exercise.ts';
import type { ExerciseAnswer } from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';

export const TYPE_LABELS: Record<ExerciseView['type'], string> = {
  'multiple-choice': msg('Múltipla escolha'),
  'true-false': msg('Verdadeiro ou falso'),
  'fill-code': msg('Complete o código'),
  parsons: msg('Ponha em ordem'),
  'match-pairs': msg('Ligue os pares'),
  'predict-output': msg('Preveja a saída'),
  'find-bug': msg('Cace o bug'),
  'type-command': msg('Digite o comando'),
  'open-answer': msg('Explique com suas palavras'),
  dictation: msg('Ouça e escreva'),
  'build-sentence': msg('Monte a frase'),
};

export function typeLabel(exercise: ExerciseView): string {
  if (exercise.type === 'fill-code' && exercise.prose) return msg('Complete a frase');
  if (exercise.type === 'multiple-choice' && exercise.audio) return msg('Ouça e escolha');
  return TYPE_LABELS[exercise.type];
}

/**
 * The options of a choice in the order shown: shuffled with the exercise id as the
 * seed, so the right one is not always first and the order holds on a reload.
 * The 1 to 4 keys follow this order.
 */
export function shownOptions(exercise: ExerciseView) {
  const list =
    exercise.type === 'multiple-choice' || exercise.type === 'predict-output'
      ? exercise.options
      : exercise.type === 'true-false'
        ? exercise.justifications
        : null;
  return list ? seededShuffle(list, exercise.id) : null;
}

export function emptyAnswer(exercise: ExerciseView): ExerciseAnswer {
  switch (exercise.type) {
    case 'multiple-choice':
    case 'predict-output':
      return { type: exercise.type, choice: '' };
    case 'true-false':
      return { type: 'true-false', value: null as unknown as boolean, justification: '' };
    case 'fill-code':
      return { type: 'fill-code', blanks: {} };
    case 'parsons':
      return { type: 'parsons', order: seededShuffle(exercise.lines, exercise.id) };
    case 'match-pairs':
      return { type: 'match-pairs', matches: {} };
    case 'find-bug':
      return { type: 'find-bug', line: 0 };
    case 'type-command':
      return { type: 'type-command', command: '' };
    case 'open-answer':
      return { type: 'open-answer', text: '', checked: [] };
    case 'dictation':
      return { type: 'dictation', text: '' };
    case 'build-sentence':
      return { type: 'build-sentence', words: [] };
  }
}

/**
 * Whether the answer is complete enough to be checked. A Parsons problem starts
 * shuffled, so it needs at least one move (`touched`) before it counts.
 */
export function isReady(exercise: ExerciseView, answer: ExerciseAnswer, touched: boolean): boolean {
  switch (answer.type) {
    case 'multiple-choice':
    case 'predict-output':
      return answer.choice !== '';
    case 'true-false':
      return typeof answer.value === 'boolean' && answer.justification !== '';
    case 'fill-code':
      return (
        exercise.type === 'fill-code' && exercise.blanks.every((b) => answer.blanks[b.id]?.trim())
      );
    case 'parsons':
      return touched;
    case 'match-pairs':
      return exercise.type === 'match-pairs' && exercise.pairs.every((p) => answer.matches[p.id]);
    case 'find-bug':
      return answer.line > 0;
    case 'type-command':
      return answer.command.trim() !== '';
    case 'open-answer':
    case 'dictation':
      return answer.text.trim() !== '';
    case 'build-sentence':
      return answer.words.length > 0;
  }
}

/**
 * The words of a heard sentence, each marked when it did not come out in what was
 * written: the person sees which sound got away, not only that something did.
 */
export function markMissedWords(
  sentence: string,
  written: string,
): Array<{ text: string; missed: boolean }> {
  const shown = sentence.split(/\s+/).filter(Boolean);
  // One shown word can hold two spoken ones ("follow-up").
  const right = shown.flatMap((text, at) => spokenWords(text).map((word) => ({ word, at })));
  const given = spokenWords(written);
  // The longest common sequence, from the end, so it can be walked from the start.
  const rows = Array.from({ length: right.length + 1 }, () =>
    new Array<number>(given.length + 1).fill(0),
  );
  for (let i = right.length - 1; i >= 0; i--) {
    for (let j = given.length - 1; j >= 0; j--) {
      rows[i]![j] =
        right[i]!.word === given[j]
          ? rows[i + 1]![j + 1]! + 1
          : Math.max(rows[i + 1]![j]!, rows[i]![j + 1]!);
    }
  }
  const missed = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < right.length) {
    if (j < given.length && right[i]!.word === given[j]) {
      i++;
      j++;
    } else if (j < given.length && rows[i]![j + 1]! >= rows[i + 1]![j]!) {
      j++;
    } else {
      missed.add(right[i]!.at);
      i++;
    }
  }
  return shown.map((text, at) => ({ text, missed: missed.has(at) }));
}
