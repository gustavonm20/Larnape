/**
 * Test helpers for components: a fake local API (in memory, no server) and a
 * way to mount the real routes in a memory router. Only used by *.test.tsx.
 */
import { configure, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Tooltip } from 'radix-ui';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { routes } from '../app/router.tsx';
import { generateMilestones, planSeasons } from '../../../shared/domain/plan.ts';
import { DEFAULT_SETTINGS, type Profile, type Settings } from '../../../shared/schemas/profile.ts';
import type { MilestoneRule, SeasonContent } from '../../../shared/schemas/content.ts';
import { levelFor } from '../../../shared/domain/xp.ts';
import type { ProgressSummary } from '../../../shared/schemas/engine.ts';
import type { ReviewQueue } from '../../../shared/schemas/review.ts';
import type {
  ExerciseView,
  LessonPage,
  PracticeRound,
  StudyToday,
  TopicPage,
} from '../../../shared/schemas/lesson.ts';
import type { DayReport } from '../../../shared/schemas/report.ts';
import type { EditRoomView, PlacementTopic } from '../../../shared/schemas/practice.ts';
import {
  PERSON_HEADER,
  type AppState,
  type DeviceView,
  type Milestone,
} from '../../../shared/schemas/api.ts';
import type {
  NoteCreate,
  NotePatch,
  TicketCreate,
  TicketPatch,
  TicketView,
  WorkNote,
} from '../../../shared/schemas/work.ts';
import { branchIds, ticketPriority } from '../../../shared/domain/work.ts';

// The default (1 s) is short for the heaviest pages when every suite runs at once.
configure({ asyncUtilTimeout: 4000 });

export const TODAY = '2026-12-14';

const SEASONS: SeasonContent[] = (['s0', 's1', 's2', 's3', 's4', 'bridge'] as const).map((id) => ({
  id,
  number: id === 'bridge' ? null : Number(id.slice(1)),
  title: `Teste ${id}`,
  technicalFocus: ['Foco técnico de teste'],
  careerFocus: ['Foco de carreira de teste'],
  finale: 'Entrega de teste',
  origin: 'report',
}));

const RULES: MilestoneRule[] = [
  {
    id: 'cs50-prazo',
    title: 'Prazo final do CS50x 2026',
    description: 'Concluir o curso.',
    kind: 'course',
    source: 'CS50x FAQ, citado no relatório',
    reportStatus: 'verified',
    isEstimate: false,
    when: { tech: true },
    rule: { type: 'fixed', date: '2027-06-30', precision: 'day' },
  },
];

function buildPlan(profile: Profile) {
  const input = { today: TODAY, profile };
  const plan = planSeasons(SEASONS, input);
  return { plan, milestones: generateMilestones(RULES, input, plan) };
}

export interface FakePerson {
  id: number;
  name: string;
  profile: Profile;
  settings: Settings;
  onboardedAt: string;
}

interface FakeState {
  people: FakePerson[];
  /** While true, every request fails as if the server window were closed. */
  down: boolean;
  /** Milliseconds every answer takes. */
  delay?: number;
  /** What GET /api/progress answers; an empty history when left out. */
  progress?: ProgressSummary;
  /** What GET /api/review answers; answering a card removes it from the queue. */
  review?: ReviewQueue;
  /** What GET /api/study answers; no topics when left out. */
  study?: StudyToday;
  /** What GET /api/topics/:topic and /api/lessons/:id answer. */
  topics?: Record<string, TopicPage>;
  lessons?: Record<string, LessonPage>;
  /** What GET /api/practice/:topic answers. */
  practice?: Record<string, PracticeRound>;
  /** What GET /api/report answers, whatever the day; an empty day when left out. */
  report?: DayReport;
  /** Phase 2.5: the Sala de edição, the placement test and the desplugada. */
  editRoom?: EditRoomView;
  placementTopics?: PlacementTopic[];
  placementBanks?: Record<string, ExerciseView[]>;
  placementLevel?: number;
  skippable?: Array<{ id: string; title: string }>;
  unplugged?: ExerciseView[];
  /** Phase 2B: the Modo Trabalho, kept in memory. */
  workNotes?: WorkNote[];
  tickets?: TicketView[];
  /** Set when the fake device is a phone: whether it is paired. */
  phone?: { paired: boolean };
  devices?: DeviceView[];
}

