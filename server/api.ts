/**
 * The local JSON API, mounted at /api.
 *
 * Several people can use the same Larnape (docs/adr/0011). Requests about one
 * person's data say who it is in the X-Larnape-Person header; when there is only
 * one person, the header may be left out.
 */
import { Hono, type Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { getCookie, setCookie } from 'hono/cookie';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import type { ZodType } from 'zod';
import type { Content } from './content/load.ts';
import type { LessonPage, PracticeRound, StudyToday, TopicPage } from '../shared/schemas/lesson.ts';
import type { DayReport } from '../shared/schemas/report.ts';
import {
  placementInputSchema,
  placementTopicSchema,
  type EditRoomView,
  type PlacementBank,
  type PlacementOutcome,
  type PlacementTopic,
  type UnpluggedSet,
} from '../shared/schemas/practice.ts';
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
  daysOfTopicThisWeek,
  finishSession,
  listActivityProgress,
  masteryByTopic,
  progressSummary,
  recordAttempt,
  sessionKindOf,
  skipActivity,
  startSession,
  streakRules,
} from './services/progress.ts';
import {
  ReviewError,
  addDeck,
  answerCard,
  cardsOverview,
  createOwnCard,
  deleteCard,
  exportToAnki,
  patchCard,
  reviewQueue,
  type ReviewContext,
} from './services/review.ts';
import { buildPlan, planStartOf, previewPlan, recalculateMilestones } from './services/roteiro.ts';
import {
  lessonPage,
  practiceRound,
  studyToday,
  topicPage,
  type StudyState,
} from './services/lessons.ts';
import { studyReport, workReport } from './services/report.ts';
import {
  DEVICE_COOKIE,
  Pairing,
  addDevice,
  deviceForToken,
  isFromLarnape,
  isRemoteRequest,
  listDevices,
  revokeDevice,
} from './services/devices.ts';

const devicePairSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  name: z.string().trim().min(1).max(60),
});
import {
  WORK_TABLES,
  WorkError,
  commentTicket,
  createNote,
  createTicket,
  listNotes,
  listTickets,
  patchNote,
  patchTicket,
  restoreNote,
  ticketView,
  trashNote,
} from './services/work.ts';
import {
  noteCreateSchema,
  noteIdSchema,
  notePatchSchema,
  ticketCommentSchema,
  ticketCreateSchema,
  ticketPatchSchema,
  type TicketPatch,
  type TicketSummary,
  type TicketView,
  type WorkNote,
} from '../shared/schemas/work.ts';
import {
  PracticeError,
  editRoom,
  noteMistake,
  ownAnswers,
  placementBank,
  placementTopics,
  savePlacement,
  unpluggedSet,
  type PracticeContext,
} from './services/practice.ts';
import { isAppDate, localDay } from '../shared/domain/calendar.ts';
import { computeDeadline } from '../shared/domain/plan.ts';
import {
  PERSON_HEADER,
  backupFileSchema,
  milestonePatchSchema,
  planPreviewInputSchema,
  profileUpdateSchema,
  type ApiError,
  type AppState,
  type CreatedPerson,
  type DeviceSelf,
  type DeviceView,
  type PairingCodeView,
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
import {
  cardPatchSchema,
  ownCardSchema,
  reviewAnswerSchema,
  type CardsOverview,
  type ReviewQueue,
} from '../shared/schemas/review.ts';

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

  // ---- Paired devices (Phase 2B, docs/adr/0022) ----
  // A request that came through `tailscale serve` (a phone) needs a paired device;
  // a request made on this PC does not. These API paths stay open to an unpaired phone.
  const pairing = new Pairing();
  const OPEN_TO_UNPAIRED = new Set(['/api/health', '/api/devices/me', '/api/devices/pair']);

  api.use('*', async (c, next) => {
    if (!isFromLarnape(c.req.raw)) {
      return c.json<ApiError>(
        { error: 'foreign-site', message: 'Só o próprio Larnape pode usar esta API.' },
        403,
      );
    }
    if (!isRemoteRequest(c.req.raw.headers) || OPEN_TO_UNPAIRED.has(c.req.path)) return next();
    const paired = await deviceForToken(db, getCookie(c, DEVICE_COOKIE), clock());
    if (!paired) {
      return c.json<ApiError>(
        { error: 'not-paired', message: 'Este aparelho ainda não foi pareado com o Larnape.' },
        401,
      );
    }
    return next();
  });

  /** Only on this PC: pairing codes, the device list, backups and removing a person. */
  const localOnly = createMiddleware<Env>(async (c, next) => {
    if (isRemoteRequest(c.req.raw.headers)) {
      return c.json<ApiError>(
        { error: 'local-only', message: 'Isto só pode ser feito no próprio computador.' },
        403,
      );
    }
    await next();
  });

  api.get('/devices/me', async (c) => {
    const remote = isRemoteRequest(c.req.raw.headers);
    const paired = remote ? await deviceForToken(db, getCookie(c, DEVICE_COOKIE), clock()) : null;
    return c.json<DeviceSelf>({
      remote,
      paired: !remote || paired !== null,
      name: paired?.name ?? null,
    });
  });

  api.post('/devices/pairing-code', localOnly, (c) => {
    const { code, expiresAt } = pairing.start(clock());
    return c.json<PairingCodeView>({ code, expiresAt: expiresAt.toISOString() }, 201);
  });

  api.post('/devices/pair', jsonBody(devicePairSchema), async (c) => {
    const { code, name } = c.req.valid('json');
    if (!pairing.use(code, clock())) {
      return c.json<ApiError>(
        {
          error: 'pairing-failed',
          message: 'Código inválido ou vencido. Gere um código novo no computador.',
        },
        401,
      );
    }
    const added = await addDevice(db, name, clock());
    setCookie(c, DEVICE_COOKIE, added.token, {
      httpOnly: true,
      secure: true,
      sameSite: 'Strict',
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
    });
    return c.json({ id: added.id, name: added.name }, 201);
  });

  api.get('/devices', localOnly, async (c) => c.json<DeviceView[]>(await listDevices(db)));

  api.delete('/devices/:id', localOnly, async (c) => {
    const id = Number(c.req.param('id'));
    if (!Number.isInteger(id) || id < 1 || !(await revokeDevice(db, id, clock()))) {
      return fail(c, 404, 'not-found', 'Aparelho não encontrado.');
    }
    return c.json({ ok: true });
  });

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

  // It erases everything of someone, and the backup that would undo it is on the PC.
  api.delete('/people/:id', localOnly, async (c) => {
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
    const input = c.req.valid('json');
    try {
      const id = await recordAttempt(db, person.id, input, await todayFor(person.id), clock());
      // A wrong answer becomes a card in the Ensaios (Sala de edição, Phase 2.5),
      // except in a placement test, which only measures.
      if ((await sessionKindOf(db, person.id, input.sessionId)) !== 'placement') {
        await noteMistake(await practiceContext(person), input, clock());
      }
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

  // ---- Topics, lessons and practice (docs/adr/0023) ----

  async function studyState(person: StoredPerson, today: string): Promise<StudyState> {
    const settings = await getSettings(db, person.id);
    return {
      language: settings.language,
      progress: await listActivityProgress(db, person.id),
      mastery: await masteryByTopic(db, person.id, today),
    };
  }

  // What to study today: every topic, the suggested one first.
  api.get('/study', requirePerson, async (c) => {
    const person = c.get('person');
    const { ctx, settings, today } = await reviewContext(person);
    const { dueByTopic } = await reviewQueue(ctx, clock(), today, settings.dayRolloverHour);
    return c.json<StudyToday>(
      studyToday(
        content,
        await studyState(person, today),
        { profile: person.profile, settings },
        today,
        { dueByTopic, englishThisWeek: await daysOfTopicThisWeek(db, person.id, 'english', today) },
      ),
    );
  });

  api.get('/topics/:topic', requirePerson, async (c) => {
    const person = c.get('person');
    const topic = placementTopicSchema.safeParse(c.req.param('topic'));
    const page = topic.success
      ? topicPage(content, topic.data, await studyState(person, await todayFor(person.id)))
      : null;
    if (!page) return fail(c, 404, 'not-found', 'Tema não encontrado.');
    return c.json<TopicPage>(page);
  });

  api.get('/lessons/:id', requirePerson, async (c) => {
    const person = c.get('person');
    const state = await studyState(person, await todayFor(person.id));
    const page = lessonPage(content, c.req.param('id'), state);
    if (!page) return fail(c, 404, 'not-found', 'Lição não encontrada.');
    return c.json<LessonPage>(page);
  });

  // A round of exercises of a topic, or "mixed": everything already studied.
  api.get('/practice/:topic', requirePerson, async (c) => {
    const person = c.get('person');
    const topic = placementTopicSchema.or(z.literal('mixed')).safeParse(c.req.param('topic'));
    if (!topic.success) return fail(c, 404, 'not-found', 'Tema não encontrado.');
    const state = await studyState(person, await todayFor(person.id));
    const answers = await ownAnswers(await practiceContext(person));
    return c.json<PracticeRound>(practiceRound(content, topic.data, state, answers, person.id));
  });

  // The report of a day (today when left out): what was studied and what was done at work.
  api.get('/report', requirePerson, async (c) => {
    const person = c.get('person');
    const settings = await getSettings(db, person.id);
    const today = await todayFor(person.id);
    const day = c.req.query('day') ?? today;
    if (!isAppDate(day) || day > today) return fail(c, 400, 'validation', 'Dia inválido.');
    return c.json<DayReport>({
      day,
      today,
      study: await studyReport(db, content, person.id, day, settings),
      work: await workReport(db, person.id, day, settings.dayRolloverHour),
    });
  });

  // ---- Sala de edição, nivelamento and desplugada (Phase 2.5) ----

  async function practiceContext(person: StoredPerson): Promise<PracticeContext> {
    const settings = await getSettings(db, person.id);
    return { db, content, personId: person.id, language: settings.language };
  }

  function practiceFail(c: Context, error: unknown) {
    if (error instanceof PracticeError) {
      return fail(c, error.code === 'not-found' ? 404 : 400, error.code, error.message);
    }
    throw error;
  }

  api.get('/edit-room', requirePerson, async (c) =>
    c.json<EditRoomView>(await editRoom(await practiceContext(c.get('person')))),
  );

  api.get('/placement', requirePerson, async (c) =>
    c.json<PlacementTopic[]>(await placementTopics(await practiceContext(c.get('person')))),
  );

  api.get('/placement/:topic', requirePerson, async (c) => {
    const topic = placementTopicSchema.safeParse(c.req.param('topic'));
    if (!topic.success) return fail(c, 404, 'not-found', 'Fundamento não encontrado.');
    try {
      return c.json<PlacementBank>(
        placementBank(await practiceContext(c.get('person')), topic.data),
      );
    } catch (error) {
      return practiceFail(c, error);
    }
  });

  api.post('/placement/:topic', requirePerson, jsonBody(placementInputSchema), async (c) => {
    const topic = placementTopicSchema.safeParse(c.req.param('topic'));
    if (!topic.success) return fail(c, 404, 'not-found', 'Fundamento não encontrado.');
    const person = c.get('person');
    const today = await todayFor(person.id);
    const done = new Set(
      (await listActivityProgress(db, person.id))
        .filter((a) => a.status !== 'in-progress')
        .map((a) => a.activityId),
    );
    try {
      return c.json<PlacementOutcome>(
        await savePlacement(
          await practiceContext(person),
          topic.data,
          c.req.valid('json'),
          done,
          today,
          clock(),
        ),
      );
    } catch (error) {
      return practiceFail(c, error);
    }
  });

  api.get('/unplugged', requirePerson, async (c) => {
    const person = c.get('person');
    return c.json<UnpluggedSet>(
      await unpluggedSet(await practiceContext(person), await todayFor(person.id)),
    );
  });

  // ---- Ensaios: spaced repetition with FSRS (Phase 2.3) ----

  function reviewFail(c: Context, error: unknown) {
    if (error instanceof ReviewError) {
      return fail(c, error.code === 'not-found' ? 404 : 409, error.code, error.message);
    }
    throw error;
  }

  async function reviewContext(person: StoredPerson) {
    const settings = await getSettings(db, person.id);
    const ctx: ReviewContext = { db, content, personId: person.id, language: settings.language };
    return { ctx, settings, today: await todayFor(person.id) };
  }

  const cardId = (c: Context) => {
    const id = Number(c.req.param('id'));
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  api.get('/review', requirePerson, async (c) => {
    const { ctx, settings, today } = await reviewContext(c.get('person'));
    return c.json<ReviewQueue>(await reviewQueue(ctx, clock(), today, settings.dayRolloverHour));
  });

  // Answers a card and returns the queue as it is now.
  api.post('/review/:id', requirePerson, jsonBody(reviewAnswerSchema), async (c) => {
    const person = c.get('person');
    const id = cardId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Card não encontrado.');
    const { ctx, settings, today } = await reviewContext(person);
    const { rating, durationMs } = c.req.valid('json');
    try {
      await inTransaction(database, () =>
        answerCard(db, person.id, id, rating, durationMs, clock(), today),
      );
    } catch (error) {
      return reviewFail(c, error);
    }
    return c.json<ReviewQueue>(await reviewQueue(ctx, clock(), today, settings.dayRolloverHour));
  });

  api.get('/cards', requirePerson, async (c) => {
    const person = c.get('person');
    const { ctx, today } = await reviewContext(person);
    const deadlineReason = computeDeadline(person.profile, today).reason;
    return c.json<CardsOverview>(
      await cardsOverview(ctx, { profile: person.profile, deadlineReason }),
    );
  });

  api.post('/decks/:id/add', requirePerson, async (c) => {
    const deck = content.decks.find((d) => d.id === c.req.param('id'));
    if (!deck) return fail(c, 404, 'not-found', 'Baralho não encontrado.');
    const added = await inTransaction(database, () =>
      addDeck(db, c.get('person').id, deck, clock()),
    );
    return c.json({ added });
  });

  api.post('/cards', requirePerson, jsonBody(ownCardSchema), async (c) => {
    const id = await createOwnCard(db, c.get('person').id, c.req.valid('json'), clock());
    return c.json({ id }, 201);
  });

  api.patch('/cards/:id', requirePerson, jsonBody(cardPatchSchema), async (c) => {
    const id = cardId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Card não encontrado.');
    try {
      await patchCard(db, c.get('person').id, id, c.req.valid('json'), clock());
      return c.json({ ok: true });
    } catch (error) {
      return reviewFail(c, error);
    }
  });

  api.delete('/cards/:id', requirePerson, async (c) => {
    const id = cardId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Card não encontrado.');
    try {
      await deleteCard(db, c.get('person').id, id);
      return c.json({ ok: true });
    } catch (error) {
      return reviewFail(c, error);
    }
  });

  // A text file Anki imports (File › Import). UTF-8, as Anki requires.
  api.get('/cards/anki', requirePerson, async (c) => {
    const { ctx } = await reviewContext(c.get('person'));
    const day = localDay(clock());
    c.header('Content-Type', 'text/plain; charset=utf-8');
    c.header('Content-Disposition', `attachment; filename="larnape-ensaios-${day}.txt"`);
    return c.body(await exportToAnki(ctx));
  });

  // ---- Modo Trabalho: notes and tickets (Phase 2B) ----
  // Everything is person-scoped: another person's note or ticket answers 404.

  function workFail(c: Context, error: unknown) {
    if (error instanceof WorkError) {
      const status = error.code === 'not-found' ? 404 : error.code === 'conflict' ? 409 : 400;
      return fail(c, status, error.code, error.message);
    }
    throw error;
  }

  const noteId = (c: Context) => {
    const parsed = noteIdSchema.safeParse(c.req.param('id'));
    return parsed.success ? parsed.data : null;
  };

  const ticketId = (c: Context) => {
    const id = Number(c.req.param('id'));
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  // Every note: the tree, the inbox, the archive and the trash. Notes past their
  // 30 days in the trash are deleted for good first.
  api.get('/work/notes', requirePerson, async (c) => {
    const personId = c.get('person').id;
    const notes = await inTransaction(database, () => listNotes(db, personId, clock()));
    return c.json<WorkNote[]>(notes);
  });

  // Idempotent by id: the phone's offline queue may send the same note again.
  api.post('/work/notes', requirePerson, jsonBody(noteCreateSchema), async (c) => {
    try {
      const { note, created } = await createNote(
        db,
        c.get('person').id,
        c.req.valid('json'),
        clock(),
      );
      return c.json<WorkNote>(note, created ? 201 : 200);
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.patch('/work/notes/:id', requirePerson, jsonBody(notePatchSchema), async (c) => {
    const id = noteId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Anotação não encontrada.');
    try {
      const note = await inTransaction(database, () =>
        patchNote(db, c.get('person').id, id, c.req.valid('json'), clock()),
      );
      return c.json<WorkNote>(note);
    } catch (error) {
      return workFail(c, error);
    }
  });

  // To the trash, with the whole branch under the note.
  api.delete('/work/notes/:id', requirePerson, async (c) => {
    const id = noteId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Anotação não encontrada.');
    try {
      const ids = await inTransaction(database, () =>
        trashNote(db, c.get('person').id, id, clock()),
      );
      return c.json({ ok: true, ids });
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.post('/work/notes/:id/restore', requirePerson, async (c) => {
    const id = noteId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Anotação não encontrada.');
    try {
      const note = await inTransaction(database, () =>
        restoreNote(db, c.get('person').id, id, clock()),
      );
      return c.json<WorkNote>(note);
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.get('/work/tickets', requirePerson, async (c) =>
    c.json<TicketSummary[]>(await listTickets(db, c.get('person').id)),
  );

  api.post('/work/tickets', requirePerson, jsonBody(ticketCreateSchema), async (c) => {
    const person = c.get('person');
    const { language } = await getSettings(db, person.id);
    try {
      const view = await inTransaction(database, async () => {
        const id = await createTicket(db, person.id, c.req.valid('json'), language, clock());
        return ticketView(db, person.id, id);
      });
      return c.json<TicketView>(view, 201);
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.get('/work/tickets/:id', requirePerson, async (c) => {
    const id = ticketId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Chamado não encontrado.');
    try {
      return c.json<TicketView>(await ticketView(db, c.get('person').id, id));
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.patch('/work/tickets/:id', requirePerson, jsonBody(ticketPatchSchema), async (c) => {
    const id = ticketId(c);
    if (id === null) return fail(c, 404, 'not-found', 'Chamado não encontrado.');
    // The schema fills defaults in for missing fields; only the fields the
    // request really sent may change.
    const sent = (await c.req.json()) as Record<string, unknown>;
    const parsed: Record<string, unknown> = c.req.valid('json');
    const patch = Object.fromEntries(
      Object.entries(parsed).filter(([key]) => Object.hasOwn(sent, key)),
    ) as Partial<TicketPatch>;
    if (Object.keys(patch).length === 0) return fail(c, 400, 'validation', 'Nada para mudar.');
    const personId = c.get('person').id;
    try {
      const view = await inTransaction(database, async () => {
        await patchTicket(db, personId, id, patch, clock());
        return ticketView(db, personId, id);
      });
      return c.json<TicketView>(view);
    } catch (error) {
      return workFail(c, error);
    }
  });

  api.post(
    '/work/tickets/:id/comments',
    requirePerson,
    jsonBody(ticketCommentSchema),
    async (c) => {
      const id = ticketId(c);
      if (id === null) return fail(c, 404, 'not-found', 'Chamado não encontrado.');
      const personId = c.get('person').id;
      try {
        const view = await inTransaction(database, async () => {
          await commentTicket(db, personId, id, c.req.valid('json').text, clock());
          return ticketView(db, personId, id);
        });
        return c.json<TicketView>(view);
      } catch (error) {
        return workFail(c, error);
      }
    },
  );

  // The backup holds everyone in this Larnape, so it can be moved to another PC as a whole.
  // ?work=0 leaves the Modo Trabalho out: a study-only backup.
  api.get('/backup', localOnly, (c) => {
    const now = clock();
    const studyOnly = c.req.query('work') === '0';
    const name = studyOnly ? 'larnape-backup-estudo' : 'larnape-backup';
    c.header('Content-Disposition', `attachment; filename="${name}-${localDay(now)}.json"`);
    return c.json(exportBackup(sqlite, now, studyOnly ? WORK_TABLES : []));
  });

  api.post('/backup', localOnly, jsonBody(backupFileSchema), (c) => {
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
