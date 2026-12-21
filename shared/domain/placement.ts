/**
 * The placement test (nivelamento, briefing §7.1 A): a short test per
 * fundamental, 5 to 8 questions, with a simple difficulty adjustment.
 *
 * - It starts at difficulty 2. A right answer moves the next question one level
 *   up, a wrong one one level down (1 to 5).
 * - It stops after 8 questions, or from the 5th on when it has settled: the last
 *   two answers went one up and one down (the level sits between them), or when
 *   the bank has nothing new near the target.
 * - The level found is the highest difficulty answered right that is not above a
 *   difficulty answered wrong: right at 3 and wrong at 2 says level 2, not 3.
 *   Nothing right says level 0.
 * - Episodes below that level can be skipped. The app suggests; the person decides.
 *
 * Deterministic: the same answers always pick the same next question.
 */

export const PLACEMENT_START = 2;
export const PLACEMENT_MIN = 5;
export const PLACEMENT_MAX = 8;

export interface PlacementItem {
  id: string;
  difficulty: number;
}

export interface PlacementStep {
  id: string;
  difficulty: number;
  correct: boolean;
}

const clampLevel = (n: number) => Math.min(5, Math.max(1, n));

/** The difficulty the next question should have. */
export function placementTarget(steps: readonly PlacementStep[]): number {
  let target = PLACEMENT_START;
  for (const step of steps) target = clampLevel(step.difficulty + (step.correct ? 1 : -1));
  return target;
}

function settled(steps: readonly PlacementStep[]): boolean {
  const [before, last] = steps.slice(-2);
  return before !== undefined && last !== undefined && before.correct !== last.correct;
}

/**
 * The next question: an unasked one as close as possible to the target
 * difficulty (ties go to the smallest id), or null when the test is over.
 */
export function nextPlacementItem(
  bank: readonly PlacementItem[],
  steps: readonly PlacementStep[],
): PlacementItem | null {
  if (steps.length >= PLACEMENT_MAX) return null;
  if (steps.length >= PLACEMENT_MIN && settled(steps)) return null;
  const asked = new Set(steps.map((s) => s.id));
  const target = placementTarget(steps);
  const left = bank
    .filter((item) => !asked.has(item.id))
    .sort(
      (a, b) =>
        Math.abs(a.difficulty - target) - Math.abs(b.difficulty - target) ||
        a.id.localeCompare(b.id),
    );
  const best = left[0];
  if (!best) return null;
  // Past the minimum, a question two or more levels away would not tell much more.
  if (steps.length >= PLACEMENT_MIN && Math.abs(best.difficulty - target) >= 2) return null;
  return best;
}

/** The level from 0 to 5 that the answers show. */
export function placementLevel(steps: readonly PlacementStep[]): number {
  const right = steps.filter((s) => s.correct).map((s) => s.difficulty);
  if (right.length === 0) return 0;
  const wrong = steps.filter((s) => !s.correct).map((s) => s.difficulty);
  const highestRight = Math.max(...right);
  const lowestWrong = wrong.length > 0 ? Math.min(...wrong) : Infinity;
  return Math.min(highestRight, lowestWrong);
}

/** A bank good enough for a placement test: enough questions, and at least three levels. */
export function canPlace(bank: readonly PlacementItem[]): boolean {
  return bank.length >= PLACEMENT_MIN && new Set(bank.map((i) => i.difficulty)).size >= 3;
}

/** Episodes of the topic below the level found: the ones the person may skip. */
export function skippableEpisodes<T extends { id: string; topic: string; level: number }>(
  episodes: readonly T[],
  topic: string,
  level: number,
): T[] {
  return episodes.filter((e) => e.topic === topic && e.level < level);
}