export function emptyStudy(): StudyToday {
  return { today: TODAY, restDay: false, recommended: null, topics: [] };
}

export function emptyReport(): DayReport {
  return {
    day: TODAY,
    today: TODAY,
    study: {
      minutes: 0,
      xp: 0,
      lessons: [],
      started: [],
      exercises: { right: 0, total: 0, byTopic: [] },
      cardsReviewed: 0,
    },
    work: { created: [], resolved: [], updated: [], notes: [], minutes: 0 },
  };
}

/** A note as the fake server stores it, created on TODAY. */
export function fakeNote(parts: Partial<WorkNote> & { id: string }): WorkNote {
  return {
    parentId: null,
    position: 0,
    title: '',
    body: '',
    tags: [],
    inbox: false,
    archivedAt: null,
    deletedAt: null,
    createdAt: `${TODAY}T15:00:00.000Z`,
    updatedAt: `${TODAY}T15:00:00.000Z`,
    ...parts,
  };
}

/** The fake Modo Trabalho routes: enough of server/services/work.ts for the screens. */
function workRoute(
  state: FakeState,
  method: string,
  path: string,
  body: unknown,
  json: (status: number, data: unknown) => Response,
): Response | null {
  const notes = (state.workNotes ??= []);
  const tickets = (state.tickets ??= []);
  const stamp = () => new Date().toISOString();
  const inTree = (n: WorkNote) => !n.inbox && !n.archivedAt && !n.deletedAt;
  const missingNote = () => json(404, { error: 'not-found', message: 'Anotação não encontrada.' });

  if (method === 'GET' && path === '/api/work/notes') return json(200, notes);
  if (method === 'POST' && path === '/api/work/notes') {
    const input = body as NoteCreate;
    const found = notes.find((n) => n.id === input.id);
    if (found) return json(200, found);
    const siblings = notes.filter((n) => n.parentId === input.parentId && inTree(n));
    const note = fakeNote({ ...input, position: siblings.length });
    notes.push(note);
    return json(201, note);
  }
  const noteMatch = /^\/api\/work\/notes\/([\w-]+)(\/restore)?$/.exec(path);
  if (noteMatch) {
    const note = notes.find((n) => n.id === noteMatch[1]);
    if (!note) return missingNote();
    if (method === 'POST' && noteMatch[2]) {
      // The branch that went to the trash with it comes back with it.
      const when = note.deletedAt;
      for (const id of branchIds(notes, note.id)) {
        const n = notes.find((x) => x.id === id)!;
        if (n.deletedAt === when) n.deletedAt = null;
      }
      return json(200, note);
    }
    if (method === 'DELETE') {
      const ids = branchIds(notes, note.id).filter(
        (id) => !notes.find((n) => n.id === id)!.deletedAt,
      );
      const when = stamp();
      for (const id of ids) notes.find((n) => n.id === id)!.deletedAt = when;
      return json(200, { ok: true, ids });
    }
    if (method === 'PATCH') {
      const patch = body as NotePatch;
      if (patch.parentId && branchIds(notes, note.id).includes(patch.parentId)) {
        return json(400, {
          error: 'cycle',
          message: 'Uma anotação não pode ficar dentro dela mesma nem de uma sub-anotação dela.',
        });
      }
      const leavesInbox = patch.inbox === false && note.inbox;
      const parentId = patch.parentId === undefined ? note.parentId : patch.parentId;
      const reorder = patch.position !== undefined || parentId !== note.parentId || leavesInbox;
      if (patch.title !== undefined) note.title = patch.title;
      if (patch.body !== undefined) note.body = patch.body;
      if (patch.tags !== undefined) note.tags = patch.tags;
      if (patch.inbox !== undefined) note.inbox = patch.inbox;
      if (patch.archived !== undefined) note.archivedAt = patch.archived ? stamp() : null;
      note.parentId = parentId;
      if (reorder) {
        const siblings = notes
          .filter((n) => n.id !== note.id && n.parentId === parentId && inTree(n))
          .sort((a, b) => a.position - b.position);
        const index = Math.min(patch.position ?? siblings.length, siblings.length);
        siblings.forEach((n, i) => (n.position = i < index ? i : i + 1));
        note.position = index;
      }
      note.updatedAt = stamp();
      return json(200, note);
    }
  }

  const summary = ({ events: _e, links: _l, ...rest }: TicketView) => rest;
  if (method === 'GET' && path === '/api/work/tickets') {
    return json(200, [...tickets].sort((a, b) => a.priority - b.priority).map(summary));
  }
  if (method === 'POST' && path === '/api/work/tickets') {
    const { source, ...input } = body as TicketCreate;
    const id = tickets.length + 1;
    const at = stamp();
    const view: TicketView = {
      ...input,
      id,
      priority: ticketPriority(input.impact, input.urgency),
      status: 'new',
      createdAt: at,
      updatedAt: at,
      resolvedAt: null,
      events: [{ id: 1, kind: 'created', from: null, to: null, text: '', at }],
      links: source
        ? [
            {
              fromKind: 'note',
              fromId: source.id,
              toKind: 'ticket',
              toId: String(id),
              excerpt: source.excerpt ?? '',
            },
          ]
        : [],
    };
    tickets.push(view);
    return json(201, view);
  }
  const ticketMatch = /^\/api\/work\/tickets\/(\d+)(\/comments)?$/.exec(path);
  if (ticketMatch) {
    const view = tickets.find((x) => x.id === Number(ticketMatch[1]));
    if (!view) return json(404, { error: 'not-found', message: 'Chamado não encontrado.' });
    const at = stamp();
    const event = (
      kind: TicketView['events'][number]['kind'],
      rest: { from?: string | null; to?: string | null; text?: string },
    ) =>
      view.events.push({
        id: view.events.length + 1,
        kind,
        from: rest.from ?? null,
        to: rest.to ?? null,
        text: rest.text ?? '',
        at,
      });
    if (method === 'GET' && !ticketMatch[2]) return json(200, view);
    if (method === 'POST' && ticketMatch[2]) {
      event('comment', { text: (body as { text: string }).text });
      return json(200, view);
    }
    if (method === 'PATCH') {
      const { status, ...fields } = body as TicketPatch;
      const changed = Object.keys(fields);
      Object.assign(view, fields);
      view.priority = ticketPriority(view.impact, view.urgency);
      if (changed.length > 0) event('update', { to: changed.join(',') });
      if (status && status !== view.status) {
        event('status', { from: view.status, to: status });
        view.status = status;
      }
      view.updatedAt = at;
      return json(200, view);
    }
  }
  return null;
}

