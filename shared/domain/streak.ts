/**
 * Streaks, derived by replaying the study days (docs/adr/0003): nothing here is
 * a counter stored in the database, so the result is always consistent.
 *
 * Daily streak (plan §6):
 * - A day counts when it meets the minimum goal: 1 scene or about 10 minutes
 *   (5 minutes on an exam day).
 * - Planned rest weekdays are neutral: they neither break nor add.
 * - A shield is earned every 7 counted days in a row (at most 2 kept). It is
 *   used automatically when a past study day has no minimum goal.
 * - Today never breaks anything: it is "pending" until it ends.
 *
 * Weekly streak (the main metric): Monday to Sunday, met when the minutes reach
 * the planned hours. The target only counts planned study days since the start,
 * and exam days count half.
 *
 * Self-league: this week compared with the average of the last 4 weeks. There is
 * no ranking against other people.
 */
import {
  addDays,
  daysBetween,
  isoWeekday,
  startOfIsoWeek,
  type IsoDate,
  type Weekday,
} from './calendar.ts';

export interface StudyRecord {
  /** Local study day (already shifted by the 0 h or 3 h rollover). */
  day: IsoDate;
  minutes: number;
  scenes: number;
}

export interface ExamPeriodRange {
  start: IsoDate;
  end: IsoDate;
}

export interface StreakRules {
  /** First day that counts (the onboarding day). */
  start: IsoDate;
  today: IsoDate;
  restWeekdays: readonly Weekday[];
  examPeriods: readonly ExamPeriodRange[];
  /** Minutes of a full episode: reaching it is the "full goal" of the day. */
  episodeMinutes: number;
  studyHoursPerWeek: number;
  preferredDays: readonly Weekday[];
}

export const MIN_GOAL_MINUTES = 10;
export const MIN_GOAL_MINUTES_EXAM = 5;
export const MIN_GOAL_SCENES = 1;
export const DAYS_PER_SHIELD = 7;
export const MAX_SHIELDS = 2;

export type DayKind = 'met' | 'missed' | 'shielded' | 'rest' | 'pending';

export interface DayStatus {
  day: IsoDate;
  kind: DayKind;
  minutes: number;
  scenes: number;
  exam: boolean;
  /** Reached the full goal (a whole episode; half of it on an exam day). */
  fullGoal: boolean;
}

export interface DailyStreak {
  current: number;
  best: number;
  shields: number;
  /** Days left until the next shield (0 when the shields are full). */
  daysToNextShield: number;
  days: DayStatus[];
  today: DayStatus;
}

export function isExamDay(day: IsoDate, periods: readonly ExamPeriodRange[]): boolean {
  return periods.some((p) => p.start <= day && day <= p.end);
}

function byDay(records: readonly StudyRecord[]): Map<IsoDate, StudyRecord> {
  const map = new Map<IsoDate, StudyRecord>();
  for (const record of records) {
    const previous = map.get(record.day);
    map.set(record.day, {
      day: record.day,
      minutes: (previous?.minutes ?? 0) + record.minutes,
      scenes: (previous?.scenes ?? 0) + record.scenes,
    });
  }
  return map;
}

export function meetsMinimumGoal(record: StudyRecord | undefined, exam: boolean): boolean {
  if (!record) return false;
  const minutes = exam ? MIN_GOAL_MINUTES_EXAM : MIN_GOAL_MINUTES;
  return record.scenes >= MIN_GOAL_SCENES || record.minutes >= minutes;
}

