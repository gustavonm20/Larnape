/**
 * Test helpers for components: a fake local API (in memory, no server) and a
 * way to mount the real routes in a memory router. Only used by *.test.tsx.
 */
import { render } from '@testing-library/react';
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
  EpisodeSummary,
  ExerciseView,
  PlayableEpisode,
} from '../../../shared/schemas/episode.ts';
import type { EditRoomView, PlacementTopic } from '../../../shared/schemas/practice.ts';
import { PERSON_HEADER, type AppState, type Milestone } from '../../../shared/schemas/api.ts';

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
  /** What GET /api/progress answers; an empty history when left out. */
  progress?: ProgressSummary;
  /** What GET /api/review answers; answering a card removes it from the queue. */
  review?: ReviewQueue;
  /** What GET /api/episodes answers; none when left out. */
  episodes?: EpisodeSummary[];
  /** What GET /api/episodes/:id answers, by id. */
  playable?: Record<string, PlayableEpisode>;
  /** Phase 2.5: the Sala de edição, the placement test and the desplugada. */
  editRoom?: EditRoomView;
  placementTopics?: PlacementTopic[];
  placementBanks?: Record<string, ExerciseView[]>;
  placementLevel?: number;
  skippable?: Array<{ id: string; title: string }>;
  unplugged?: ExerciseView[];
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
      if (state.down) throw new TypeError('Failed to fetch');

      const active = header
        ? (state.people.find((p) => p.id === Number(header)) ?? null)
        : state.people.length === 1
          ? state.people[0]!
          : null;

      if (method === 'GET' && path === '/api/health') return json(200, { ok: true });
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
      if (method === 'GET' && path === '/api/episodes' && active) {
        return json(200, state.episodes ?? []);
      }
      const episode = /^\/api\/episodes\/([\w-]+)$/.exec(path);
      if (method === 'GET' && episode && active) {
        const found = state.playable?.[episode[1]!];
        return found
          ? json(200, found)
          : json(404, { error: 'not-found', message: 'Episódio não encontrado.' });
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
              message: 'Ainda não há nivelamento para este fundamento.',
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
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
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
