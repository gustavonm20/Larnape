/**
 * The learning engine on the server (Phase 2.2): study sessions, answers,
 * progress per activity and XP. Streaks, levels and mastery are never stored as
 * counters: they are replayed from these rows by the rules in shared/domain
 * (docs/adr/0003), so they are always consistent with what happened.
 */
import { and, asc, eq, lt, sql } from 'drizzle-orm';
import type { Db } from '../db/database.ts';
import { activityProgress, attempt, streakDay, studySession, xpEvent } from '../db/schema.ts';
import { addDays, startOfIsoWeek, type IsoDate } from '../../shared/domain/calendar.ts';
import { masteryAt, masteryFromEvidence, type Evidence } from '../../shared/domain/mastery.ts';
import {
  dailyStreak,
  isExamDay,
  meetsMinimumGoal,
  selfLeague,
  weeklyStreak,
  type StreakRules,
  type StudyRecord,
} from '../../shared/domain/streak.ts';
import { levelFor, xpForEpisode, type EpisodeResult } from '../../shared/domain/xp.ts';
import type {
  ActivityState,
  AttemptInput,
  ProgressSummary,
  SessionFinish,
  SessionKind,
  SessionResult,
  SessionStart,
  TopicMastery,
} from '../../shared/schemas/engine.ts';
import type { Profile, Settings } from '../../shared/schemas/profile.ts';

/** An activity counts as mastered when it is finished with at least this average score. */
export const MASTERED_SCORE = 0.8;

export class ProgressError extends Error {
  readonly code: 'not-found' | 'finished';
  constructor(code: 'not-found' | 'finished', message: string) {
    super(message);
    this.code = code;
  }
}

export function streakRules(
  profile: Profile,
  settings: Settings,
  start: IsoDate,
  today: IsoDate,
): StreakRules {
  return {
    start,
    today,
    restWeekdays: settings.restWeekdays,
    examPeriods: settings.examPeriods,
    episodeMinutes: settings.episodeMinutes,
    studyHoursPerWeek: profile.studyHoursPerWeek,
    preferredDays: profile.preferredDays,
  };
}

/**
 * An answer given with the solution from an AI is kept (it is part of the
 * story), but it is not evidence of mastery and gives no first-try XP: the AI is
 * a tutor, not the author.
 */
const countsAsOwn = (row: { aiUse: string }) => row.aiUse !== 'solution';

export async function startSession(
  db: Db,
  personId: number,
  input: SessionStart,
  now: Date,
): Promise<number> {
  const row = await db
    .insert(studySession)
    .values({
      personId,
      activityId: input.activityId,
      kind: input.kind,
      startedAt: now.toISOString(),
    })
    .returning({ id: studySession.id })
    .get();
  if (!row) throw new Error('The study session was not created.');
  return row.id;
}

/** The kind of an open or finished session of this person, or null. */
export async function sessionKindOf(
  db: Db,
  personId: number,
  id: number | null,
): Promise<SessionKind | null> {
  if (id === null) return null;
  return ((await findSession(db, personId, id))?.kind as SessionKind | undefined) ?? null;
}

async function findSession(db: Db, personId: number, id: number) {
  return db
    .select()
    .from(studySession)
    .where(and(eq(studySession.id, id), eq(studySession.personId, personId)))
    .get();
}

export async function recordAttempt(
  db: Db,
  personId: number,
  input: AttemptInput,
  day: IsoDate,
  now: Date,
): Promise<number> {
  const session =
    input.sessionId === null ? null : await findSession(db, personId, input.sessionId);
  if (input.sessionId !== null) {
    if (!session) throw new ProgressError('not-found', 'Sessão de estudo não encontrada.');
    if (session.endedAt) throw new ProgressError('finished', 'Esta sessão de estudo já terminou.');
  }
  const row = await db
    .insert(attempt)
    .values({
      personId,
      sessionId: input.sessionId,
      exerciseId: input.exerciseId,
      activityId: input.activityId,
      topic: input.topic,
      exerciseType: input.exerciseType,
      difficulty: input.difficulty,
      correct: input.correct,
      score: input.score,
      confidence: input.confidence,
      aiUse: input.aiUse,
      hintsUsed: input.hintsUsed,
      timeMs: input.timeMs,
      firstTry: input.firstTry,
      // Answers of an unplugged session (no AI, no hints, no materials) are marked as such.
      unplugged: session?.kind === 'unplugged',
      answer: JSON.stringify(input.answer ?? null),
      localDay: day,
      createdAt: now.toISOString(),
    })
    .returning({ id: attempt.id })
    .get();
  if (!row) throw new Error('The answer was not saved.');
  return row.id;
}

