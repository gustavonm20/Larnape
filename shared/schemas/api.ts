/** Shapes exchanged between the client and the local API. */
import { z } from 'zod';
import type { IsoDate } from '../domain/calendar.ts';
import type { MilestoneDraft, Plan } from '../domain/plan.ts';
import { datePrecisionSchema, isoDateSchema, type ReportStatus } from './common.ts';
import type { MilestoneKind } from './content.ts';
import { profileSchema, type Profile, type Settings } from './profile.ts';

export interface AppState {
  onboarded: boolean;
  /** Today's study day, with the configured rollover hour. */
  today: IsoDate;
  profile: Profile | null;
  settings: Settings;
}

export interface Milestone {
  id: string;
  /** Rule in content/marcos.yaml that generated it; null if you created it. */
  ruleId: string | null;
  title: string;
  description: string;
  kind: MilestoneKind;
  date: IsoDate;
  precision: z.infer<typeof datePrecisionSchema>;
  source: string;
  reportStatus: ReportStatus;
  linkVerified: boolean;
  isEstimate: boolean;
  caveat: string | null;
  /** You changed the date by hand, so recalculations leave it alone. */
  edited: boolean;
  doneAt: string | null;
  notes: string;
}

export interface PlanResponse {
  today: IsoDate;
  /** Day the plan was generated from (the onboarding day). */
  planStart: IsoDate;
  plan: Plan;
  milestones: Milestone[];
}

/** What the onboarding shows before saving: the plan and milestones, nothing stored. */
export interface PlanPreview {
  today: IsoDate;
  plan: Plan;
  milestones: MilestoneDraft[];
}

export const planPreviewInputSchema = z.object({ profile: profileSchema });
export type PlanPreviewInput = z.infer<typeof planPreviewInputSchema>;

export const milestonePatchSchema = z
  .object({
    date: isoDateSchema.optional(),
    precision: datePrecisionSchema.optional(),
    notes: z.string().trim().max(2000).optional(),
    done: z.boolean().optional(),
  })
  .refine((patch) => Object.values(patch).some((v) => v !== undefined), {
    message: 'Nada para atualizar.',
  });
export type MilestonePatch = z.infer<typeof milestonePatchSchema>;

export const profileUpdateSchema = z.object({
  profile: profileSchema,
  recalculateMilestones: z.boolean(),
});
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;

/** A backup is every table of the database as plain JSON (docs/plano-fase-0.md §2). */
export const backupFileSchema = z.object({
  app: z.literal('larnape'),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  tables: z.record(
    z.string().regex(/^[a-z_]+$/),
    z.array(z.record(z.string(), z.union([z.string(), z.number(), z.null()]))),
  ),
});
export type BackupFile = z.infer<typeof backupFileSchema>;

export interface ApiError {
  error: string;
  message: string;
  issues?: Array<{ path: string; message: string }>;
}
