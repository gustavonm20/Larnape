/**
 * What to study today: every topic in order of how much it is worth it now, with
 * the reasons (docs/adr/0023). It only suggests. The person may open any topic
 * and any lesson, always. Deterministic: the same state gives the same order.
 *
 * Each topic gets points for: a lesson already begun, today's focus in the weekly
 * rhythm, being one of the person's priorities, a low mastery, due review cards and
 * the English quota when the days left in the week are just enough. Yesterday's
 * topic loses points (interleaving), and so does one with nothing new to read.
 * The reasons are codes with values, so the screen can say them in any language.
 */
import { addDays, isoWeekday, startOfIsoWeek, type IsoDate, type Weekday } from './calendar.ts';
import type { FundamentalId, Rhythm, StudyFocus, WeekdayKey } from './catalog.ts';

export type StudyTopic = FundamentalId | 'english';

/** The topics each focus of the weekly rhythm covers. */
export const FOCUS_TOPICS: Record<StudyFocus, readonly StudyTopic[]> = {
  'python-cs50': ['python', 'testing'],
  'cs50-python': ['python', 'testing'],
  sql: ['sql'],
  'git-linux': ['git', 'linux', 'networking'],
  python: ['python'],
  git: ['git'],
  linux: ['linux'],
  cloud: ['cloud'],
  http: ['http'],
  'docker-cicd': ['docker-cicd'],
  networking: ['networking'],
  security: ['security'],
  testing: ['testing'],
  english: ['english'],
  'own-theme': [],
  review: [],
  special: [],
  rest: [],
};

export interface TopicStanding {
  topic: StudyTopic;
  /** Lessons not finished yet. */
  lessonsLeft: number;
  /** A lesson was begun and not finished. */
  begun: boolean;
  /** 0 to 5; a topic never practiced counts as 0. */
  mastery: number;
  dueCards: number;
  lastPractice: IsoDate | null;
}

export interface RecommendInput {
  today: IsoDate;
  rhythm: Rhythm;
  restWeekdays: readonly Weekday[];
  topics: readonly TopicStanding[];
  /** The person's fundamentals, the most important first (shared/domain/personalize.ts). */
  priorities: readonly FundamentalId[];
  /** Days with English this week. */
  englishThisWeek: number;
}

export type TopicReason =
  | { code: 'begun' }
  | { code: 'rhythm'; weekday: Weekday }
  | { code: 'english-quota'; missing: number }
  | { code: 'priority'; place: number }
  | { code: 'due-cards'; count: number }
  | { code: 'weakest' };

export interface RankedTopic {
  topic: StudyTopic;
  score: number;
  reasons: TopicReason[];
}

/** English should show up on at least three days of the week (career report). */
export const ENGLISH_PER_WEEK = 3;

const POINTS = { begun: 3, rhythm: 4, english: 5, yesterday: -3, nothingNew: -4 } as const;
/** Points of the first, second and third priorities. */
const PRIORITY_POINTS = [3, 2, 1] as const;

/** Study days left this week, counting today (days off do not count). */
export function studyDaysLeft(
  input: Pick<RecommendInput, 'today' | 'rhythm' | 'restWeekdays'>,
): number {
  const sunday = addDays(startOfIsoWeek(input.today), 6);
  let count = 0;
  for (let day = input.today; day <= sunday; day = addDays(day, 1)) {
    if (!isRestDay({ ...input, today: day })) count++;
  }
  return count;
}

export function isRestDay({
  today,
  rhythm,
  restWeekdays,
}: Pick<RecommendInput, 'today' | 'rhythm' | 'restWeekdays'>): boolean {
  const weekday = isoWeekday(today);
  return restWeekdays.includes(weekday) || rhythm[String(weekday) as WeekdayKey] === 'rest';
}

export function rankTopics(input: RecommendInput): RankedTopic[] {
  const weekday = isoWeekday(input.today);
  const focus = input.rhythm[String(weekday) as WeekdayKey];
  const yesterday = addDays(input.today, -1);
  const missing = ENGLISH_PER_WEEK - input.englishThisWeek;
  // Not on a day off: there would be no day left to meet it, or a better one ahead.
  const englishNow = missing > 0 && !isRestDay(input) && missing >= studyDaysLeft(input);
  const levels = input.topics.filter((t) => t.lastPractice !== null).map((t) => t.mastery);
  const lowest = Math.min(...levels);
  const uneven = levels.length > 1 && Math.max(...levels) > lowest;

  return input.topics
    .map((standing, index): RankedTopic & { index: number } => {
      const { topic } = standing;
      const reasons: TopicReason[] = [];
      let score = (5 - standing.mastery) / 2;
      if (standing.lastPractice === input.today && topic === 'english') {
        // Today's English is done: the quota does not push it again.
      } else if (topic === 'english' && englishNow) {
        score += POINTS.english;
        reasons.push({ code: 'english-quota', missing });
      }
      if (standing.begun) {
        score += POINTS.begun;
        reasons.push({ code: 'begun' });
      }
      if (FOCUS_TOPICS[focus].includes(topic)) {
        score += POINTS.rhythm;
        reasons.push({ code: 'rhythm', weekday });
      }
      const place = input.priorities.indexOf(topic as FundamentalId);
      const points = place === -1 ? undefined : PRIORITY_POINTS[place];
      if (points !== undefined) {
        score += points;
        reasons.push({ code: 'priority', place: place + 1 });
      }
      if (standing.dueCards > 0) {
        score += Math.min(2, standing.dueCards / 5);
        reasons.push({ code: 'due-cards', count: standing.dueCards });
      }
      if (uneven && standing.lastPractice !== null && standing.mastery === lowest) {
        reasons.push({ code: 'weakest' });
      }
      if (standing.lastPractice === yesterday) score += POINTS.yesterday;
      if (standing.lessonsLeft === 0) score += POINTS.nothingNew;
      return { topic, score, reasons, index };
    })
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ topic, score, reasons }) => ({ topic, score, reasons }));
}
