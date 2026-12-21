import { describe, expect, it } from 'vitest';
import {
  PLACEMENT_MAX,
  PLACEMENT_MIN,
  canPlace,
  nextPlacementItem,
  placementLevel,
  placementTarget,
  skippableEpisodes,
  type PlacementItem,
  type PlacementStep,
} from './placement.ts';

const BANK: PlacementItem[] = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5].map((difficulty, i) => ({
  id: `q${i}`,
  difficulty,
}));

/** Runs a whole test for someone who knows everything up to `knows`. */
function run(knows: number, bank = BANK): PlacementStep[] {
  const steps: PlacementStep[] = [];
  for (let item = nextPlacementItem(bank, steps); item; item = nextPlacementItem(bank, steps)) {
    steps.push({ ...item, correct: item.difficulty <= knows });
  }
  return steps;
}

describe('placement test', () => {
  it('starts at difficulty 2 and moves one level after each answer', () => {
    expect(placementTarget([])).toBe(2);
    expect(placementTarget([{ id: 'a', difficulty: 2, correct: true }])).toBe(3);
    expect(placementTarget([{ id: 'a', difficulty: 1, correct: false }])).toBe(1);
    expect(placementTarget([{ id: 'a', difficulty: 5, correct: true }])).toBe(5);
  });

  it('asks between 5 and 8 questions, never the same twice', () => {
    for (const knows of [0, 1, 2, 3, 4, 5]) {
      const steps = run(knows);
      expect(steps.length).toBeGreaterThanOrEqual(PLACEMENT_MIN);
      expect(steps.length).toBeLessThanOrEqual(PLACEMENT_MAX);
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
    }
  });

  it('finds the level of someone who answers consistently', () => {
    for (const knows of [0, 1, 2, 3, 4, 5]) {
      expect(placementLevel(run(knows)), `knows ${knows}`).toBe(knows);
    }
  });

  it('is deterministic', () => {
    expect(run(3)).toEqual(run(3));
  });

  it('does not let a lucky hard answer hide a miss below it', () => {
    const steps: PlacementStep[] = [
      { id: 'a', difficulty: 2, correct: false },
      { id: 'b', difficulty: 3, correct: true },
    ];
    expect(placementLevel(steps)).toBe(2);
    expect(placementLevel([{ id: 'a', difficulty: 1, correct: false }])).toBe(0);
  });

  it('stops early when the bank has nothing near the target', () => {
    const small: PlacementItem[] = [1, 1, 1, 1, 1, 5].map((d, i) => ({
      id: `s${i}`,
      difficulty: d,
    }));
    expect(run(1, small).length).toBeLessThanOrEqual(small.length);
  });

  it('needs a bank with enough questions and levels', () => {
    expect(canPlace(BANK)).toBe(true);
    expect(canPlace(BANK.slice(0, 4))).toBe(false);
    expect(canPlace([1, 1, 2, 2, 2].map((d, i) => ({ id: `x${i}`, difficulty: d })))).toBe(false);
  });

  it('offers the episodes of the topic below the level', () => {
    const episodes = [
      { id: 'sql-1', topic: 'sql', level: 1 },
      { id: 'sql-3', topic: 'sql', level: 3 },
      { id: 'git-1', topic: 'git', level: 1 },
    ];
    expect(skippableEpisodes(episodes, 'sql', 3).map((e) => e.id)).toEqual(['sql-1']);
    expect(skippableEpisodes(episodes, 'sql', 0)).toEqual([]);
  });
});