function episodeKind(kind: SessionKind): EpisodeResult['kind'] {
  return kind === 'special' || kind === 'unplugged' ? kind : 'regular';
}

/** Adds a finished session to its study day and says whether the full goal was reached now. */
async function addToStudyDay(
  db: Db,
  personId: number,
  day: IsoDate,
  minutes: number,
  scenes: number,
  settings: Settings,
  now: Date,
): Promise<boolean> {
  const before = await db
    .select()
    .from(streakDay)
    .where(and(eq(streakDay.personId, personId), eq(streakDay.localDay, day)))
    .get();
  const exam = isExamDay(day, settings.examPeriods);
  const total = {
    day,
    minutes: (before?.minutes ?? 0) + minutes,
    scenes: (before?.scenes ?? 0) + scenes,
  };
  const fullGoal = total.minutes >= settings.episodeMinutes * (exam ? 0.5 : 1);
  const values = {
    minutes: total.minutes,
    scenes: total.scenes,
    minGoalMet: meetsMinimumGoal(total, exam),
    fullGoalMet: fullGoal,
    updatedAt: now.toISOString(),
  };
  await db
    .insert(streakDay)
    .values({ personId, localDay: day, ...values })
    .onConflictDoUpdate({ target: [streakDay.personId, streakDay.localDay], set: values });
  return fullGoal && !before?.fullGoalMet;
}

export async function finishSession(
  db: Db,
  personId: number,
  sessionId: number,
  finish: SessionFinish,
  settings: Settings,
  day: IsoDate,
  now: Date,
): Promise<SessionResult> {
  const session = await findSession(db, personId, sessionId);
  if (!session) throw new ProgressError('not-found', 'Sessão de estudo não encontrada.');
  if (session.endedAt) throw new ProgressError('finished', 'Esta sessão de estudo já terminou.');
  const stamp = now.toISOString();

  await db
    .update(studySession)
    .set({
      endedAt: stamp,
      localDay: day,
      minutes: finish.minutes,
      scenesCompleted: finish.scenesCompleted,
      completed: finish.completed,
    })
    .where(eq(studySession.id, sessionId));

  const scenes = await newScenes(db, personId, session, finish.scenesCompleted);
  const reachedDailyGoal = await addToStudyDay(
    db,
    personId,
    day,
    finish.minutes,
    scenes,
    settings,
    now,
  );

  const answers = await db.select().from(attempt).where(eq(attempt.sessionId, sessionId));
  // One first-try bonus per exercise, even if it was answered again.
  const firstTryCorrect = new Set(
    answers.filter((a) => a.firstTry && a.correct && countsAsOwn(a)).map((a) => a.exerciseId),
  ).size;

  // A review sitting (the Ensaios) or a placement test is not a lesson: its
  // minutes count for the day, and it can complete the day's goal, but it has no
  // scenes to reward and no activity to mark as done.
  const reviewing = session.kind === 'review' || session.kind === 'placement';
  const gains = reviewing
    ? xpForEpisode({
        scenesCompleted: 0,
        firstTryCorrect: 0,
        completed: false,
        kind: 'regular',
        reachedDailyGoal,
      })
    : xpForEpisode({
        scenesCompleted: scenes,
        firstTryCorrect,
        completed: finish.completed,
        kind: episodeKind(session.kind as SessionKind),
        reachedDailyGoal,
      });
  if (gains.length > 0) {
    await db.insert(xpEvent).values(
      gains.map((g) => ({
        personId,
        type: g.type,
        amount: g.amount,
        refId: session.activityId,
        localDay: day,
        createdAt: stamp,
      })),
    );
  }

  // A practice round (reinforcement) earns XP, but there is no lesson to mark as done.
  if (reviewing || session.kind === 'reinforcement') {
    const total = await totalXpOf(db, personId);
    return {
      xp: gains,
      totalXp: total,
      level: levelFor(total),
      activityDone: false,
      mastered: false,
    };
  }

  const score = await scoreOf(db, personId, session.activityId, answers);
  const mastered = finish.completed && score !== null && score >= MASTERED_SCORE;
  const progress = await saveActivityProgress(db, personId, session.activityId, {
    completed: finish.completed,
    score,
    mastered,
    now,
  });

  const total = await totalXpOf(db, personId);
  return {
    xp: gains,
    totalXp: total,
    level: levelFor(total),
    activityDone: progress.status === 'done',
    mastered: progress.mastered,
  };
}

