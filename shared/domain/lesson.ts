/**
 * Pure rules of the lessons (docs/adr/0023): how long one takes, how far the
 * person got, and which exercises make a good practice round.
 */
import { seededShuffle } from './exercise.ts';

/** The three steps of a lesson, in order. */
export const LESSON_STEPS = ['learn', 'practice', 'summary'] as const;
export type LessonStep = (typeof LESSON_STEPS)[number];

/**
 * How many of the five scenes of the engine (XP and the day's minimum goal) each
 * finished step is worth: the same total as before lessons had three steps.
 */
export const SCENES_AFTER_STEP: Record<LessonStep, number> = { learn: 2, practice: 4, summary: 5 };
/** A practice round alone: enough for the day's minimum goal, less than a lesson. */
export const SCENES_OF_PRACTICE = 2;

const WORDS_PER_MINUTE = 150;
const MINUTES_PER_EXERCISE = 0.8;

/** Every text inside a value, in one language when it is bilingual. */
function wordsIn(value: unknown): number {
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean).length;
  if (Array.isArray(value)) return value.reduce<number>((sum, item) => sum + wordsIn(item), 0);
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value);
    const bilingual = entries.length === 2 && 'pt' in value && 'en' in value;
    return (bilingual ? entries.slice(0, 1) : entries).reduce((sum, [, v]) => sum + wordsIn(v), 0);
  }
  return 0;
}

export function lessonMinutes(lesson: {
  intro: unknown;
  content: readonly object[];
  practice: readonly unknown[];
  takeaways: unknown;
}): number {
  const reading = lesson.content.filter((block) => !('check' in block));
  const checks = lesson.content.length - reading.length;
  const words = wordsIn(lesson.intro) + wordsIn(reading) + wordsIn(lesson.takeaways);
  const minutes =
    words / WORDS_PER_MINUTE + (checks + lesson.practice.length) * MINUTES_PER_EXERCISE;
  return Math.max(5, Math.round(minutes));
}

export const PRACTICE_SIZE = 10;

export interface PracticeItem {
  id: string;
  topic: string;
  difficulty: number;
  /** It belongs to a lesson the person has finished or begun. */
  studied: boolean;
}

export interface PracticeHistory {
  /** The latest answer was right. */
  lastCorrect: boolean;
  /** When it was last answered (ISO instant). */
  lastAt: string;
  times: number;
}

/**
 * The exercises of a practice round, in this order of preference: what was wrong
 * last time, what was studied and never answered, what was right longest ago, and
 * then new things from the easiest up. The round starts easy and gets harder, and
 * a new round (another seed) brings another mix.
 */
export function pickPractice<T extends PracticeItem>(
  bank: readonly T[],
  history: ReadonlyMap<string, PracticeHistory>,
  seed: string,
  size = PRACTICE_SIZE,
): T[] {
  const group = (item: T): number => {
    const past = history.get(item.id);
    if (past && !past.lastCorrect) return 0;
    if (!past) return item.studied ? 1 : 3;
    return 2;
  };
  const picked = seededShuffle(bank, seed)
    .map((item, index) => ({ item, index, group: group(item) }))
    .sort(
      (a, b) =>
        a.group - b.group ||
        (a.group === 2
          ? history.get(a.item.id)!.lastAt.localeCompare(history.get(b.item.id)!.lastAt)
          : 0) ||
        (a.group === 3 ? a.item.difficulty - b.item.difficulty : 0) ||
        a.index - b.index,
    )
    .slice(0, size);
  return picked
    .sort((a, b) => a.item.difficulty - b.item.difficulty || a.index - b.index)
    .map(({ item }) => item);
}
