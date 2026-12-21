/**
 * The Ensaios on the server (Phase 2.3): each person's cards, the queue of the
 * day, the answers and the file for Anki. Scheduling is FSRS, through the pure
 * functions of shared/domain/review.ts.
 *
 * Deck cards keep only where they came from; their text is read from the
 * content in the person's language (docs/adr/0016).
 */
import { and, asc, count, eq } from 'drizzle-orm';
import type { Content } from '../content/load.ts';
import type { Db } from '../db/database.ts';
import { card, reviewLog } from '../db/schema.ts';
import { matchesWhen, type PersonContext } from '../../shared/domain/personalize.ts';
import {
  NEW_CARDS_PER_DAY,
  ankiExport,
  isDue,
  newCardsLeft,
  newSchedule,
  previewIntervals,
  reviewCard,
  type ReviewRating,
  type Schedule,
} from '../../shared/domain/review.ts';
import type { IsoDate } from '../../shared/domain/calendar.ts';
import { mistakeCard } from '../../shared/domain/exercise.ts';
import { localize } from '../../shared/schemas/episode.ts';
import type { Bilingual, Deck, DeckTopic } from '../../shared/schemas/content.ts';
import type { Language } from '../../shared/schemas/profile.ts';
import type {
  CardOrigin,
  CardPatch,
  CardView,
  CardsOverview,
  DeckView,
  OwnCardInput,
  QueueCard,
  ReviewQueue,
} from '../../shared/schemas/review.ts';

/** Learning cards due within this window are shown when nothing else is left (as in Anki). */
const LEARN_AHEAD_MS = 20 * 60_000;

export class ReviewError extends Error {
  readonly code: 'not-found' | 'not-editable';
  constructor(code: 'not-found' | 'not-editable', message: string) {
    super(message);
    this.code = code;
  }
}

type CardRow = typeof card.$inferSelect;

export interface ReviewContext {
  db: Db;
  content: Content;
  personId: number;
  language: Language;
}

const pick = (text: Bilingual, language: Language) => (language === 'en' ? text.en : text.pt);

function scheduleOf(row: CardRow): Schedule {
  return {
    due: row.due,
    stability: row.stability,
    difficulty: row.difficulty,
    scheduledDays: row.scheduledDays,
    learningSteps: row.learningSteps,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as Schedule['state'],
    lastReview: row.lastReview,
  };
}

function scheduleColumns(s: Schedule) {
  return {
    due: s.due,
    stability: s.stability,
    difficulty: s.difficulty,
    scheduledDays: s.scheduledDays,
    learningSteps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state,
    lastReview: s.lastReview,
  };
}

/** The card as the screen shows it, or null when its deck card left the content. */
function viewOf(row: CardRow, content: Content, language: Language): CardView | null {
  let front = row.front;
  let back = row.back;
  let tags = row.tags;
  if (row.origin === 'deck') {
    const source = content.decks
      .find((d) => d.id === row.deckId)
      ?.cards.find((c) => c.id === row.sourceId);
    if (!source) return null;
    front = pick(source.front, language);
    back = pick(source.back, language);
    tags = source.tags;
  } else if (row.origin === 'mistake') {
    // A mistake shows the exercise as it is now, in the person's language; if the
    // exercise left the content, the text saved with the card stays.
    const exercise = content.exercises.find((e) => e.id === row.sourceId);
    if (exercise) ({ front, back } = mistakeCard(localize(exercise, language), language));
  }
  return {
    id: row.id,
    origin: row.origin as CardOrigin,
    deckId: row.deckId,
    topic: row.topic as DeckTopic,
    front,
    back,
    tags,
    state: row.state as CardView['state'],
    due: row.due,
    reps: row.reps,
    lapses: row.lapses,
    suspended: row.suspended,
    editable: row.origin !== 'deck',
  };
}

async function cardsOf(db: Db, personId: number): Promise<CardRow[]> {
  return db
    .select()
    .from(card)
    .where(eq(card.personId, personId))
    .orderBy(asc(card.due), asc(card.id));
}

async function findCard(db: Db, personId: number, id: number): Promise<CardRow> {
  const row = await db
    .select()
    .from(card)
    .where(and(eq(card.id, id), eq(card.personId, personId)))
    .get();
  if (!row) throw new ReviewError('not-found', 'Card não encontrado.');
  return row;
}

