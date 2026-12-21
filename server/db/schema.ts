/**
 * Drizzle description of the tables created by server/db/migrations/*.sql.
 * The SQL files are the source of truth; database.test.ts checks this file
 * still matches them.
 */
import { integer, primaryKey, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { Weekday } from '../../shared/domain/calendar.ts';
import type { Rhythm } from '../../shared/domain/catalog.ts';
import type { ExamPeriod } from '../../shared/schemas/profile.ts';

/** One person who studies with this Larnape (docs/adr/0011). */
export const person = sqliteTable('person', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  /** JSON validated by shared/schemas/profile.ts (docs/adr/0012). */
  profile: text('profile', { mode: 'json' }).$type<unknown>().notNull(),
  onboardedAt: text('onboarded_at').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const settings = sqliteTable('settings', {
  personId: integer('person_id')
    .primaryKey()
    .references(() => person.id, { onDelete: 'cascade' }),
  theme: text('theme').notNull(),
  sound: integer('sound', { mode: 'boolean' }).notNull(),
  motion: text('motion').notNull(),
  textSize: text('text_size').notNull().default('normal'),
  language: text('language').notNull().default('pt-BR'),
  dayRolloverHour: integer('day_rollover_hour').notNull(),
  unpluggedWeekday: integer('unplugged_weekday').notNull(),
  restWeekdays: text('rest_weekdays', { mode: 'json' }).$type<Weekday[]>().notNull(),
  examPeriods: text('exam_periods', { mode: 'json' }).$type<ExamPeriod[]>().notNull(),
  episodeMinutes: integer('episode_minutes').notNull(),
  rhythm: text('rhythm', { mode: 'json' }).$type<Rhythm>().notNull(),
  autoplayNext: integer('autoplay_next', { mode: 'boolean' }).notNull(),
  aiEnabled: integer('ai_enabled', { mode: 'boolean' }).notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const milestone = sqliteTable(
  'milestone',
  {
    personId: integer('person_id')
      .notNull()
      .references(() => person.id, { onDelete: 'cascade' }),
    id: text('id').notNull(),
    ruleId: text('rule_id'),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    kind: text('kind').notNull(),
    date: text('date').notNull(),
    precision: text('precision').notNull(),
    source: text('source').notNull(),
    reportStatus: text('report_status').notNull(),
    linkVerified: integer('link_verified', { mode: 'boolean' }).notNull().default(false),
    isEstimate: integer('is_estimate', { mode: 'boolean' }).notNull().default(false),
    caveat: text('caveat'),
    edited: integer('edited', { mode: 'boolean' }).notNull().default(false),
    doneAt: text('done_at'),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.personId, table.id] })],
);

export const studySession = sqliteTable('study_session', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  activityId: text('activity_id').notNull(),
  kind: text('kind').notNull(),
  startedAt: text('started_at').notNull(),
  endedAt: text('ended_at'),
  localDay: text('local_day'),
  minutes: integer('minutes').notNull().default(0),
  scenesCompleted: integer('scenes_completed').notNull().default(0),
  completed: integer('completed', { mode: 'boolean' }).notNull().default(false),
});

export const attempt = sqliteTable('attempt', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  sessionId: integer('session_id').references(() => studySession.id, { onDelete: 'set null' }),
  exerciseId: text('exercise_id').notNull(),
  activityId: text('activity_id'),
  topic: text('topic').notNull(),
  exerciseType: text('exercise_type').notNull(),
  difficulty: integer('difficulty').notNull(),
  correct: integer('correct', { mode: 'boolean' }).notNull(),
  score: real('score').notNull(),
  confidence: integer('confidence'),
  aiUse: text('ai_use').notNull().default('none'),
  hintsUsed: integer('hints_used').notNull().default(0),
  timeMs: integer('time_ms').notNull().default(0),
  firstTry: integer('first_try', { mode: 'boolean' }).notNull(),
  unplugged: integer('unplugged', { mode: 'boolean' }).notNull().default(false),
  /** JSON text, written with JSON.stringify (a null answer is the text 'null'). */
  answer: text('answer').notNull().default('null'),
  localDay: text('local_day').notNull(),
  createdAt: text('created_at').notNull(),
});

export const activityProgress = sqliteTable(
  'activity_progress',
  {
    personId: integer('person_id')
      .notNull()
      .references(() => person.id, { onDelete: 'cascade' }),
    activityId: text('activity_id').notNull(),
    status: text('status').notNull(),
    mastered: integer('mastered', { mode: 'boolean' }).notNull().default(false),
    bestScore: real('best_score'),
    startedAt: text('started_at').notNull(),
    doneAt: text('done_at'),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.personId, table.activityId] })],
);

export const xpEvent = sqliteTable('xp_event', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  amount: integer('amount').notNull(),
  refId: text('ref_id'),
  localDay: text('local_day').notNull(),
  createdAt: text('created_at').notNull(),
});

export const streakDay = sqliteTable(
  'streak_day',
  {
    personId: integer('person_id')
      .notNull()
      .references(() => person.id, { onDelete: 'cascade' }),
    localDay: text('local_day').notNull(),
    minutes: integer('minutes').notNull().default(0),
    scenes: integer('scenes').notNull().default(0),
    minGoalMet: integer('min_goal_met', { mode: 'boolean' }).notNull().default(false),
    fullGoalMet: integer('full_goal_met', { mode: 'boolean' }).notNull().default(false),
    flag: text('flag'),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.personId, table.localDay] })],
);

export const card = sqliteTable('card', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  origin: text('origin').notNull(),
  deckId: text('deck_id'),
  sourceId: text('source_id'),
  topic: text('topic').notNull(),
  front: text('front').notNull().default(''),
  back: text('back').notNull().default(''),
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull().default([]),
  due: text('due').notNull(),
  stability: real('stability').notNull().default(0),
  difficulty: real('difficulty').notNull().default(0),
  scheduledDays: integer('scheduled_days').notNull().default(0),
  learningSteps: integer('learning_steps').notNull().default(0),
  reps: integer('reps').notNull().default(0),
  lapses: integer('lapses').notNull().default(0),
  state: text('state').notNull().default('new'),
  lastReview: text('last_review'),
  suspended: integer('suspended', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const reviewLog = sqliteTable('review_log', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  cardId: integer('card_id')
    .notNull()
    .references(() => card.id, { onDelete: 'cascade' }),
  rating: text('rating').notNull(),
  state: text('state').notNull(),
  due: text('due').notNull(),
  stability: real('stability').notNull(),
  difficulty: real('difficulty').notNull(),
  scheduledDays: integer('scheduled_days').notNull(),
  learningSteps: integer('learning_steps').notNull(),
  durationMs: integer('duration_ms').notNull().default(0),
  reviewedAt: text('reviewed_at').notNull(),
  localDay: text('local_day').notNull(),
});

export const placementResult = sqliteTable('placement_result', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  personId: integer('person_id')
    .notNull()
    .references(() => person.id, { onDelete: 'cascade' }),
  topic: text('topic').notNull(),
  level: integer('level').notNull(),
  correct: integer('correct').notNull(),
  total: integer('total').notNull(),
  steps: text('steps', { mode: 'json' })
    .$type<Array<{ id: string; difficulty: number; correct: boolean }>>()
    .notNull()
    .default([]),
  localDay: text('local_day').notNull(),
  createdAt: text('created_at').notNull(),
});