/**
 * The scenes this session adds. A lesson can be left and resumed: what an earlier
 * unfinished visit already earned does not count again.
 */
async function newScenes(
  db: Db,
  personId: number,
  session: { id: number; kind: string; activityId: string },
  scenes: number,
): Promise<number> {
  if (session.kind !== 'regular') return scenes;
  const earlier = await db
    .select({ scenes: studySession.scenesCompleted, completed: studySession.completed })
    .from(studySession)
    .where(
      and(
        eq(studySession.personId, personId),
        eq(studySession.activityId, session.activityId),
        lt(studySession.id, session.id),
      ),
    )
    .orderBy(asc(studySession.id));
  const visits = earlier.slice(earlier.findLastIndex((s) => s.completed) + 1);
  return Math.max(0, scenes - Math.max(0, ...visits.map((s) => s.scenes)));
}

/**
 * How well an activity went: the latest first try of each exercise, whatever the
 * visit it was answered in, plus the answers of this session.
 */
async function scoreOf(
  db: Db,
  personId: number,
  activityId: string,
  answers: (typeof attempt.$inferSelect)[],
): Promise<number | null> {
  const ofActivity = await db
    .select()
    .from(attempt)
    .where(
      and(
        eq(attempt.personId, personId),
        eq(attempt.activityId, activityId),
        eq(attempt.firstTry, true),
      ),
    )
    .orderBy(asc(attempt.id));
  const latest = new Map([...answers, ...ofActivity].map((a) => [a.exerciseId, a]));
  const own = [...latest.values()].filter(countsAsOwn);
  return own.length > 0 ? own.reduce((sum, a) => sum + a.score, 0) / own.length : null;
}

/** Keeps the best result of an activity: finishing it again never undoes "done" or "mastered". */
async function saveActivityProgress(
  db: Db,
  personId: number,
  activityId: string,
  result: { completed: boolean; score: number | null; mastered: boolean; now: Date },
) {
  const stamp = result.now.toISOString();
  const before = await db
    .select()
    .from(activityProgress)
    .where(
      and(eq(activityProgress.personId, personId), eq(activityProgress.activityId, activityId)),
    )
    .get();
  const done = result.completed || before?.status === 'done';
  const next = {
    status: done ? 'done' : (before?.status ?? 'in-progress'),
    mastered: result.mastered || (before?.mastered ?? false),
    bestScore:
      result.score === null
        ? (before?.bestScore ?? null)
        : Math.max(result.score, before?.bestScore ?? 0),
    doneAt: before?.doneAt ?? (done ? stamp : null),
    updatedAt: stamp,
  };
  await db
    .insert(activityProgress)
    .values({ personId, activityId, startedAt: before?.startedAt ?? stamp, ...next })
    .onConflictDoUpdate({
      target: [activityProgress.personId, activityProgress.activityId],
      set: next,
    });
  return next;
}