/** How many cards were seen for the first time on this study day. */
async function introducedOn(db: Db, personId: number, day: IsoDate): Promise<number> {
  const row = await db
    .select({ n: count() })
    .from(reviewLog)
    .where(
      and(
        eq(reviewLog.personId, personId),
        eq(reviewLog.localDay, day),
        eq(reviewLog.state, 'new'),
      ),
    )
    .get();
  return row?.n ?? 0;
}

async function reviewedOn(db: Db, personId: number, day: IsoDate): Promise<number> {
  const row = await db
    .select({ n: count() })
    .from(reviewLog)
    .where(and(eq(reviewLog.personId, personId), eq(reviewLog.localDay, day)))
    .get();
  return row?.n ?? 0;
}

export async function reviewQueue(
  ctx: ReviewContext,
  now: Date,
  today: IsoDate,
  rolloverHour: 0 | 3,
): Promise<ReviewQueue> {
  const rows = await cardsOf(ctx.db, ctx.personId);
  const active = rows
    .filter((r) => !r.suspended)
    .map((row) => ({
      row,
      view: viewOf(row, ctx.content, ctx.language),
      schedule: scheduleOf(row),
    }))
    .filter((c): c is typeof c & { view: CardView } => c.view !== null);

  const learningFirst = (s: Schedule) => (s.state === 'review' ? 1 : 0);
  const due = active
    .filter((c) => isDue(c.schedule, now, today, rolloverHour))
    .sort(
      (a, b) =>
        learningFirst(a.schedule) - learningFirst(b.schedule) ||
        a.schedule.due.localeCompare(b.schedule.due),
    );
  const newLimit = NEW_CARDS_PER_DAY;
  const left = newCardsLeft(await introducedOn(ctx.db, ctx.personId, today), newLimit);
  // New cards in the order they were added (deck order).
  const fresh = active
    .filter((c) => c.schedule.state === 'new')
    .sort((a, b) => a.row.id - b.row.id)
    .slice(0, left);

  let picked = [...due, ...fresh];
  if (picked.length === 0) {
    const soon = now.getTime() + LEARN_AHEAD_MS;
    picked = active
      .filter((c) => c.schedule.state !== 'new' && c.schedule.state !== 'review')
      .filter((c) => new Date(c.schedule.due).getTime() <= soon)
      .sort((a, b) => a.schedule.due.localeCompare(b.schedule.due));
  }

  const queue: QueueCard[] = picked.map((c) => ({
    ...c.view,
    intervals: previewIntervals(c.schedule, now),
  }));
  const dueByTopic: ReviewQueue['dueByTopic'] = {};
  for (const c of due) dueByTopic[c.view.topic] = (dueByTopic[c.view.topic] ?? 0) + 1;
  const inQueue = new Set(picked.map((c) => c.row.id));
  const nextDue =
    active
      .filter((c) => c.schedule.state !== 'new' && !inQueue.has(c.row.id))
      .map((c) => c.schedule.due)
      .sort()[0] ?? null;

  return {
    today,
    queue,
    counts: {
      due: due.length,
      newToday: fresh.length,
      newLimit,
      reviewedToday: await reviewedOn(ctx.db, ctx.personId, today),
      total: rows.length,
      suspended: rows.filter((r) => r.suspended).length,
    },
    dueByTopic,
    nextDue,
  };
}

export async function answerCard(
  db: Db,
  personId: number,
  cardId: number,
  rating: ReviewRating,
  durationMs: number,
  now: Date,
  day: IsoDate,
): Promise<void> {
  const row = await findCard(db, personId, cardId);
  const { schedule, before } = reviewCard(scheduleOf(row), rating, now);
  const stamp = now.toISOString();
  await db
    .update(card)
    .set({ ...scheduleColumns(schedule), updatedAt: stamp })
    .where(eq(card.id, row.id));
  await db.insert(reviewLog).values({
    personId,
    cardId: row.id,
    rating,
    state: before.state,
    due: before.due,
    stability: before.stability,
    difficulty: before.difficulty,
    scheduledDays: before.scheduledDays,
    learningSteps: before.learningSteps,
    durationMs,
    reviewedAt: stamp,
    localDay: day,
  });
}

