/**
 * The report of one day (docs/adr/0023), read from what is already stored:
 * study sessions, answers, reviews, tickets and notes. Nothing is written here.
 */
import { and, asc, eq } from 'drizzle-orm';
import type { Content } from '../content/load.ts';
import type { Db } from '../db/database.ts';
import {
  activityProgress,
  attempt,
  reviewLog,
  studySession,
  ticket,
  ticketEvent,
  workNote,
  xpEvent,
} from '../db/schema.ts';
import { localDay, type IsoDate } from '../../shared/domain/calendar.ts';
import { localize } from '../../shared/schemas/lesson.ts';
import type { Settings } from '../../shared/schemas/profile.ts';
import type { StudyDayReport, WorkDayReport } from '../../shared/schemas/report.ts';

type Topic = StudyDayReport['lessons'][number]['topic'];

export async function studyReport(
  db: Db,
  content: Content,
  personId: number,
  day: IsoDate,
  { language, dayRolloverHour }: Pick<Settings, 'language' | 'dayRolloverHour'>,
): Promise<StudyDayReport> {
  const sessions = await db
    .select()
    .from(studySession)
    .where(and(eq(studySession.personId, personId), eq(studySession.localDay, day)))
    .orderBy(asc(studySession.endedAt), asc(studySession.id));
  const answers = await db
    .select({ topic: attempt.topic, correct: attempt.correct, activityId: attempt.activityId })
    .from(attempt)
    .where(and(eq(attempt.personId, personId), eq(attempt.localDay, day)))
    .orderBy(asc(attempt.id));
  const reviews = await db
    .select({ id: reviewLog.id })
    .from(reviewLog)
    .where(and(eq(reviewLog.personId, personId), eq(reviewLog.localDay, day)));
  const gains = await db
    .select({ amount: xpEvent.amount })
    .from(xpEvent)
    .where(and(eq(xpEvent.personId, personId), eq(xpEvent.localDay, day)));

  const lessonOf = (id: string) => content.lessons.find((l) => l.id === id);
  const finished = [...new Set(sessions.filter((s) => s.completed).map((s) => s.activityId))];
  // A lesson finished before is not "in progress" for being read or practiced again.
  const known = await db
    .select({ id: activityProgress.activityId, doneAt: activityProgress.doneAt })
    .from(activityProgress)
    .where(eq(activityProgress.personId, personId));
  const doneByThen = new Set(
    known
      .filter((p) => p.doneAt !== null && localDay(new Date(p.doneAt), dayRolloverHour) <= day)
      .map((p) => p.id),
  );
  const touched = [
    ...new Set([
      ...sessions.map((s) => s.activityId),
      ...answers.flatMap((a) => (a.activityId ? [a.activityId] : [])),
    ]),
  ].filter((id) => !finished.includes(id) && !doneByThen.has(id));

  const byTopic = new Map<string, { right: number; total: number }>();
  for (const answer of answers) {
    const counts = byTopic.get(answer.topic) ?? { right: 0, total: 0 };
    counts.total += 1;
    if (answer.correct) counts.right += 1;
    byTopic.set(answer.topic, counts);
  }

  return {
    minutes: sessions.reduce((sum, s) => sum + s.minutes, 0),
    xp: gains.reduce((sum, g) => sum + g.amount, 0),
    lessons: finished.flatMap((id) => {
      const lesson = lessonOf(id);
      if (!lesson) return [];
      return [
        {
          id,
          topic: lesson.topic,
          title: localize(lesson.title, language),
          takeaways: lesson.takeaways.map((line) => localize(line, language)),
        },
      ];
    }),
    started: touched.flatMap((id) => {
      const lesson = lessonOf(id);
      return lesson ? [{ id, topic: lesson.topic, title: localize(lesson.title, language) }] : [];
    }),
    exercises: {
      right: answers.filter((a) => a.correct).length,
      total: answers.length,
      byTopic: [...byTopic]
        .map(([topic, counts]) => ({ topic: topic as Topic, ...counts }))
        .sort((a, b) => b.total - a.total || a.topic.localeCompare(b.topic)),
    },
    cardsReviewed: reviews.length,
  };
}

export async function workReport(
  db: Db,
  personId: number,
  day: IsoDate,
  rolloverHour: Settings['dayRolloverHour'],
): Promise<WorkDayReport> {
  const onDay = (iso: string | null) =>
    iso !== null && localDay(new Date(iso), rolloverHour) === day;
  const tickets = await db
    .select()
    .from(ticket)
    .where(eq(ticket.personId, personId))
    .orderBy(asc(ticket.createdAt), asc(ticket.id));
  const events = await db
    .select({ ticketId: ticketEvent.ticketId, at: ticketEvent.at })
    .from(ticketEvent)
    .where(eq(ticketEvent.personId, personId));
  const notes = await db
    .select()
    .from(workNote)
    .where(eq(workNote.personId, personId))
    .orderBy(asc(workNote.createdAt));

  const created = tickets.filter((t) => onDay(t.createdAt));
  const resolved = tickets.filter((t) => onDay(t.resolvedAt));
  const listed = new Set([...created, ...resolved].map((t) => t.id));
  const active = new Set(events.filter((e) => onDay(e.at)).map((e) => e.ticketId));
  const brief = (t: (typeof tickets)[number]) => ({ id: t.id, title: t.title, room: t.room });

  return {
    created: created.map((t) => ({ ...brief(t), status: t.status })),
    resolved: resolved.map(brief),
    updated: tickets.filter((t) => active.has(t.id) && !listed.has(t.id)).map(brief),
    notes: notes
      .filter((n) => onDay(n.createdAt) && !n.deletedAt)
      .map((n) => ({ id: n.id, title: n.title || firstLine(n.body) })),
    minutes: resolved.reduce((sum, t) => sum + (t.minutes ?? 0), 0),
  };
}

function firstLine(body: string): string {
  const line = body.split('\n').find((l) => l.trim() !== '') ?? '';
  const clean = line.replace(/^\s*(#+|[-*]( \[[ x]\])?)\s+/, '').trim();
  return clean.length > 120 ? `${clean.slice(0, 119)}…` : clean;
}
