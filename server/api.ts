/**
 * The local JSON API, mounted at /api.
 *
 * Several people can use the same Larnape (docs/adr/0011). Requests about one
 * person's data say who it is in the X-Larnape-Person header; when there is only
 * one person, the header may be left out.
 */
import { Hono, type Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { zValidator } from '@hono/zod-validator';
import type { ZodType } from 'zod';
import type { Content } from './content/load.ts';
import type { Database } from './db/database.ts';
import { listMilestones, updateMilestone } from './repositories/milestones.ts';
import {
  createPerson,
  deletePerson,
  getPerson,
  getSettings,
  inTransaction,
  listPeople,
  saveSettings,
  updateProfile,
  type StoredPerson,
} from './repositories/people.ts';
import { BackupError, exportBackup, importBackup } from './services/backup.ts';
import {
  ProgressError,
  finishSession,
  listActivityProgress,
  progressSummary,
  recordAttempt,
  skipActivity,
  startSession,
  streakRules,
} from './services/progress.ts';
import { buildPlan, planStartOf, previewPlan, recalculateMilestones } from './services/roteiro.ts';
import { localDay } from '../shared/domain/calendar.ts';
import {
  PERSON_HEADER,
  backupFileSchema,
  milestonePatchSchema,
  planPreviewInputSchema,
  profileUpdateSchema,
  type ApiError,
  type AppState,
  type CreatedPerson,
  type PlanPreview,
  type PlanResponse,
} from '../shared/schemas/api.ts';
import { onboardingInputSchema, settingsSchema } from '../shared/schemas/profile.ts';
import {
  attemptInputSchema,
  sessionFinishSchema,
  sessionStartSchema,
  type ProgressSummary,
  type SessionResult,
} from '../shared/schemas/engine.ts';

export interface ApiDeps {
  database: Database;
  content: Content;
  /** Injected so tests can control "now". */
  clock: () => Date;
}

type Env = { Variables: { person: StoredPerson } };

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

function fail(c: Context, status: 400 | 404 | 409 | 422, error: string, message: string) {
  return c.json<ApiError>({ error, message }, status);
}

export function createApi({ database, content, clock }: ApiDeps) {
  const { db, sqlite } = database;
  const api = new Hono<Env>();

  /** The person named in the header, or the only person there is. */
  async function personFrom(c: Context): Promise<StoredPerson | null | 'unknown'> {
    const header = c.req.header(PERSON_HEADER);
    if (header) {
      const id = Number(header);
      if (!Number.isInteger(id) || id < 1) return 'unknown';
      return (await getPerson(db, id)) ?? 'unknown';
    }
    const people = await listPeople(db);
    return people.length === 1 ? getPerson(db, people[0]!.id) : null;
  }

  const requirePerson = createMiddleware<Env>(async (c, next) => {
    const found = await personFrom(c);
    if (found === 'unknown') {
      return fail(c, 404, 'person-not-found', 'Essa pessoa não existe mais neste Larnape.');
    }
    if (!found) return fail(c, 400, 'no-person', 'Escolha quem vai estudar.');
    c.set('person', found);
    await next();
  });

  const todayFor = async (personId: number | null) =>
    localDay(clock(), personId ? (await getSettings(db, personId)).dayRolloverHour : 0);

  api.get('/health', (c) => c.json({ ok: true, app: 'larnape' }));

  api.get('/state', async (c) => {
    const found = await personFrom(c);
    const active = found && found !== 'unknown' ? found : null;
    const settings = active ? await getSettings(db, active.id) : null;
    const state: AppState = {
      today: await todayFor(active?.id ?? null),
      people: await listPeople(db),
      person:
        active && settings
          ? {
              id: active.id,
              name: active.name,
              profile: active.profile,
              settings,
              onboardedAt: active.onboardedAt,
            }
          : null,
    };
    return c.json(state);
  });

  // The onboarding of a new person: profile, settings and the first milestones, all or nothing.
  api.post('/people', jsonBody(onboardingInputSchema), async (c) => {
    const { profile, settings } = c.req.valid('json');
    const now = clock();
    const id = await inTransaction(database, async () => {
      const created = await createPerson(db, profile, now);
      await saveSettings(db, created, settings, now);
      const planStart = localDay(now, settings.dayRolloverHour);
      await recalculateMilestones(db, created, content, profile, planStart, now);
      return created;
    });
    return c.json<CreatedPerson>({ id }, 201);
  });

  api.delete('/people/:id', async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || !(await deletePerson(db, id))) {
      return fail(c, 404, 'person-not-found', 'Essa pessoa não existe mais neste Larnape.');
    }
    return c.json({ ok: true });
  });

  // Onboarding preview: computes "Seu roteiro" for a profile that is not saved yet.
  api.post('/plan/preview', jsonBody(planPreviewInputSchema), async (c) => {
    const found = await personFrom(c);
    const now = await todayFor(found && found !== 'unknown' ? found.id : null);
    const body: PlanPreview = {
      today: now,
      ...previewPlan(content, c.req.valid('json').profile, now),
    };
    return c.json(body);
  });

  api.get('/plan', requirePerson, async (c) => {
    const person = c.get('person');
    const now = await todayFor(person.id);
    const planStart = planStartOf(person.onboardedAt, now);
    const body: PlanResponse = {
      today: now,
      planStart,
      plan: buildPlan(content, person.profile, planStart),
      milestones: await listMilestones(db, person.id),
    };
    return c.json(body);
  });

  api.put('/profile', requirePerson, jsonBody(profileUpdateSchema), async (c) => {
    const person = c.get('person');
    const { profile, recalculateMilestones: recalc } = c.req.valid('json');
    const now = clock();
    await inTransaction(database, async () => {
      await updateProfile(db, person.id, profile, now);
      if (recalc) {
        const planStart = planStartOf(person.onboardedAt, await todayFor(person.id));
        await recalculateMilestones(db, person.id, content, profile, planStart, now);
      }
    });
    return c.json({ ok: true });
  });

  api.put('/settings', requirePerson, jsonBody(settingsSchema), async (c) => {
    const person = c.get('person');
    await saveSettings(db, person.id, c.req.valid('json'), clock());
    return c.json(await getSettings(db, person.id));
  });

  api.get('/milestones', requirePerson, async (c) =>
    c.json(await listMilestones(db, c.get('person').id)),
  );

  api.patch('/milestones/:id', requirePerson, jsonBody(milestonePatchSchema), async (c) => {
    const updated = await updateMilestone(
      db,
      c.get('person').id,
      c.req.param('id'),
      c.req.valid('json'),
      clock(),
    );
    if (!updated) return fail(c, 404, 'not-found', 'Marco não encontrado.');
    return c.json(updated);
  });

  api.post('/milestones/recalculate', requirePerson, async (c) => {
    const person = c.get('person');
    const planStart = planStartOf(person.onboardedAt, await todayFor(person.id));
    await recalculateMilestones(db, person.id, content, person.profile, planStart, clock());
    return c.json(await listMilestones(db, person.id));
  });

  // ---- The learning engine (Phase 2.2) ----

  /** Session errors: an unknown session is 404, a finished one is 409. */
  function progressFail(c: Context, error: unknown) {
    if (error instanceof ProgressError) {
      return fail(c, error.code === 'not-found' ? 404 : 409, error.code, error.message);
    }
    throw error;
  }

  api.get('/progress', requirePerson, async (c) => {
    const person = c.get('person');
    const settings = await getSettings(db, person.id);
    const today = await todayFor(person.id);
    const rules = streakRules(
      person.profile,
      settings,
      planStartOf(person.onboardedAt, today),
      today,
    );
    return c.json<ProgressSummary>(await progressSummary(db, person.id, rules));
  });

  api.get('/activities', requirePerson, async (c) =>
    c.json(await listActivityProgress(db, c.get('person').id)),
  );

  api.post('/activities/:id/skip', requirePerson, async (c) => {
    const id = c.req.param('id');
    if (id.length === 0 || id.length > 120)
      return fail(c, 400, 'validation', 'Atividade inválida.');
    await skipActivity(db, c.get('person').id, id, clock());
    return c.json(await listActivityProgress(db, c.get('person').id));
  });

  api.post('/sessions', requirePerson, jsonBody(sessionStartSchema), async (c) => {
    const id = await startSession(db, c.get('person').id, c.req.valid('json'), clock());
    return c.json({ id }, 201);
  });

  api.post('/attempts', requirePerson, jsonBody(attemptInputSchema), async (c) => {
    const person = c.get('person');
    try {
      const id = await recordAttempt(
        db,
        person.id,
        c.req.valid('json'),
        await todayFor(person.id),
        clock(),
      );
      return c.json({ id }, 201);
    } catch (error) {
      return progressFail(c, error);
    }
  });

  api.post('/sessions/:id/finish', requirePerson, jsonBody(sessionFinishSchema), async (c) => {
    const person = c.get('person');
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1) {
      return fail(c, 404, 'not-found', 'Sessão de estudo não encontrada.');
    }
    const settings = await getSettings(db, person.id);
    const today = await todayFor(person.id);
    try {
      const result = await inTransaction(database, () =>
        finishSession(db, person.id, id, c.req.valid('json'), settings, today, clock()),
      );
      return c.json<SessionResult>(result);
    } catch (error) {
      return progressFail(c, error);
    }
  });

  // The backup holds everyone in this Larnape, so it can be moved to another PC as a whole.
  api.get('/backup', (c) => {
    const now = clock();
    c.header('Content-Disposition', `attachment; filename="larnape-backup-${localDay(now)}.json"`);
    return c.json(exportBackup(sqlite, now));
  });

  api.post('/backup', jsonBody(backupFileSchema), (c) => {
    try {
      return c.json(importBackup(sqlite, c.req.valid('json'), clock()));
    } catch (error) {
      if (error instanceof BackupError) {
        return c.json<ApiError>(
          { error: 'backup', message: error.message, params: error.params },
          422,
        );
      }
      throw error;
    }
  });

  return api;
}
