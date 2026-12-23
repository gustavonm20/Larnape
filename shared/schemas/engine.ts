/**
 * What the learning engine exchanges with the screens (Phase 2.2): study
 * sessions, answers and the progress summary.
 */
import { z } from 'zod';
import type { IsoDate } from '../domain/calendar.ts';
import { FUNDAMENTAL_IDS } from '../domain/catalog.ts';
import type { DayKind, SelfLeague, WeekStatus } from '../domain/streak.ts';
import type { LevelInfo } from '../domain/xp.ts';

/** The 9 kinds of exercise of the briefing (§7.1 E), plus two for English (docs/adr/0023). */
export const EXERCISE_TYPES = [
  'multiple-choice',
  'true-false',
  'fill-code',
  'parsons',
  'match-pairs',
  'predict-output',
  'find-bug',
  'type-command',
  'open-answer',
  'dictation',
  'build-sentence',
] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

export const TOPICS = [...FUNDAMENTAL_IDS, 'english', 'theme'] as const;

export const SESSION_KINDS = [
  'regular',
  'reinforcement',
  'special',
  'unplugged',
  'review',
  'placement',
] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];

/** How much the person leaned on AI for an answer (briefing: AI as a tutor, not the author). */
export const AI_USES = ['none', 'concept', 'hint', 'solution'] as const;

const id = z.string().trim().min(1).max(120);

export const sessionStartSchema = z.object({
  activityId: id,
  kind: z.enum(SESSION_KINDS),
});
export type SessionStart = z.infer<typeof sessionStartSchema>;

export const attemptInputSchema = z.object({
  sessionId: z.number().int().positive().nullable(),
  exerciseId: id,
  activityId: id.nullable(),
  topic: z.enum(TOPICS),
  exerciseType: z.enum(EXERCISE_TYPES),
  difficulty: z.number().int().min(1).max(5),
  correct: z.boolean(),
  score: z.number().min(0).max(1),
  /** 1 to 5, declared before seeing the result (the calibration gauge uses it). */
  confidence: z.number().int().min(1).max(5).nullable(),
  aiUse: z.enum(AI_USES),
  hintsUsed: z.number().int().min(0).max(20),
  timeMs: z.number().int().min(0).max(3_600_000),
  firstTry: z.boolean(),
  answer: z.unknown(),
});
export type AttemptInput = z.infer<typeof attemptInputSchema>;

export const sessionFinishSchema = z.object({
  minutes: z.number().int().min(0).max(600),
  scenesCompleted: z.number().int().min(0).max(5),
  completed: z.boolean(),
});
export type SessionFinish = z.infer<typeof sessionFinishSchema>;

export interface XpGain {
  type: string;
  amount: number;
}

export interface SessionResult {
  xp: XpGain[];
  totalXp: number;
  level: LevelInfo;
  /** The activity is done and the next ones may have opened (docs/adr/0013). */
  activityDone: boolean;
  mastered: boolean;
}

export interface ActivityState {
  activityId: string;
  status: 'in-progress' | 'done' | 'skipped';
  mastered: boolean;
  bestScore: number | null;
  doneAt: string | null;
}

export interface TopicMastery {
  topic: (typeof TOPICS)[number];
  /** 0 to 5, with decay applied for today. */
  level: number;
  evidence: number;
  lastPractice: IsoDate | null;
}

export interface ProgressSummary {
  today: IsoDate;
  xp: { total: number; level: LevelInfo };
  daily: {
    current: number;
    best: number;
    shields: number;
    daysToNextShield: number;
    today: DayKind;
    /** The last 14 days, oldest first. */
    recent: Array<{ day: IsoDate; kind: DayKind; minutes: number }>;
  };
  weekly: { current: number; best: number; thisWeek: WeekStatus };
  league: SelfLeague;
  mastery: TopicMastery[];
}
