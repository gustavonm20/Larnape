/** The local JSON API, mounted at /api. */
import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import type { ZodType } from 'zod';
import type { Content } from './content/load.ts';
import type { Database } from './db/database.ts';
import { listMilestones, updateMilestone } from './repositories/milestones.ts';
import { getProfile, getSettings, saveProfile, saveSettings } from './repositories/profile.ts';
import { BackupError, exportBackup, importBackup } from './services/backup.ts';
import { buildPlan, planStartOf, previewPlan, recalculateMilestones } from './services/roteiro.ts';
import { localDay } from '../shared/domain/calendar.ts';
import {
  backupFileSchema,
  milestonePatchSchema,
  planPreviewInputSchema,
  profileUpdateSchema,
  type ApiError,
  type AppState,
  type PlanPreview,
  type PlanResponse,
} from '../shared/schemas/api.ts';
import { onboardingInputSchema, settingsSchema } from '../shared/schemas/profile.ts';

export interface ApiDeps {
  database: Database;
  content: Content;
  /** Injected so tests can control "now". */
  clock: () => Date;
}

/** Validates the JSON body and answers 400 with readable messages when it is wrong. */
function jsonBody<T extends ZodType>(schema: T) {
  return zValidator('json', schema, (result, c) => {
    if (!result.success) {
      const body: ApiError = {
        error: 'validation',
        message: 'Alguns campos estão inválidos.',
        issues: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      };
      return c.json(body, 400);
    }
  });
}

function fail(c: Context, status: 404 | 409 | 422, error: string, message: string) {
  return c.json<ApiError>({ error, message }, status);
}

export function createApi({ database, content, clock }: ApiDeps) {
  const { db, sqlite } = database;
  const api = new Hono();

  const today = async () => localDay(clock(), (await getSettings(db)).dayRolloverHour);

  api.get('/health', (c) => c.json({ ok: true, app: 'larnape' }));

  api.get('/state', async (c) => {
    const stored = await getProfile(db);
    const state: AppState = {
      onboarded: !!stored?.onboardedAt,
      today: await today(),
      profile: stored?.profile ?? null,
      settings: await getSettings(db),
    };
    return c.json(state);
  });

  api.post('/onboarding', jsonBody(onboardingInputSchema), async (c) => {
    const { profile, settings } = c.req.valid('json');
    const now = clock();
    await saveSettings(db, settings, now);
    await saveProfile(db, profile, now, { markOnboarded: true });
    const planStart = localDay(now, settings.dayRolloverHour);
    await recalculateMilestones(db, content, profile, planStart, now);
    return c.json({ ok: true }, 201);
  });

  // Onboarding preview: computes "Seu roteiro" for a profile that is not saved yet.
  api.post('/plan/preview', jsonBody(planPreviewInputSchema), async (c) => {
    const now = await today();
    const body: PlanPreview = {
      today: now,
      ...previewPlan(content, c.req.valid('json').profile, now),
    };
    return c.json(body);
  });

  api.get('/plan', async (c) => {
    const stored = await getProfile(db);
    if (!stored?.onboardedAt) return fail(c, 409, 'not-onboarded', 'Faça o onboarding primeiro.');
    const now = await today();
    const planStart = planStartOf(stored.onboardedAt, now);
    const body: PlanResponse = {
      today: now,
      planStart,
      plan: buildPlan(content, stored.profile, planStart),
      milestones: await listMilestones(db),
    };
    return c.json(body);
  });

  api.put('/profile', jsonBody(profileUpdateSchema), async (c) => {
    const stored = await getProfile(db);
    if (!stored?.onboardedAt) return fail(c, 409, 'not-onboarded', 'Faça o onboarding primeiro.');
    const { profile, recalculateMilestones: recalc } = c.req.valid('json');
    const now = clock();
    await saveProfile(db, profile, now, { markOnboarded: false });
    if (recalc) {
      await recalculateMilestones(
        db,
        content,
        profile,
        planStartOf(stored.onboardedAt, await today()),
        now,
      );
    }
    return c.json({ ok: true });
  });

  api.put('/settings', jsonBody(settingsSchema), async (c) => {
    await saveSettings(db, c.req.valid('json'), clock());
    return c.json(await getSettings(db));
  });

  api.get('/milestones', async (c) => c.json(await listMilestones(db)));

  api.patch('/milestones/:id', jsonBody(milestonePatchSchema), async (c) => {
    const updated = await updateMilestone(db, c.req.param('id'), c.req.valid('json'), clock());
    if (!updated) return fail(c, 404, 'not-found', 'Marco não encontrado.');
    return c.json(updated);
  });

  api.post('/milestones/recalculate', async (c) => {
    const stored = await getProfile(db);
    if (!stored?.onboardedAt) return fail(c, 409, 'not-onboarded', 'Faça o onboarding primeiro.');
    const planStart = planStartOf(stored.onboardedAt, await today());
    await recalculateMilestones(db, content, stored.profile, planStart, clock());
    return c.json(await listMilestones(db));
  });

  api.get('/backup', (c) => {
    const now = clock();
    c.header('Content-Disposition', `attachment; filename="larnape-backup-${localDay(now)}.json"`);
    return c.json(exportBackup(sqlite, now));
  });

  api.post('/backup', jsonBody(backupFileSchema), (c) => {
    try {
      return c.json(importBackup(sqlite, c.req.valid('json')));
    } catch (error) {
      if (error instanceof BackupError) return fail(c, 422, 'backup', error.message);
      throw error;
    }
  });

  return api;
}
