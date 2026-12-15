import { describe, expect, it } from 'vitest';
import { localDay } from './calendar.ts';
import {
  dailyStreak,
  daysLeftInWeek,
  selfLeague,
  weeklyStreak,
  type StreakRules,
  type StudyRecord,
} from './streak.ts';

// 2027-01-04 is a Monday.
const RULES: StreakRules = {
  start: '2027-01-04',
  today: '2027-01-04',
  restWeekdays: [7],
  examPeriods: [],
  episodeMinutes: 40,
  studyHoursPerWeek: 6,
  preferredDays: [1, 2, 3, 4, 5, 6],
};

const studied = (day: string, minutes = 40, scenes = 5): StudyRecord => ({ day, minutes, scenes });
/** Consecutive days from `start`, all studied. */
function days(start: string, count: number): StudyRecord[] {
  const list: StudyRecord[] = [];
  const first = new Date(`${start}T12:00:00Z`);
  for (let i = 0; i < count; i++) {
    const d = new Date(first.getTime() + i * 86_400_000);
    list.push(studied(d.toISOString().slice(0, 10)));
  }
  return list;
}

describe('dailyStreak', () => {
  it('counts a day with one scene or about 10 minutes', () => {
    const rules = { ...RULES, today: '2027-01-06' };
    const result = dailyStreak([studied('2027-01-04', 3, 1), studied('2027-01-05', 10, 0)], rules);
    expect(result.days.map((d) => d.kind)).toEqual(['met', 'met', 'pending']);
    expect(result.current).toBe(2);
  });

  it('breaks on a missed study day and keeps the best', () => {
    const rules = { ...RULES, today: '2027-01-08' };
    const result = dailyStreak(
      [studied('2027-01-04'), studied('2027-01-05'), studied('2027-01-07'), studied('2027-01-08')],
      rules,
    );
    expect(result.days.map((d) => d.kind)).toEqual(['met', 'met', 'missed', 'met', 'met']);
    expect(result).toMatchObject({ current: 2, best: 2 });
  });

  it('treats a planned rest day as neutral', () => {
    // Sunday 2027-01-10 is a rest day: not studied, and the streak goes on.
    const rules = { ...RULES, today: '2027-01-11' };
    const result = dailyStreak(days('2027-01-04', 6).concat(studied('2027-01-11')), rules);
    expect(result.days.at(-2)!.kind).toBe('rest');
    expect(result.current).toBe(7);
  });

  it('never breaks on today, which is still pending', () => {
    const rules = { ...RULES, today: '2027-01-06' };
    const result = dailyStreak(days('2027-01-04', 2), rules);
    expect(result.today.kind).toBe('pending');
    expect(result.current).toBe(2);
  });

  it('earns a shield every 7 counted days and uses it on a missed day', () => {
    const rules = { ...RULES, restWeekdays: [], today: '2027-01-12' };
    // 7 days in a row (04 to 10), 11 missed, 12 studied.
    const result = dailyStreak(days('2027-01-04', 7).concat(studied('2027-01-12')), rules);
    expect(result.days.find((d) => d.day === '2027-01-11')!.kind).toBe('shielded');
    expect(result).toMatchObject({ current: 8, shields: 0 });
  });

  it('keeps at most 2 shields', () => {
    const rules = { ...RULES, restWeekdays: [], today: '2027-02-01' };
    const result = dailyStreak(days('2027-01-04', 28), rules);
    expect(result.shields).toBe(2);
    expect(result.daysToNextShield).toBe(0);
  });

  it('halves the goal in exam mode', () => {
    const rules = {
      ...RULES,
      today: '2027-01-06',
      examPeriods: [{ start: '2027-01-04', end: '2027-01-10' }],
    };
    const result = dailyStreak([studied('2027-01-04', 5, 0), studied('2027-01-05', 20, 0)], rules);
    expect(result.days.slice(0, 2).map((d) => d.kind)).toEqual(['met', 'met']);
    // 20 min is the full goal on an exam day (half of a 40 min episode).
    expect(result.days[1]!.fullGoal).toBe(true);
  });

  it('counts the study day with the 3 a.m. rollover', () => {
    // 02:59 in São Paulo on Jan 6 still belongs to Jan 5; 03:00 starts Jan 6.
    const before = localDay(new Date('2027-01-06T05:59:00Z'), 3);
    const after = localDay(new Date('2027-01-06T06:00:00Z'), 3);
    expect([before, after]).toEqual(['2027-01-05', '2027-01-06']);
    // At midnight rollover, 23:59 and 00:00 fall on different days.
    expect(localDay(new Date('2027-01-06T02:59:00Z'), 0)).toBe('2027-01-05');
    expect(localDay(new Date('2027-01-06T03:00:00Z'), 0)).toBe('2027-01-06');
  });
});

describe('weeklyStreak', () => {
  it('meets the week when the minutes reach the planned hours', () => {
    // 6 h over 6 planned days = 60 min per day.
    const rules = { ...RULES, today: '2027-01-17' };
    const week1 = [1, 2, 3, 4, 5, 6].map((i) => studied(`2027-01-0${3 + i}`, 60));
    const result = weeklyStreak(week1.concat(studied('2027-01-11', 30)), rules);
    expect(result.weeks.map((w) => [w.start, w.minutes, w.target, w.met])).toEqual([
      ['2027-01-04', 360, 360, true],
      ['2027-01-11', 30, 360, false],
    ]);
    // The second week is still in progress (today is its Sunday), so it does not break.
    expect(result.current).toBe(1);
  });

  it('breaks after a finished week below the target', () => {
    const rules = { ...RULES, today: '2027-01-18' };
    const result = weeklyStreak([studied('2027-01-04', 400), studied('2027-01-11', 10)], rules);
    expect(result).toMatchObject({ current: 0, best: 1 });
  });

  it('counts only the planned days after the start and halves exam days', () => {
    // Starting on Thursday: Thu, Fri, Sat planned = 180 min; Fri is an exam day = 150 min.
    const rules = {
      ...RULES,
      start: '2027-01-07',
      today: '2027-01-08',
      examPeriods: [{ start: '2027-01-08', end: '2027-01-08' }],
    };
    expect(weeklyStreak([], rules).thisWeek.target).toBe(150);
  });

  it('compares this week with the average of the last 4 (self-league)', () => {
    const weeks = [100, 200, 300, 400, 500, 250].map((minutes, i) => ({
      start: `w${i}`,
      minutes,
      target: 360,
      met: false,
      inProgress: i === 5,
    }));
    expect(selfLeague(weeks)).toEqual({
      thisWeek: 250,
      average: 350,
      weeksCompared: 4,
      difference: -100,
    });
    expect(selfLeague(weeks.slice(-1)).average).toBeNull();
  });

  it('knows how many days are left in the week', () => {
    expect(daysLeftInWeek('2027-01-04')).toBe(7);
    expect(daysLeftInWeek('2027-01-10')).toBe(1);
  });
});
