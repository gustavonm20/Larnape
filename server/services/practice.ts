/**
 * Phase 2.5 on the server (docs/adr/0021):
 * - Sala de edição: a wrong answer becomes a card in the Ensaios (origin
 *   "mistake") and a take to redo, until the latest answer is right.
 * - Nivelamento: the question bank of a fundamental and the result, with the
 *   episodes that may be skipped.
 * - Desplugada: the set of the day, without AI, hints or materials.
 */
import { and, asc, desc, eq } from 'drizzle-orm';
import type { Content } from '../content/load.ts';
import type { Db } from '../db/database.ts';
import { attempt, card, placementResult, studySession } from '../db/schema.ts';
import { createOwnCard } from './review.ts';
import type { IsoDate } from '../../shared/domain/calendar.ts';
import { mistakeCard, seededShuffle } from '../../shared/domain/exercise.ts';
import { matchesWhen, type PersonContext } from '../../shared/domain/personalize.ts';
import { canPlace, placementLevel, skippableEpisodes } from '../../shared/domain/placement.ts';
import type { DeckTopic, Exercise } from '../../shared/schemas/content.ts';
import type { AttemptInput } from '../../shared/schemas/engine.ts';
import { localize } from '../../shared/schemas/episode.ts';
import type {
  EditRoomItem,
  EditRoomView,
  PlacementBank,
  PlacementInput,
  PlacementOutcome,
  PlacementTopic,
  UnpluggedSet,
} from '../../shared/schemas/practice.ts';
import type { Language } from '../../shared/schemas/profile.ts';

export class PracticeError extends Error {
  readonly code: 'not-found' | 'validation';
  constructor(code: 'not-found' | 'validation', message: string) {
    super(message);
    this.code = code;
  }
}

export interface PracticeContext {
  db: Db;
  content: Content;
  personId: number;
  language: Language;
}

const findExercise = (content: Content, id: string): Exercise | undefined =>
  content.exercises.find((e) => e.id === id);

/**
 * After a wrong answer, the exercise becomes a card in the Ensaios, once: the
 * same mistake again does not make a second card.
 */
export async function noteMistake(ctx: PracticeContext, input: AttemptInput, now: Date) {
  if (input.correct) return;
  const exercise = findExercise(ctx.content, input.exerciseId);
  if (!exercise) return;
  const existing = await ctx.db
    .select({ id: card.id })
    .from(card)
    .where(
      and(
        eq(card.personId, ctx.personId),
        eq(card.origin, 'mistake'),
        eq(card.sourceId, exercise.id),
      ),
    )
    .get();
  if (existing) return;
  const text = mistakeCard(localize(exercise, ctx.language), ctx.language);
  await createOwnCard(
    ctx.db,
    ctx.personId,
    { topic: exercise.topic, ...text },
    now,
    'mistake',
    exercise.id,
  );
}

/** The answers that count for the Sala de edição: not the ones of a placement test. */
async function ownAnswers(ctx: PracticeContext) {
  const rows = await ctx.db
    .select({
      exerciseId: attempt.exerciseId,
      activityId: attempt.activityId,
      correct: attempt.correct,
      createdAt: attempt.createdAt,
      kind: studySession.kind,
    })
    .from(attempt)
    .leftJoin(studySession, eq(attempt.sessionId, studySession.id))
    .where(eq(attempt.personId, ctx.personId))
    .orderBy(asc(attempt.createdAt), asc(attempt.id));
  return rows.filter((row) => row.kind !== 'placement');
}

export async function editRoom(ctx: PracticeContext): Promise<EditRoomView> {
  const byExercise = new Map<string, Awaited<ReturnType<typeof ownAnswers>>>();
  for (const row of await ownAnswers(ctx)) {
    byExercise.set(row.exerciseId, [...(byExercise.get(row.exerciseId) ?? []), row]);
  }
  const pending: EditRoomItem[] = [];
  let fixed = 0;
  for (const [id, rows] of byExercise) {
    const wrongs = rows.filter((r) => !r.correct).length;
    const last = rows.at(-1);
    if (!last || wrongs === 0) continue;
    if (last.correct) {
      fixed += 1;
      continue;
    }
    const exercise = findExercise(ctx.content, id);
    // An exercise that left the content cannot be retaken; its card stays in the Ensaios.
    if (!exercise) continue;
    pending.push({
      exercise: localize(exercise, ctx.language),
      activityId: last.activityId,
      wrongs,
      lastAt: last.createdAt,
    });
  }
  pending.sort((a, b) => b.lastAt.localeCompare(a.lastAt));
  return { pending, fixed };
}