/** A queue with nothing in it. */
export function emptyReview(): ReviewQueue {
  return {
    today: TODAY,
    queue: [],
    counts: { due: 0, newToday: 0, newLimit: 10, reviewedToday: 0, total: 0, suspended: 0 },
    dueByTopic: {},
    nextDue: null,
  };
}

/** The progress of someone who has not studied yet, on TODAY. */
export function emptyProgress(): ProgressSummary {
  const week = { start: TODAY, minutes: 0, target: 360, met: false, inProgress: true };
  return {
    today: TODAY,
    xp: { total: 0, level: levelFor(0) },
    daily: {
      current: 0,
      best: 0,
      shields: 0,
      daysToNextShield: 7,
      today: 'pending',
      recent: [{ day: TODAY, kind: 'pending', minutes: 0 }],
    },
    weekly: { current: 0, best: 0, thisWeek: week },
    league: { thisWeek: 0, average: null, weeksCompared: 0, difference: null },
    mastery: [],
  };
}

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
  person: string | undefined;
}

/** A person as the fake server stores it. */
export function fakePerson(id: number, profile: Profile, settings = DEFAULT_SETTINGS): FakePerson {
  return { id, name: profile.displayName, profile, settings, onboardedAt: `${TODAY}T15:00:00Z` };
}