export function dailyStreak(records: readonly StudyRecord[], rules: StreakRules): DailyStreak {
  const studied = byDay(records);
  const days: DayStatus[] = [];
  let current = 0;
  let best = 0;
  let shields = 0;
  let sinceShield = 0;

  for (let day = rules.start; day <= rules.today; day = addDays(day, 1)) {
    const record = studied.get(day);
    const exam = isExamDay(day, rules.examPeriods);
    const fullTarget = exam ? rules.episodeMinutes / 2 : rules.episodeMinutes;
    const base = {
      day,
      minutes: record?.minutes ?? 0,
      scenes: record?.scenes ?? 0,
      exam,
      fullGoal: (record?.minutes ?? 0) >= fullTarget,
    };

    let kind: DayKind;
    if (rules.restWeekdays.includes(isoWeekday(day))) {
      kind = 'rest';
    } else if (meetsMinimumGoal(record, exam)) {
      kind = 'met';
      current++;
      best = Math.max(best, current);
      sinceShield++;
      if (sinceShield === DAYS_PER_SHIELD) {
        shields = Math.min(MAX_SHIELDS, shields + 1);
        sinceShield = 0;
      }
    } else if (day === rules.today) {
      kind = 'pending';
    } else if (current > 0 && shields > 0) {
      kind = 'shielded';
      shields--;
    } else {
      kind = 'missed';
      current = 0;
      sinceShield = 0;
    }
    days.push({ ...base, kind });
  }

  const today = days.at(-1) ?? {
    day: rules.today,
    kind: 'pending' as const,
    minutes: 0,
    scenes: 0,
    exam: isExamDay(rules.today, rules.examPeriods),
    fullGoal: false,
  };
  return {
    current,
    best,
    shields,
    daysToNextShield: shields >= MAX_SHIELDS ? 0 : DAYS_PER_SHIELD - sinceShield,
    days,
    today,
  };
}

// ---------------------------------------------------------------------------
// Weekly streak and self-league
// ---------------------------------------------------------------------------

export interface WeekStatus {
  /** Monday of the week. */
  start: IsoDate;
  minutes: number;
  /** Planned minutes, already reduced for exam days and days before the start. */
  target: number;
  met: boolean;
  inProgress: boolean;
}

export interface WeeklyStreak {
  current: number;
  best: number;
  weeks: WeekStatus[];
  thisWeek: WeekStatus;
}

/** Planned study days: preferred days that are not planned rest. */
export function plannedStudyDays(
  rules: Pick<StreakRules, 'preferredDays' | 'restWeekdays'>,
): Weekday[] {
  const days = rules.preferredDays.filter((d) => !rules.restWeekdays.includes(d));
  return days.length > 0 ? [...days] : [...rules.preferredDays];
}

export function weeklyStreak(records: readonly StudyRecord[], rules: StreakRules): WeeklyStreak {
  const studied = byDay(records);
  const studyDays = plannedStudyDays(rules);
  const perDay = studyDays.length > 0 ? (rules.studyHoursPerWeek * 60) / studyDays.length : 0;
  const weeks: WeekStatus[] = [];
  let current = 0;
  let best = 0;

  const lastWeek = startOfIsoWeek(rules.today);
  for (let week = startOfIsoWeek(rules.start); week <= lastWeek; week = addDays(week, 7)) {
    let minutes = 0;
    let target = 0;
    for (let i = 0; i < 7; i++) {
      const day = addDays(week, i);
      minutes += studied.get(day)?.minutes ?? 0;
      if (day < rules.start || !studyDays.includes(isoWeekday(day))) continue;
      target += perDay * (isExamDay(day, rules.examPeriods) ? 0.5 : 1);
    }
    target = Math.round(target);
    const inProgress = week === lastWeek;
    const met = target > 0 && minutes >= target;
    weeks.push({ start: week, minutes, target, met, inProgress });

    if (target === 0) continue; // a week with nothing planned is neutral
    if (met) {
      current++;
      best = Math.max(best, current);
    } else if (!inProgress) {
      current = 0;
    }
  }

  return { current, best, weeks, thisWeek: weeks.at(-1)! };
}

export interface SelfLeague {
  thisWeek: number;
  /** Average minutes of up to 4 previous weeks; null in the first week. */
  average: number | null;
  weeksCompared: number;
  /** thisWeek minus average, in minutes. */
  difference: number | null;
}

export function selfLeague(weeks: readonly WeekStatus[]): SelfLeague {
  const thisWeek = weeks.at(-1)?.minutes ?? 0;
  const previous = weeks.slice(0, -1).slice(-4);
  if (previous.length === 0) {
    return { thisWeek, average: null, weeksCompared: 0, difference: null };
  }
  const average = Math.round(previous.reduce((sum, w) => sum + w.minutes, 0) / previous.length);
  return { thisWeek, average, weeksCompared: previous.length, difference: thisWeek - average };
}

/** How many days of the week are left, counting today. */
export function daysLeftInWeek(today: IsoDate): number {
  return daysBetween(today, addDays(startOfIsoWeek(today), 6)) + 1;
}
