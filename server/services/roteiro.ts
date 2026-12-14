/** Builds "Seu roteiro" (seasons + milestones) from a person's profile. */
import type { Content } from '../content/load.ts';
import type { Db } from '../db/database.ts';
import { syncGeneratedMilestones } from '../repositories/milestones.ts';
import { localDay, type IsoDate } from '../../shared/domain/calendar.ts';
import {
  generateMilestones,
  planSeasons,
  type MilestoneDraft,
  type Plan,
  type PlanInput,
} from '../../shared/domain/plan.ts';
import type { Profile } from '../../shared/schemas/profile.ts';

/** The plan starts on the onboarding day, so it does not move every time you open the app. */
export function planStartOf(onboardedAt: string | null, fallback: IsoDate): IsoDate {
  return onboardedAt ? localDay(new Date(onboardedAt)) : fallback;
}

export function planInput(profile: Profile, planStart: IsoDate): PlanInput {
  return { today: planStart, profile };
}

export function buildPlan(content: Content, profile: Profile, planStart: IsoDate): Plan {
  return planSeasons(content.seasons, planInput(profile, planStart));
}

/** The plan and milestones a profile would get, without saving anything (onboarding preview). */
export function previewPlan(
  content: Content,
  profile: Profile,
  planStart: IsoDate,
): { plan: Plan; milestones: MilestoneDraft[] } {
  const input = planInput(profile, planStart);
  const plan = planSeasons(content.seasons, input);
  return { plan, milestones: generateMilestones(content.milestoneRules, input, plan) };
}

export async function recalculateMilestones(
  db: Db,
  personId: number,
  content: Content,
  profile: Profile,
  planStart: IsoDate,
  now: Date,
): Promise<void> {
  const { milestones } = previewPlan(content, profile, planStart);
  await syncGeneratedMilestones(db, personId, milestones, now);
}