/** Replaces fetch with a tiny in-memory version of the local API. */
export function installFakeApi(initial: Partial<FakeState> = {}) {
  const state: FakeState = { people: [], down: false, ...initial };
  const calls: ApiCall[] = [];
  const json = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      const method = init?.method ?? 'GET';
      const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
      const header = (init?.headers as Record<string, string> | undefined)?.[PERSON_HEADER];
      calls.push({ method, path, body, person: header });
      if (state.delay) await new Promise((resolve) => setTimeout(resolve, state.delay));
      if (state.down) throw new TypeError('Failed to fetch');

      const active = header
        ? (state.people.find((p) => p.id === Number(header)) ?? null)
        : state.people.length === 1
          ? state.people[0]!
          : null;

      if (method === 'GET' && path === '/api/health') return json(200, { ok: true });
      if (method === 'GET' && path === '/api/devices/me') {
        const paired = state.phone?.paired ?? true;
        return json(200, { remote: !!state.phone, paired, name: state.phone ? 'Celular' : null });
      }
      if (method === 'POST' && path === '/api/devices/pair') {
        if ((body as { code: string }).code !== '123456') {
          return json(401, {
            error: 'pairing-failed',
            message: 'Código inválido ou vencido. Gere um código novo no computador.',
          });
        }
        state.phone = { paired: true };
        return json(201, { id: 1, name: (body as { name: string }).name });
      }
      if (state.phone && !state.phone.paired) {
        return json(401, {
          error: 'not-paired',
          message: 'Este aparelho ainda não foi pareado com o Larnape.',
        });
      }
      if (method === 'POST' && path === '/api/devices/pairing-code') {
        return json(201, { code: '123456', expiresAt: `${TODAY}T15:10:00.000Z` });
      }
      if (method === 'GET' && path === '/api/devices') return json(200, state.devices ?? []);
      if (method === 'DELETE' && path.startsWith('/api/devices/')) {
        state.devices = state.devices?.filter((d) => d.id !== Number(path.split('/').at(-1)));
        return json(200, { ok: true });
      }
      if (method === 'GET' && path === '/api/state') {
        const appState: AppState = {
          today: TODAY,
          people: state.people.map(({ id, name }) => ({ id, name })),
          person: active,
        };
        return json(200, appState);
      }
      if (method === 'POST' && path === '/api/plan/preview') {
        return json(200, { today: TODAY, ...buildPlan((body as { profile: Profile }).profile) });
      }
      if (method === 'POST' && path === '/api/people') {
        const { profile, settings } = body as { profile: Profile; settings: Settings };
        const id = Math.max(0, ...state.people.map((p) => p.id)) + 1;
        state.people.push(fakePerson(id, profile, settings));
        return json(201, { id });
      }
      if (method === 'GET' && path === '/api/plan' && active) {
        const { plan, milestones } = buildPlan(active.profile);
        const stored: Milestone[] = milestones.map((m) => ({
          ...m,
          linkVerified: false,
          edited: false,
          doneAt: null,
          notes: '',
        }));
        return json(200, { today: TODAY, planStart: TODAY, plan, milestones: stored });
      }
      if (method === 'GET' && path === '/api/review' && active) {
        return json(200, state.review ?? emptyReview());
      }
      const answered = /^\/api\/review\/(\d+)$/.exec(path);
      if (method === 'POST' && answered && active) {
        const review = state.review ?? emptyReview();
        const queue = review.queue.filter((c) => c.id !== Number(answered[1]));
        state.review = {
          ...review,
          queue,
          counts: { ...review.counts, reviewedToday: review.counts.reviewedToday + 1 },
        };
        return json(200, state.review);
      }
      if (method === 'GET' && path === '/api/study' && active) {
        return json(200, state.study ?? emptyStudy());
      }
      if (method === 'GET' && path.startsWith('/api/report') && active) {
        const day = new URL(path, 'http://localhost').searchParams.get('day') ?? TODAY;
        return json(200, { ...(state.report ?? emptyReport()), day });
      }
      const study = /^\/api\/(topics|lessons|practice)\/([\w-]+)$/.exec(path);
      if (method === 'GET' && study && active) {
        const found = state[study[1] as 'topics' | 'lessons' | 'practice']?.[study[2]!];
        const message = study[1] === 'lessons' ? 'Lição não encontrada.' : 'Tema não encontrado.';
        return found ? json(200, found) : json(404, { error: 'not-found', message });
      }
      if (method === 'GET' && path === '/api/edit-room' && active) {
        return json(200, state.editRoom ?? { pending: [], fixed: 0 });
      }
      if (method === 'GET' && path === '/api/placement' && active) {
        return json(200, state.placementTopics ?? []);
      }
      const placement = /^\/api\/placement\/([\w-]+)$/.exec(path);
      if (method === 'GET' && placement && active) {
        const bank = state.placementBanks?.[placement[1]!];
        return bank
          ? json(200, { topic: placement[1], bank })
          : json(404, {
              error: 'not-found',
              message: 'Ainda não há teste de nível para este tema.',
            });
      }
      if (method === 'POST' && placement && active) {
        const steps = (body as { steps: Array<{ correct: boolean }> }).steps;
        return json(200, {
          topic: placement[1],
          level: state.placementLevel ?? 2,
          correct: steps.filter((s) => s.correct).length,
          total: steps.length,
          skippable: state.skippable ?? [],
        });
      }
      if (method === 'GET' && path === '/api/unplugged' && active) {
        return json(200, { day: TODAY, exercises: state.unplugged ?? [] });
      }
      if (method === 'POST' && /^\/api\/activities\/[\w-]+\/skip$/.test(path) && active) {
        return json(200, []);
      }
      if (method === 'POST' && path === '/api/attempts' && active) {
        return json(201, { id: calls.filter((c) => c.path === '/api/attempts').length });
      }
      if (method === 'POST' && path === '/api/sessions' && active) return json(201, { id: 1 });
      if (method === 'POST' && path === '/api/sessions/1/finish' && active) {
        return json(200, {
          xp: [],
          totalXp: 0,
          level: levelFor(0),
          activityDone: false,
          mastered: false,
        });
      }
      if (path.startsWith('/api/work/') && active) {
        const answer = workRoute(state, method, path, body, json);
        if (answer) return answer;
      }
      if (method === 'GET' && path === '/api/progress' && active) {
        return json(200, state.progress ?? emptyProgress());
      }
      if (method === 'PUT' && path === '/api/settings' && active) {
        active.settings = body as Settings;
        return json(200, active.settings);
      }
      return json(404, { error: 'not-found', message: `Sem rota falsa para ${method} ${path}` });
    }),
  );
  return { state, calls };
}

/** Browser APIs that jsdom does not have but the components touch. */
function polyfillDom() {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.scrollTo = () => {};
}

export function renderApp(path: string) {
  polyfillDom();
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity, networkMode: 'always' },
      mutations: { networkMode: 'always' },
    },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const view = render(
    <QueryClientProvider client={client}>
      <Tooltip.Provider>
        <RouterProvider router={router} />
      </Tooltip.Provider>
    </QueryClientProvider>,
  );
  return { router, client, ...view };
}
