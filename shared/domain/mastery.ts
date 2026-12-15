/**
 * Mastery per fundamental, from 0 to 5 (plan §6).
 *
 * - A moving average of the scores, where harder items and first tries weigh
 *   more. A second try still counts, but less.
 * - Few answers cannot mean full mastery: every 3 answers allow 1 more level,
 *   so level 5 needs at least 15 answers.
 * - After 14 days without practice, the level drops 0.1 per week, and never
 *   more than 2 levels below the best level reached (the peak).
 * The decay is computed when reading, from the last practice day: nothing is
 * rewritten in the database while you are away.
 */
import { daysBetween, type IsoDate } from './calendar.ts';

export interface Evidence {
  day: IsoDate;
  /** 0 to 1. */
  score: number;
  /** 1 to 5. */
  difficulty: number;
  firstTry: boolean;
}

export interface MasteryState {
  /** Level from the evidence, 0 to 5, before any decay. */
  base: number;
  /** Highest base level ever reached. */
  peak: number;
  evidence: number;
  lastPractice: IsoDate | null;
}

export const MAX_LEVEL = 5;
export const ANSWERS_PER_LEVEL = 3;
export const DECAY_GRACE_DAYS = 14;
export const DECAY_PER_WEEK = 0.1;
export const MAX_DROP_FROM_PEAK = 2;
const LEARNING_RATE = 0.25;
const MAX_STEP = 0.6;

export const EMPTY_MASTERY: MasteryState = { base: 0, peak: 0, evidence: 0, lastPractice: null };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round2 = (value: number) => Math.round(value * 100) / 100;

/** Replays the answers of one fundamental, in the order they happened. */
export function masteryFromEvidence(list: readonly Evidence[]): MasteryState {
  let average = 0;
  let peak = 0;
  let base = 0;
  let lastPractice: IsoDate | null = null;

  list.forEach((item, index) => {
    const weight = (0.5 + clamp(item.difficulty, 1, 5) / 5) * (item.firstTry ? 1 : 0.5);
    const step = Math.min(MAX_STEP, LEARNING_RATE * weight);
    average += step * (clamp(item.score, 0, 1) - average);
    const allowed = Math.min(MAX_LEVEL, (index + 1) / ANSWERS_PER_LEVEL);
    base = Math.min(average * MAX_LEVEL, allowed);
    peak = Math.max(peak, base);
    if (lastPractice === null || item.day > lastPractice) lastPractice = item.day;
  });

  return { base: round2(base), peak: round2(peak), evidence: list.length, lastPractice };
}

/** The level today, with the slow decay after two weeks without practice. */
export function masteryAt(state: MasteryState, today: IsoDate): number {
  if (state.lastPractice === null) return state.base;
  const idle = daysBetween(state.lastPractice, today);
  if (idle <= DECAY_GRACE_DAYS) return state.base;
  const drop = DECAY_PER_WEEK * Math.floor((idle - DECAY_GRACE_DAYS) / 7);
  const floor = Math.min(state.base, state.peak - MAX_DROP_FROM_PEAK);
  return round2(Math.max(0, state.base - drop, floor));
}

/** The whole level shown on screen (2.7 shows as level 2). */
export function displayLevel(level: number): number {
  return Math.floor(level + 1e-9);
}
