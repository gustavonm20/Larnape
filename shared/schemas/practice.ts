/**
 * What the screens of Phase 2.5 exchange with the server: the Sala de edição
 * (mistakes to retake), the placement test (nivelamento) and the unplugged
 * session (desplugada).
 */
import { z } from 'zod';
import type { IsoDate } from '../domain/calendar.ts';
import { DECK_TOPICS, type DeckTopic } from './content.ts';
import type { ExerciseView } from './episode.ts';

/** A mistake waiting to be retaken: the latest answer to the exercise was wrong. */
export interface EditRoomItem {
  exercise: ExerciseView;
  /** The episode where it happened, when there was one. */
  activityId: string | null;
  /** How many wrong answers it has had. */
  wrongs: number;
  lastAt: string;
}

export interface EditRoomView {
  pending: EditRoomItem[];
  /** Exercises that were wrong once and are right now: retaken takes. */
  fixed: number;
}

export interface PlacementTopic {
  topic: DeckTopic;
  questions: number;
  last: { level: number; day: IsoDate } | null;
}

export interface PlacementBank {
  topic: DeckTopic;
  bank: ExerciseView[];
}

export const placementTopicSchema = z.enum(DECK_TOPICS);

export const placementInputSchema = z.object({
  steps: z
    .array(z.object({ id: z.string().trim().min(1).max(120), correct: z.boolean() }))
    .min(1)
    .max(12),
});
export type PlacementInput = z.infer<typeof placementInputSchema>;

export interface PlacementOutcome {
  topic: DeckTopic;
  level: number;
  correct: number;
  total: number;
  /** Episodes below the level found, not done yet: the person may skip them. */
  skippable: Array<{ id: string; title: string }>;
}

export interface UnpluggedSet {
  /** The day the set is for: the same day always gives the same set. */
  day: IsoDate;
  exercises: ExerciseView[];
}