/** Marks an activity as skipped: it counts as done for what comes after it (docs/adr/0013). */
export async function skipActivity(
  db: Db,
  personId: number,
  activityId: string,
  now: Date,
): Promise<void> {
  const stamp = now.toISOString();
  const before = await db
    .select({ status: activityProgress.status })
    .from(activityProgress)
    .where(
      and(eq(activityProgress.personId, personId), eq(activityProgress.activityId, activityId)),
    )
    .get();
  if (before?.status === 'done') return; // finished stays finished
  await db
    .insert(activityProgress)
    .values({
      personId,
      activityId,
      status: 'skipped',
      startedAt: stamp,
      doneAt: stamp,
      updatedAt: stamp,
    })
    .onConflictDoUpdate({
      target: [activityProgress.personId, activityProgress.activityId],
      set: { status: 'skipped', doneAt: stamp, updatedAt: stamp },
    });
}

export async function listActivityProgress(db: Db, personId: number): Promise<ActivityState[]> {
  const rows = await db
    .select()
    .from(activityProgress)
    .where(eq(activityProgress.personId, personId))
    .orderBy(asc(activityProgress.activityId));
  return rows.map((r) => ({
    activityId: r.activityId,
    status: r.status as ActivityState['status'],
    mastered: r.mastered,
    bestScore: r.bestScore,
    doneAt: r.doneAt,
  }));
}

async function totalXpOf(db: Db, personId: number): Promise<number> {
  const row = await db
    .select({ total: sql<number>`coalesce(sum(${xpEvent.amount}), 0)` })
    .from(xpEvent)
    .where(eq(xpEvent.personId, personId))
    .get();
  return Number(row?.total ?? 0);
}

/** How many days of this week (from Monday) have an answer about a topic. */
export async function daysOfTopicThisWeek(
  db: Db,
  personId: number,
  topic: string,
  today: IsoDate,
): Promise<number> {
  const rows = await db
    .selectDistinct({ day: attempt.localDay })
    .from(attempt)
    .where(and(eq(attempt.personId, personId), eq(attempt.topic, topic)));
  const monday = startOfIsoWeek(today);
  return rows.filter((r) => r.day >= monday && r.day <= today).length;
}

export async function masteryByTopic(
  db: Db,
  personId: number,
  today: IsoDate,
): Promise<TopicMastery[]> {
  const rows = await db
    .select()
    .from(attempt)
    .where(eq(attempt.personId, personId))
    .orderBy(asc(attempt.createdAt), asc(attempt.id));
  const byTopic = new Map<string, Evidence[]>();
  for (const row of rows) {
    if (!countsAsOwn(row)) continue;
    const list = byTopic.get(row.topic) ?? [];
    list.push({
      day: row.localDay,
      score: row.score,
      difficulty: row.difficulty,
      firstTry: row.firstTry,
    });
    byTopic.set(row.topic, list);
  }
  return [...byTopic.entries()]
    .map(([topic, evidence]) => {
      const state = masteryFromEvidence(evidence);
      return {
        topic: topic as TopicMastery['topic'],
        level: masteryAt(state, today),
        evidence: state.evidence,
        lastPractice: state.lastPractice,
      };
    })
    .sort((a, b) => a.topic.localeCompare(b.topic));
}

export async function progressSummary(
  db: Db,
  personId: number,
  rules: StreakRules,
): Promise<ProgressSummary> {
  const days = await db
    .select()
    .from(streakDay)
    .where(eq(streakDay.personId, personId))
    .orderBy(asc(streakDay.localDay));
  const records: StudyRecord[] = days.map((d) => ({
    day: d.localDay,
    minutes: d.minutes,
    scenes: d.scenes,
  }));

  const daily = dailyStreak(records, rules);
  const weekly = weeklyStreak(records, rules);
  const total = await totalXpOf(db, personId);
  const from = addDays(rules.today, -13);

  return {
    today: rules.today,
    xp: { total, level: levelFor(total) },
    daily: {
      current: daily.current,
      best: daily.best,
      shields: daily.shields,
      daysToNextShield: daily.daysToNextShield,
      today: daily.today.kind,
      recent: daily.days
        .filter((d) => d.day >= from)
        .map((d) => ({ day: d.day, kind: d.kind, minutes: d.minutes })),
    },
    weekly: { current: weekly.current, best: weekly.best, thisWeek: weekly.thisWeek },
    league: selfLeague(weekly.weeks),
    mastery: await masteryByTopic(db, personId, rules.today),
  };
}
