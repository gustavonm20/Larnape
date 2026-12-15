import { describe, expect, it } from 'vitest';
import { LEVELS, levelFor, totalXp, xpForEpisode } from './xp.ts';
import {
  EMPTY_MASTERY,
  displayLevel,
  masteryAt,
  masteryFromEvidence,
  type Evidence,
} from './mastery.ts';

describe('xp', () => {
  it('rewards scenes, first tries, the whole episode and the daily goal', () => {
    const events = xpForEpisode({
      scenesCompleted: 5,
      firstTryCorrect: 8,
      completed: true,
      kind: 'regular',
      reachedDailyGoal: true,
    });
    expect(events).toEqual([
      { type: 'scene', amount: 50 },
      { type: 'firstTryItem', amount: 16 },
      { type: 'episode', amount: 20 },
      { type: 'dailyGoal', amount: 15 },
    ]);
    expect(totalXp(events)).toBe(101);
  });

  it('gives the special and unplugged bonuses only for finished episodes', () => {
    const half = xpForEpisode({
      scenesCompleted: 2,
      firstTryCorrect: 0,
      completed: false,
      kind: 'special',
      reachedDailyGoal: false,
    });
    expect(half).toEqual([{ type: 'scene', amount: 20 }]);
    const unplugged = xpForEpisode({
      scenesCompleted: 5,
      firstTryCorrect: 0,
      completed: true,
      kind: 'unplugged',
      reachedDailyGoal: false,
    });
    expect(unplugged.map((e) => e.type)).toContain('unplugged');
  });

  it('maps XP to the 10 levels, from Figuração to Direção', () => {
    expect(LEVELS).toHaveLength(10);
    expect(levelFor(0)).toMatchObject({ number: 1, name: 'Figuração', progress: 0 });
    expect(levelFor(900)).toMatchObject({ number: 2, name: 'Claquete', progress: 0.5 });
    expect(levelFor(24_000)).toMatchObject({
      number: 10,
      name: 'Direção',
      next: null,
      progress: 1,
    });
    expect(levelFor(-5).number).toBe(1);
  });
});

const answer = (day: string, score: number, difficulty = 3, firstTry = true): Evidence => ({
  day,
  score,
  difficulty,
  firstTry,
});

describe('mastery', () => {
  it('starts at zero and grows with right answers', () => {
    expect(masteryFromEvidence([])).toEqual(EMPTY_MASTERY);
    const some = masteryFromEvidence(Array.from({ length: 6 }, () => answer('2027-01-04', 1)));
    expect(some.base).toBeGreaterThan(0);
    expect(some.lastPractice).toBe('2027-01-04');
  });

  it('needs at least 15 answers for level 5', () => {
    const few = masteryFromEvidence(Array.from({ length: 6 }, () => answer('2027-01-04', 1, 5)));
    expect(few.base).toBeLessThanOrEqual(2);
    const many = masteryFromEvidence(Array.from({ length: 60 }, () => answer('2027-01-04', 1, 5)));
    expect(many.base).toBeGreaterThan(4.5);
  });

  it('weighs first tries and harder items more', () => {
    // 15 answers, so the "answers per level" cap does not hide the difference.
    const run = (difficulty: number, firstTry: boolean) =>
      masteryFromEvidence(
        Array.from({ length: 15 }, () => answer('2027-01-04', 1, difficulty, firstTry)),
      ).base;
    expect(run(5, true)).toBeGreaterThan(run(1, true));
    expect(run(3, true)).toBeGreaterThan(run(3, false));
  });

  it('decays 0.1 per week after 14 days, never more than 2 below the peak', () => {
    const state = { base: 4, peak: 4.5, evidence: 30, lastPractice: '2027-01-01' };
    expect(masteryAt(state, '2027-01-15')).toBe(4); // 14 days: still fine
    expect(masteryAt(state, '2027-01-22')).toBe(3.9); // 21 days: one week of decay
    expect(masteryAt(state, '2028-01-01')).toBe(2.5); // a year: floor at peak - 2
  });

  it('shows whole levels', () => {
    expect(displayLevel(2.7)).toBe(2);
    expect(displayLevel(3)).toBe(3);
  });
});
