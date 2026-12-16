/**
 * Ensaios (spaced repetition) with FSRS, through ts-fsrs (plan §2 and §6).
 *
 * The scheduling itself is the library's; this module only decides what the
 * app needs around it: which cards are due today, how many new cards a day,
 * the button labels, and the file for Anki. Everything is pure, with "now" and
 * "today" passed in (docs/adr/0003).
 */
import {
  Rating,
  State,
  createEmptyCard,
  fsrs,
  type Card as FsrsCard,
  type FSRS,
  type Grade,
} from 'ts-fsrs';
import { daysBetween, localDay, type IsoDate } from './calendar.ts';

export const REVIEW_RATINGS = ['again', 'hard', 'good', 'easy'] as const;
export type ReviewRating = (typeof REVIEW_RATINGS)[number];

const GRADE: Record<ReviewRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

export const CARD_STATES = ['new', 'learning', 'review', 'relearning'] as const;
export type CardStateName = (typeof CARD_STATES)[number];

const STATE_NAME: Record<State, CardStateName> = {
  [State.New]: 'new',
  [State.Learning]: 'learning',
  [State.Review]: 'review',
  [State.Relearning]: 'relearning',
};
const STATE_VALUE: Record<CardStateName, State> = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
};

/** A suggestion, as in Anki: few new cards a day keep the reviews of the coming weeks light. */
export const NEW_CARDS_PER_DAY = 10;
/** The chance of remembering a card on its due day that FSRS aims for (its default). */
export const DESIRED_RETENTION = 0.9;

/** What the database keeps of each card's schedule (instants are ISO strings). */
export interface Schedule {
  due: string;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: CardStateName;
  lastReview: string | null;
}

export interface ReviewOutcome {
  schedule: Schedule;
  /** The schedule before this answer, for the review log. */
  before: Schedule;
}

function toFsrs(s: Schedule): FsrsCard {
  return {
    due: new Date(s.due),
    stability: s.stability,
    difficulty: s.difficulty,
    scheduled_days: s.scheduledDays,
    learning_steps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: STATE_VALUE[s.state],
    ...(s.lastReview ? { last_review: new Date(s.lastReview) } : {}),
  } as FsrsCard;
}

function fromFsrs(card: FsrsCard): Schedule {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: STATE_NAME[card.state],
    lastReview: card.last_review ? card.last_review.toISOString() : null,
  };
}

export interface SchedulerOptions {
  /** Spreads reviews a little so cards added together do not always come back together. */
  fuzz?: boolean;
}

function scheduler(options: SchedulerOptions = {}): FSRS {
  return fsrs({ request_retention: DESIRED_RETENTION, enable_fuzz: options.fuzz ?? true });
}

export function newSchedule(now: Date): Schedule {
  return fromFsrs(createEmptyCard(now));
}

export function reviewCard(
  schedule: Schedule,
  rating: ReviewRating,
  now: Date,
  options?: SchedulerOptions,
): ReviewOutcome {
  const next = scheduler(options).next(toFsrs(schedule), now, GRADE[rating]);
  return { schedule: fromFsrs(next.card), before: schedule };
}

/** When each answer would bring the card back, for the labels of the four buttons. */
export function previewIntervals(
  schedule: Schedule,
  now: Date,
  options?: SchedulerOptions,
): Record<ReviewRating, Interval> {
  const all = scheduler(options).repeat(toFsrs(schedule), now);
  const result = {} as Record<ReviewRating, Interval>;
  for (const rating of REVIEW_RATINGS) {
    result[rating] = intervalBetween(now, all[GRADE[rating]].card.due);
  }
  return result;
}

/** A time until the next review, rounded the way a person reads it. */
export interface Interval {
  unit: 'minutes' | 'hours' | 'days' | 'months' | 'years';
  value: number;
}

export function intervalBetween(from: Date, to: Date): Interval {
  const minutes = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60_000));
  if (minutes < 60) return { unit: 'minutes', value: minutes };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { unit: 'hours', value: hours };
  const days = Math.round(hours / 24);
  if (days < 31) return { unit: 'days', value: days };
  if (days < 365) return { unit: 'months', value: Math.round(days / 30.4) };
  return { unit: 'years', value: Math.round((days / 365) * 10) / 10 };
}

/**
 * Due today: a card in learning comes back at its exact minute; a card in
 * review is due for the whole study day of its date (as in Anki), so a card
 * due at 18:00 can be reviewed in the morning.
 */
export function isDue(
  schedule: Schedule,
  now: Date,
  today: IsoDate,
  rolloverHour: 0 | 3 = 0,
): boolean {
  const due = new Date(schedule.due);
  if (schedule.state === 'new') return false; // new cards follow the daily limit instead
  if (schedule.state === 'review') return localDay(due, rolloverHour) <= today;
  return due.getTime() <= now.getTime();
}

/** Days a review card is late (0 when on time or in learning). */
export function overdueDays(schedule: Schedule, today: IsoDate, rolloverHour: 0 | 3 = 0): number {
  if (schedule.state !== 'review') return 0;
  return Math.max(0, daysBetween(localDay(new Date(schedule.due), rolloverHour), today));
}

/** New cards still allowed today, given how many were seen for the first time today. */
export function newCardsLeft(introducedToday: number, limit = NEW_CARDS_PER_DAY): number {
  return Math.max(0, limit - introducedToday);
}

// ---------------------------------------------------------------------------
// Anki export
// ---------------------------------------------------------------------------

export interface ExportCard {
  front: string;
  back: string;
  tags: readonly string[];
}

/** A field in Anki's text format: quoted when it has a tab, a quote or a line break. */
function ankiField(value: string): string {
  return /[\t"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** Anki tags have no spaces: "Linux e redes" becomes "Linux_e_redes". */
export function ankiTag(value: string): string {
  return value.trim().replace(/\s+/g, '_');
}

/**
 * A plain-text file Anki 2.1.54+ imports (docs.ankiweb.net, "Text files"):
 * tab-separated, no HTML, the third column holds the tags, and every card also
 * gets the "larnape" tag. The column names are only shown in Anki's import screen.
 */
export function ankiExport(
  cards: readonly ExportCard[],
  columns: readonly [string, string, string],
): string {
  const lines = [
    '#separator:Tab',
    '#html:false',
    `#columns:${columns.join('\t')}`,
    '#tags column:3',
    '#tags:larnape',
    ...cards.map((card) =>
      [card.front, card.back, card.tags.map(ankiTag).join(' ')].map(ankiField).join('\t'),
    ),
  ];
  return `${lines.join('\n')}\n`;
}
