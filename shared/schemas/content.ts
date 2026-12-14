/**
 * Schemas for the files in content/. The build and `npm run check` fail when a
 * file does not match (docs/adr/0004).
 */
import { z } from 'zod';
import { datePrecisionSchema, isoDateSchema, reportStatusSchema, slugSchema } from './common.ts';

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

/** Dates the plan can compute a milestone from. */
export const MILESTONE_ANCHORS = [
  'internship-start',
  'graduation',
  'internship-limit',
  'deadline',
  'season-3-end',
] as const;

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
  rule: z.discriminatedUnion('type', [fixedRuleSchema, relativeRuleSchema]),
});
export type MilestoneRule = z.infer<typeof milestoneRuleSchema>;

export const SEASON_IDS = ['s0', 's1', 's2', 's3', 's4', 'bridge'] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

export const seasonMetaSchema = z.object({
  id: z.enum(SEASON_IDS),
  number: z.number().int().min(0).max(4).nullable(),
  title: z.string().trim().min(3),
  technicalFocus: z.array(z.string().trim().min(2)).min(1),
  careerFocus: z.array(z.string().trim().min(2)),
  finale: z.string().trim().min(3),
  /** Where the season's content comes from: the report, the briefing, or a suggestion by the app. */
  origin: z.enum(['report', 'briefing', 'app-suggestion']),
});
export type SeasonMeta = z.infer<typeof seasonMetaSchema>;

export const seasonsFileSchema = z
  .array(seasonMetaSchema)
  .refine((list) => SEASON_IDS.every((id) => list.some((s) => s.id === id)), {
    message: `The file must define every season: ${SEASON_IDS.join(', ')}.`,
  });

export const milestonesFileSchema = z
  .array(milestoneRuleSchema)
  .refine((list) => new Set(list.map((m) => m.id)).size === list.length, {
    message: 'Milestone ids must be unique.',
  });