// ---- Nivelamento ----------------------------------------------------------

/** Placement questions are graded on the spot: an open answer (self-assessed) does not fit. */
const placementBankOf = (content: Content, topic: DeckTopic) =>
  content.exercises.filter((e) => e.topic === topic && e.type !== 'open-answer');

export async function placementTopics(ctx: PracticeContext): Promise<PlacementTopic[]> {
  const topics = [...new Set(ctx.content.exercises.map((e) => e.topic))].sort();
  const results = await ctx.db
    .select()
    .from(placementResult)
    .where(eq(placementResult.personId, ctx.personId))
    .orderBy(desc(placementResult.createdAt), desc(placementResult.id));
  return topics
    .map((topic) => ({ topic, bank: placementBankOf(ctx.content, topic) }))
    .filter(({ bank }) => canPlace(bank))
    .map(({ topic, bank }) => {
      const last = results.find((r) => r.topic === topic);
      return {
        topic,
        questions: bank.length,
        last: last ? { level: last.level, day: last.localDay } : null,
      };
    });
}

export function placementBank(ctx: PracticeContext, topic: DeckTopic): PlacementBank {
  const bank = placementBankOf(ctx.content, topic);
  if (!canPlace(bank)) {
    throw new PracticeError('not-found', 'Ainda não há nivelamento para este fundamento.');
  }
  return { topic, bank: bank.map((e) => localize(e, ctx.language)) };
}

export async function savePlacement(
  ctx: PracticeContext,
  topic: DeckTopic,
  input: PlacementInput,
  person: PersonContext,
  done: ReadonlySet<string>,
  day: IsoDate,
  now: Date,
): Promise<PlacementOutcome> {
  const bank = placementBankOf(ctx.content, topic);
  // The difficulty comes from the content, never from the request.
  const steps = input.steps.map((step) => {
    const exercise = bank.find((e) => e.id === step.id);
    if (!exercise) {
      throw new PracticeError('validation', 'Uma questão do nivelamento não existe.');
    }
    return { id: exercise.id, difficulty: exercise.difficulty, correct: step.correct };
  });
  if (new Set(steps.map((s) => s.id)).size !== steps.length) {
    throw new PracticeError('validation', 'Uma questão do nivelamento veio repetida.');
  }
  const level = placementLevel(steps);
  const correct = steps.filter((s) => s.correct).length;
  await ctx.db.insert(placementResult).values({
    personId: ctx.personId,
    topic,
    level,
    correct,
    total: steps.length,
    steps,
    localDay: day,
    createdAt: now.toISOString(),
  });
  const episodes = ctx.content.episodes.filter(
    (e) => matchesWhen(e.when, person) && !done.has(e.id),
  );
  return {
    topic,
    level,
    correct,
    total: steps.length,
    skippable: skippableEpisodes(episodes, topic, level).map((e) => ({
      id: e.id,
      title: localize(e.title, ctx.language),
    })),
  };
}

// ---- Desplugada -----------------------------------------------------------

export const UNPLUGGED_SIZE = 6;

/**
 * The unplugged set of the day: practice exercises from the episodes written for
 * the person, the ones already answered first (the real test of what stuck),
 * mixed across topics. Graded on the spot, so no open answers. The same day
 * gives the same set.
 */
export async function unpluggedSet(
  ctx: PracticeContext,
  person: PersonContext,
  day: IsoDate,
): Promise<UnpluggedSet> {
  const ids = ctx.content.episodes
    .filter((e) => matchesWhen(e.when, person))
    .flatMap((e) => [...e.rehearsal, ...e.practice]);
  const pool = [...new Set(ids)]
    .map((id) => findExercise(ctx.content, id))
    .filter((e): e is Exercise => e !== undefined && e.type !== 'open-answer');
  const answered = new Set((await ownAnswers(ctx)).map((r) => r.exerciseId));
  const seed = `${ctx.personId}-${day}`;
  const seen = seededShuffle(
    pool.filter((e) => answered.has(e.id)),
    seed,
  );
  const fresh = seededShuffle(
    pool.filter((e) => !answered.has(e.id)),
    seed,
  );
  // Alternate topics where possible, so two questions in a row are rarely on the same thing.
  const picked = [...seen, ...fresh].slice(0, UNPLUGGED_SIZE);
  const mixed: Exercise[] = [];
  const left = [...picked];
  while (left.length > 0) {
    const previous = mixed.at(-1)?.topic;
    const index = left.findIndex((e) => e.topic !== previous);
    mixed.push(...left.splice(index === -1 ? 0 : index, 1));
  }
  return { day, exercises: mixed.map((e) => localize(e, ctx.language)) };
}