// ---------------------------------------------------------------------------
// Decks and own cards
// ---------------------------------------------------------------------------

/** The decks this person can add (by their `when`), with how many cards they already have. */
export async function cardsOverview(
  ctx: ReviewContext,
  person: PersonContext,
): Promise<CardsOverview> {
  const rows = await cardsOf(ctx.db, ctx.personId);
  const decks: DeckView[] = ctx.content.decks
    .filter((deck) => matchesWhen(deck.when, person))
    .map((deck) => ({
      id: deck.id,
      name: pick(deck.name, ctx.language),
      description: pick(deck.description, ctx.language),
      topic: deck.topic,
      sample: deck.sample,
      cards: deck.cards.length,
      added: rows.filter((r) => r.origin === 'deck' && r.deckId === deck.id).length,
    }));
  const cards = rows
    .map((row) => viewOf(row, ctx.content, ctx.language))
    .filter((v): v is CardView => v !== null)
    .sort((a, b) => a.id - b.id);
  return { decks, cards };
}

/**
 * Adds the cards of a deck that this person does not have yet. Adding again
 * brings only the cards written since; nothing already reviewed is touched.
 */
export async function addDeck(db: Db, personId: number, deck: Deck, now: Date): Promise<number> {
  const stamp = now.toISOString();
  const schedule = scheduleColumns(newSchedule(now));
  let added = 0;
  for (const source of deck.cards) {
    const result = await db
      .insert(card)
      .values({
        personId,
        origin: 'deck',
        deckId: deck.id,
        sourceId: source.id,
        topic: deck.topic,
        ...schedule,
        createdAt: stamp,
        updatedAt: stamp,
      })
      .onConflictDoNothing()
      .returning({ id: card.id });
    added += result.length;
  }
  return added;
}

export async function createOwnCard(
  db: Db,
  personId: number,
  input: OwnCardInput,
  now: Date,
  origin: Exclude<CardOrigin, 'deck'> = 'own',
  sourceId: string | null = null,
): Promise<number> {
  const stamp = now.toISOString();
  const row = await db
    .insert(card)
    .values({
      personId,
      origin,
      sourceId,
      topic: input.topic,
      front: input.front,
      back: input.back,
      tags: [],
      ...scheduleColumns(newSchedule(now)),
      createdAt: stamp,
      updatedAt: stamp,
    })
    .returning({ id: card.id })
    .get();
  if (!row) throw new Error('The card was not created.');
  return row.id;
}

export async function patchCard(
  db: Db,
  personId: number,
  id: number,
  patch: CardPatch,
  now: Date,
): Promise<void> {
  const row = await findCard(db, personId, id);
  if ((patch.front !== undefined || patch.back !== undefined) && row.origin === 'deck') {
    throw new ReviewError(
      'not-editable',
      'Os cards de um baralho seguem o conteúdo e não são editados aqui.',
    );
  }
  await db
    .update(card)
    .set({ ...patch, updatedAt: now.toISOString() })
    .where(eq(card.id, row.id));
}

export async function deleteCard(db: Db, personId: number, id: number): Promise<void> {
  const row = await findCard(db, personId, id);
  await db.delete(card).where(eq(card.id, row.id));
}

/** Every card that is not suspended, in the format Anki imports. */
export async function exportToAnki(ctx: ReviewContext): Promise<string> {
  const rows = await cardsForExport(ctx);
  const columns: [string, string, string] =
    ctx.language === 'en' ? ['Front', 'Back', 'Tags'] : ['Frente', 'Verso', 'Tags'];
  return ankiExport(rows, columns);
}

async function cardsForExport(ctx: ReviewContext) {
  const rows = await ctx.db
    .select()
    .from(card)
    .where(and(eq(card.personId, ctx.personId), eq(card.suspended, false)))
    .orderBy(asc(card.id));
  return rows
    .map((row) => viewOf(row, ctx.content, ctx.language))
    .filter((v): v is CardView => v !== null)
    .map((v) => ({
      front: v.front,
      back: v.back,
      tags: [v.topic, ...v.tags.filter((t) => t !== v.topic)],
    }));
}
