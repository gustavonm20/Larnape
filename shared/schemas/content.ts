/**
 * Schemas for the files in content/. The build and `npm run check` fail when a
 * file does not match (docs/adr/0004).
 *
 * Content adapts to each person through `when` conditions: a milestone or a
 * season item only shows up for the situations it was written for.
 */
import { z } from 'zod';
import { AREAS, FUNDAMENTAL_IDS } from '../domain/catalog.ts';
import type { Text } from '../i18n/text.ts';
import { datePrecisionSchema, isoDateSchema, reportStatusSchema, slugSchema } from './common.ts';
import { GOALS, MAIN_GOALS, STUDY_STATUSES, WORK_STATUSES } from './profile.ts';

export const MILESTONE_KINDS = [
  'conversion',
  'internship',
  'course',
  'career',
  'credential',
  'event',
  'graduation',
] as const;
export const milestoneKindSchema = z.enum(MILESTONE_KINDS);
export type MilestoneKind = z.infer<typeof milestoneKindSchema>;

export const DEADLINE_REASONS = ['graduation', 'internship-limit', 'target', 'default'] as const;
export type DeadlineReason = (typeof DEADLINE_REASONS)[number];

/**
 * Who a piece of content is for. Every key given must match (AND); a list of
 * conditions matches when any of them does (OR).
 */
export const conditionSchema = z
  .object({
    work: z.array(z.enum(WORK_STATUSES)).min(1).optional(),
    study: z.array(z.enum(STUDY_STATUSES)).min(1).optional(),
    mainGoal: z.array(z.enum(MAIN_GOALS)).min(1).optional(),
    goalsAny: z.array(z.enum(GOALS)).min(1).optional(),
    interestsAny: z.array(z.enum(AREAS)).min(1).optional(),
    deadlineReason: z.array(z.enum(DEADLINE_REASONS)).min(1).optional(),
    /** true: only for people with at least one tech interest; false: only for the others. */
    tech: z.boolean().optional(),
  })
  .strict();
export type Condition = z.infer<typeof conditionSchema>;
export const whenSchema = z.union([conditionSchema, z.array(conditionSchema).min(1)]);
export type When = z.infer<typeof whenSchema>;

/** Dates the plan can compute a milestone from. */
export const MILESTONE_ANCHORS = [
  'internship-start',
  'graduation',
  'internship-limit',
  'deadline',
  'season-1-start',
  'season-2-end',
  'season-3-end',
] as const;
export type MilestoneAnchor = (typeof MILESTONE_ANCHORS)[number];

const fixedRuleSchema = z.object({
  type: z.literal('fixed'),
  date: isoDateSchema,
  precision: datePrecisionSchema,
});

const relativeRuleSchema = z.object({
  type: z.literal('relative'),
  anchor: z.enum(MILESTONE_ANCHORS),
  months: z.number().int().default(0),
  days: z.number().int().default(0),
  precision: datePrecisionSchema,
  /** Repeats every N months after the first date, while it stays before the deadline. */
  repeatEveryMonths: z.number().int().positive().optional(),
});

export const milestoneRuleSchema = z.object({
  id: slugSchema,
  title: z.string().trim().min(3),
  description: z.string().trim().min(3),
  kind: milestoneKindSchema,
  source: z.string().trim().min(3),
  reportStatus: reportStatusSchema,
  isEstimate: z.boolean(),
  caveat: z.string().trim().optional(),
  when: whenSchema.optional(),
  rule: z.discriminatedUnion('type', [fixedRuleSchema, relativeRuleSchema]),
});
export type MilestoneRule = z.infer<typeof milestoneRuleSchema>;

export const SEASON_IDS = ['s0', 's1', 's2', 's3', 's4', 'bridge'] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

export const SEASON_ORIGINS = ['report', 'briefing', 'app-suggestion'] as const;
export type SeasonOrigin = (typeof SEASON_ORIGINS)[number];

