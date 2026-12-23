/**
 * The report of one day (docs/adr/0023): what was studied and learned, and what
 * was done at work. It is computed from what is already stored, never typed.
 */
import type { IsoDate } from '../domain/calendar.ts';
import type { TOPICS } from './engine.ts';
import type { TicketStatus } from './work.ts';

type Topic = (typeof TOPICS)[number];

export interface StudyDayReport {
  minutes: number;
  xp: number;
  /** Lessons finished on the day, with what to take from each. */
  lessons: Array<{ id: string; topic: Topic; title: string; takeaways: string[] }>;
  /** Lessons opened on the day and not finished yet. */
  started: Array<{ id: string; topic: Topic; title: string }>;
  exercises: {
    right: number;
    total: number;
    byTopic: Array<{ topic: Topic; right: number; total: number }>;
  };
  cardsReviewed: number;
}

export interface WorkDayReport {
  created: Array<{ id: number; title: string; room: string; status: TicketStatus }>;
  resolved: Array<{ id: number; title: string; room: string }>;
  /** Comments and changes on tickets that are not in the two lists above. */
  updated: Array<{ id: number; title: string; room: string }>;
  notes: Array<{ id: string; title: string }>;
  /** Minutes written on the tickets resolved today. */
  minutes: number;
}

export interface DayReport {
  day: IsoDate;
  today: IsoDate;
  study: StudyDayReport;
  work: WorkDayReport;
}
