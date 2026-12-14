/**
 * Drizzle description of the tables created by server/db/migrations/*.sql.
 * The SQL files are the source of truth; database.test.ts checks this file
 * still matches them.
 */
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import type { Weekday } from '../../shared/domain/calendar.ts';
import type { Rhythm } from '../../shared/domain/catalog.ts';
import type { ExamPeriod } from '../../shared/schemas/profile.ts';

export const userProfile = sqliteTable('user_profile', {
  id: integer('id').primaryKey(),
  displayName: text('display_name').notNull().default(''),
  course: text('course').notNull(),
  semester: integer('semester').notNull(),
  classGroup: text('class_group').notNull().default(''),
  graduationMonth: text('graduation_month').notNull(),
  internshipStart: text('internship_start').notNull(),
  internshipArea: text('internship_area').notNull(),
  internshipTeam: text('internship_team').notNull().default(''),
  internshipTasks: text('internship_tasks').notNull().default(''),
  workModel: text('work_model').notNull(),
  internshipHoursPerWeek: integer('internship_hours_per_week').notNull(),
  studyHoursPerWeek: real('study_hours_per_week').notNull(),
  preferredDays: text('preferred_days', { mode: 'json' }).$type<Weekday[]>().notNull(),
  preferredTime: text('preferred_time').notNull(),
  englishReading: integer('english_reading').notNull(),
  englishListening: integer('english_listening').notNull(),
  englishSpeaking: integer('english_speaking').notNull(),
  englishWriting: integer('english_writing').notNull(),
  goals: text('goals', { mode: 'json' }).$type<string[]>().notNull(),
  goalsNote: text('goals_note').notNull().default(''),
  onboardedAt: text('onboarded_at'),
  updatedAt: text('updated_at').notNull(),
});

export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  theme: text('theme').notNull(),
  sound: integer('sound', { mode: 'boolean' }).notNull(),
  motion: text('motion').notNull(),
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

export const milestone = sqliteTable('milestone', {
  id: text('id').primaryKey(),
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
});

export const streakDay = sqliteTable('streak_day', {
  localDay: text('local_day').primaryKey(),
  minutes: integer('minutes').notNull().default(0),
  scenes: integer('scenes').notNull().default(0),
  minGoalMet: integer('min_goal_met', { mode: 'boolean' }).notNull().default(false),
  fullGoalMet: integer('full_goal_met', { mode: 'boolean' }).notNull().default(false),
  flag: text('flag'),
  updatedAt: text('updated_at').notNull(),
});
