/**
 * What the study screens receive (docs/adr/0023): the topics of the day, the
 * page of a topic, a lesson with its exercises and a practice round, all already
 * in the person's language. Content files keep both languages (`{ pt, en }`); the
 * server picks one with `localize` before sending.
 */
import type { IsoDate } from '../domain/calendar.ts';
import type { TopicReason } from '../domain/recommend.ts';
import type { DeckTopic, Exercise, Lesson, Video } from './content.ts';

/** Replaces every `{ pt, en }` text by a plain string, deep inside a value. */
export type Localized<T> = T extends { pt: string; en: string }
  ? { pt: string; en: string } extends T
    ? string
    : T
  : T extends readonly (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T;

function isBilingual(value: object): value is { pt: string; en: string } {
  const keys = Object.keys(value);
  return (
    keys.length === 2 &&
    typeof (value as { pt?: unknown }).pt === 'string' &&
    typeof (value as { en?: unknown }).en === 'string'
  );
}

export function localize<T>(value: T, language: 'pt-BR' | 'en'): Localized<T> {
  if (Array.isArray(value)) {
    return value.map((item: unknown) => localize(item, language)) as Localized<T>;
  }
  if (value !== null && typeof value === 'object') {
    if (isBilingual(value)) return (language === 'en' ? value.en : value.pt) as Localized<T>;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, localize(item, language)]),
    ) as Localized<T>;
  }
  return value as Localized<T>;
}

export type ExerciseView = Localized<Exercise>;
export type LessonView = Localized<Lesson>;
export type LessonBlock = LessonView['content'][number];
export type VideoView = Localized<Video>;

export type LessonStatus = 'not-started' | 'in-progress' | 'done' | 'mastered' | 'skipped';

export interface LessonSummary {
  id: string;
  topic: DeckTopic;
  group: string;
  title: string;
  summary: string;
  level: number;
  /** An estimate from the length of the text and the number of exercises. */
  minutes: number;
  exercises: number;
  /** Whether it has a video of its own. */
  hasVideo: boolean;
  status: LessonStatus;
}

/** One lesson, ready to study. */
export interface LessonPage {
  lesson: LessonView;
  minutes: number;
  status: LessonStatus;
  videos: VideoView[];
  /** The one after it in the suggested order that is not done yet. */
  next: { id: string; title: string } | null;
}

export interface TopicSummary {
  topic: DeckTopic;
  lessons: number;
  /** Done, mastered or skipped by the placement test. */
  done: number;
  /** The first one not finished, starting from the one already begun; null when all are done. */
  next: LessonSummary | null;
  /** 0 to 5, from the answers (shared/domain/mastery.ts). */
  mastery: number;
  lastPractice: IsoDate | null;
  /** Why it is suggested today, most important first; empty when nothing stands out. */
  reasons: TopicReason[];
}

/** What to study today: suggestions, never an order. */
export interface StudyToday {
  today: IsoDate;
  /** A planned day off: the suggestion is still there for who wants it. */
  restDay: boolean;
  /** The topic suggested for today; the same as the first of `topics`. */
  recommended: DeckTopic | null;
  /** Every topic with lessons, the most recommended first. */
  topics: TopicSummary[];
}

export interface TopicPage {
  topic: DeckTopic;
  mastery: number;
  lessons: LessonSummary[];
  /** Every video of the topic, the general ones first. */
  videos: VideoView[];
}

/** A round of exercises of one topic, or of everything studied (`mixed`). */
export interface PracticeRound {
  topic: DeckTopic | 'mixed';
  exercises: ExerciseView[];
}
