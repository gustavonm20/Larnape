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
import type { MilestoneRule, SeasonMeta } from '../../../shared/schemas/content.ts';
import type { Milestone } from '../../../shared/schemas/api.ts';

export const TODAY = '2026-12-14';

const SEASONS: SeasonMeta[] = (['s0', 's1', 's2', 's3', 's4', 'bridge'] as const).map((id) => ({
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
    rule: { type: 'fixed', date: '2027-06-30', precision: 'day' },
  },
];

function buildPlan(profile: Profile) {
  const input = {
    today: TODAY,
    graduationMonth: profile.graduationMonth,
    internshipStart: profile.internshipStart,
  };
  const plan = planSeasons(SEASONS, input);
  return { plan, milestones: generateMilestones(RULES, input, plan) };
}

interface FakeState {
  profile: Profile | null;
  settings: Settings;
}

export interface ApiCall {
  method: string;
  path: string;
  body: unknown;
}

/** Replaces fetch with a tiny in-memory version of the local API. */
export function installFakeApi(initial: Partial<FakeState> = {}) {
  const state: FakeState = { profile: null, settings: DEFAULT_SETTINGS, ...initial };
  const calls: ApiCall[] = [];
  const json = (status: number, data: unknown) =>
    new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      const method = init?.method ?? 'GET';
      const body: unknown = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path, body });

      if (method === 'GET' && path === '/api/state') {
        return json(200, { onboarded: !!state.profile, today: TODAY, ...state });
      }
      if (method === 'POST' && path === '/api/plan/preview') {
        return json(200, { today: TODAY, ...buildPlan((body as { profile: Profile }).profile) });
      }
      if (method === 'POST' && path === '/api/onboarding') {
        Object.assign(state, body);
        return json(201, { ok: true });
      }
      if (method === 'GET' && path === '/api/plan' && state.profile) {
        const { plan, milestones } = buildPlan(state.profile);
        const stored: Milestone[] = milestones.map((m) => ({
          ...m,
          linkVerified: false,
          edited: false,
          doneAt: null,
          notes: '',
        }));
        return json(200, { today: TODAY, planStart: TODAY, plan, milestones: stored });
      }
      if (method === 'PUT' && path === '/api/settings') {
        state.settings = body as Settings;
        return json(200, state.settings);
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
  return { router, ...view };
}
