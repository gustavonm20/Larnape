/** What the Ensaios (spaced repetition, Phase 2.3) exchange with the screens. */
import { z } from 'zod';
import type { IsoDate } from '../domain/calendar.ts';
import {
  REVIEW_RATINGS,
  type CardStateName,
  type Interval,
  type ReviewRating,
} from '../domain/review.ts';
import { DECK_TOPICS, type DeckTopic } from './content.ts';

export const CARD_ORIGINS = ['deck', 'own', 'mistake'] as const;
export type CardOrigin = (typeof CARD_ORIGINS)[number];

export const reviewAnswerSchema = z.object({
  rating: z.enum(REVIEW_RATINGS),
  durationMs: z.number().int().min(0).max(3_600_000),
});
export type ReviewAnswer = z.infer<typeof reviewAnswerSchema>;

const front = z
  .string()
  .trim()
  .min(1, 'Escreva a frente do card.')
  .max(2000, 'Use até 2000 caracteres.');
const back = z
  .string()
  .trim()
  .min(1, 'Escreva o verso do card.')
  .max(4000, 'Use até 4000 caracteres.');

export const ownCardSchema = z.object({ front, back, topic: z.enum(DECK_TOPICS) });
export type OwnCardInput = z.infer<typeof ownCardSchema>;

export const cardPatchSchema = z
  .object({ suspended: z.boolean(), front, back })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Nada para mudar.' });
export type CardPatch = z.infer<typeof cardPatchSchema>;

export interface CardView {
  id: number;
  origin: CardOrigin;
  deckId: string | null;
  topic: DeckTopic;
  front: string;
  back: string;
  tags: string[];
  state: CardStateName;
  due: string;
  reps: number;
  lapses: number;
  suspended: boolean;
  /** Only deck cards follow the content; own cards can be edited. */
  editable: boolean;
}

export interface QueueCard extends CardView {
  /** When each of the four answers would bring the card back. */
  intervals: Record<ReviewRating, Interval>;
}

export interface DeckView {
  id: string;
  name: string;
  description: string;
  topic: DeckTopic;
  sample: boolean;
  cards: number;
  /** How many of its cards this person has. */
  added: number;
}

export interface ReviewQueue {
  today: IsoDate;
  /** Due cards first (learning, then the most overdue reviews), then today's new cards. */
  queue: QueueCard[];
  counts: {
    due: number;
    /** New cards that still fit in today's limit. */
    newToday: number;
    newLimit: number;
    reviewedToday: number;
    total: number;
    suspended: number;
  };
  /** Due cards per topic, for the Director ("12 cards vencidos de SQL"). */
  dueByTopic: Partial<Record<DeckTopic, number>>;
  /** The next card that comes back after this queue, if any. */
  nextDue: string | null;
}

export interface CardsOverview {
  decks: DeckView[];
  cards: CardView[];
}
