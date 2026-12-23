import { describe, expect, it } from 'vitest';
import { DEFAULT_RHYTHM } from './catalog.ts';
import { isRestDay, rankTopics, studyDaysLeft, type TopicStanding } from './recommend.ts';

const topic = (
  name: TopicStanding['topic'],
  parts: Partial<TopicStanding> = {},
): TopicStanding => ({
  topic: name,
  lessonsLeft: 3,
  begun: false,
  mastery: 0,
  dueCards: 0,
  lastPractice: null,
  ...parts,
});

/** 2026-12-15 is a Tuesday: the default rhythm says SQL. */
const base = {
  today: '2026-12-15',
  rhythm: DEFAULT_RHYTHM,
  restWeekdays: [7] as const,
  priorities: [] as const,
  englishThisWeek: 0,
};
const order = (topics: TopicStanding[], parts: Partial<Parameters<typeof rankTopics>[0]> = {}) =>
  rankTopics({ ...base, topics, ...parts });

describe('rankTopics', () => {
  it('keeps every topic, the one of today’s rhythm first', () => {
    const ranked = order([topic('python'), topic('sql'), topic('git')]);
    expect(ranked.map((r) => r.topic)).toEqual(['sql', 'python', 'git']);
    expect(ranked[0]!.reasons).toEqual([{ code: 'rhythm', weekday: 2 }]);
  });

  it('follows the person’s priorities when the rhythm says nothing about the topics', () => {
    const ranked = order([topic('git'), topic('linux'), topic('networking')], {
      priorities: ['networking', 'linux'],
    });
    expect(ranked.map((r) => r.topic)).toEqual(['networking', 'linux', 'git']);
    expect(ranked[0]!.reasons).toEqual([{ code: 'priority', place: 1 }]);
  });

  it('suggests going on with a lesson already begun', () => {
    const [first] = order([topic('git'), topic('linux', { begun: true })]);
    expect(first).toMatchObject({ topic: 'linux', reasons: [{ code: 'begun' }] });
  });

  it('gives yesterday’s topic a rest and leaves a finished one for the end', () => {
    const ranked = order([
      topic('git', { lastPractice: '2026-12-14' }),
      topic('linux'),
      topic('http', { lessonsLeft: 0 }),
    ]);
    expect(ranked.map((r) => r.topic)).toEqual(['linux', 'git', 'http']);
  });

  it('brings English up when the days left in the week are just enough', () => {
    // Thursday: three study days left (Thursday, Friday, Saturday).
    const thursday = { today: '2026-12-17' };
    expect(studyDaysLeft({ ...base, ...thursday })).toBe(3);
    const [first] = order([topic('git'), topic('english')], thursday);
    expect(first).toMatchObject({
      topic: 'english',
      reasons: [{ code: 'english-quota', missing: 3 }],
    });
    const [relaxed] = order([topic('git'), topic('english')], { ...thursday, englishThisWeek: 1 });
    expect(relaxed!.topic).toBe('git');
  });

  it('does not push the English quota on a day off', () => {
    const ranked = order([topic('git'), topic('english')], { today: '2026-12-20' });
    expect(ranked.flatMap((r) => r.reasons).map((r) => r.code)).not.toContain('english-quota');
  });

  it('points out the weakest topic only when there is something to compare', () => {
    const codes = (topics: TopicStanding[]) =>
      order(topics).flatMap((r) => r.reasons.map((reason) => [r.topic, reason.code]));
    expect(codes([topic('git'), topic('linux')])).toEqual([]);
    expect(
      codes([
        topic('git', { mastery: 1, lastPractice: '2026-12-01' }),
        topic('linux', { mastery: 3, lastPractice: '2026-12-01' }),
      ]),
    ).toEqual([['git', 'weakest']]);
  });
});

describe('isRestDay', () => {
  it('knows the days off of the settings and of the rhythm', () => {
    expect(isRestDay({ ...base, today: '2026-12-20' })).toBe(true);
    expect(isRestDay({ ...base, restWeekdays: [], today: '2026-12-20' })).toBe(true);
    expect(isRestDay(base)).toBe(false);
  });
});