/** A line of a season: plain text, or text that only applies to some people. */
export const focusItemSchema = z.union([
  z.string().trim().min(2),
  z.object({ text: z.string().trim().min(2), when: whenSchema }).strict(),
]);
export type FocusItem = z.infer<typeof focusItemSchema>;

/** Replaces the title, finale or origin of a season for some people (the first match wins). */
export const seasonVariantSchema = z
  .object({
    when: whenSchema,
    title: z.string().trim().min(3).optional(),
    finale: z.string().trim().min(3).optional(),
    origin: z.enum(SEASON_ORIGINS).optional(),
  })
  .strict();

export const seasonContentSchema = z.object({
  id: z.enum(SEASON_IDS),
  number: z.number().int().min(0).max(4).nullable(),
  title: z.string().trim().min(3),
  technicalFocus: z.array(focusItemSchema).min(1),
  careerFocus: z.array(focusItemSchema),
  finale: z.string().trim().min(3),
  /** Where the season's content comes from: the report, the briefing, or a suggestion by the app. */
  origin: z.enum(SEASON_ORIGINS),
  variants: z.array(seasonVariantSchema).optional(),
});
/** A season as written in content/temporadas.yaml, before it is adapted to a person. */
export type SeasonContent = z.infer<typeof seasonContentSchema>;

/** A season adapted to one person: plain lines only. */
export interface SeasonMeta {
  id: SeasonId;
  number: number | null;
  title: string;
  technicalFocus: string[];
  careerFocus: string[];
  /** Lines written for this person from their priorities and interests. */
  personalFocus: Text[];
  finale: string;
  origin: SeasonOrigin;
}

export const seasonsFileSchema = z
  .array(seasonContentSchema)
  .refine((list) => SEASON_IDS.every((id) => list.some((s) => s.id === id)), {
    message: `The file must define every season: ${SEASON_IDS.join(', ')}.`,
  });

export const milestonesFileSchema = z
  .array(milestoneRuleSchema)
  .refine((list) => new Set(list.map((m) => m.id)).size === list.length, {
    message: 'Milestone ids must be unique.',
  });

// ---------------------------------------------------------------------------
// Decks for the Ensaios (docs/adr/0016)
// ---------------------------------------------------------------------------

/**
 * A text written in both languages. Cards are learning content, read and
 * reviewed hundreds of times, so they carry their own translation instead of
 * going through the interface dictionary.
 */
export const bilingualSchema = z
  .object({
    pt: z.string().trim().min(1).max(600),
    en: z.string().trim().min(1).max(600),
  })
  .strict();
export type Bilingual = z.infer<typeof bilingualSchema>;

export const DECK_TOPICS = [...FUNDAMENTAL_IDS, 'english'] as const;
export type DeckTopic = (typeof DECK_TOPICS)[number];

export const deckCardSchema = z
  .object({
    id: slugSchema,
    front: bilingualSchema,
    back: bilingualSchema,
    tags: z.array(slugSchema).max(6).default([]),
  })
  .strict();
export type DeckCard = z.infer<typeof deckCardSchema>;

export const deckSchema = z
  .object({
    id: slugSchema,
    name: bilingualSchema,
    description: bilingualSchema,
    topic: z.enum(DECK_TOPICS),
    /** A sample, before the full decks of Phase 3. */
    sample: z.boolean().default(false),
    when: whenSchema.optional(),
    cards: z.array(deckCardSchema).min(1),
  })
  .strict()
  .refine((deck) => new Set(deck.cards.map((c) => c.id)).size === deck.cards.length, {
    message: 'Card ids must be unique inside a deck.',
  });
export type Deck = z.infer<typeof deckSchema>;

export const decksFileSchema = z
  .array(deckSchema)
  .refine((list) => new Set(list.map((d) => d.id)).size === list.length, {
    message: 'Deck ids must be unique.',
  });
