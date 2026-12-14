/** Typed calls to the local API (server/api.ts) plus TanStack Query hooks. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getActivePerson } from './person.ts';
import {
  PERSON_HEADER,
  type ApiError,
  type AppState,
  type BackupFile,
  type CreatedPerson,
  type Milestone,
  type MilestonePatch,
  type PlanPreview,
  type PlanResponse,
  type ProfileUpdate,
} from '../../../shared/schemas/api.ts';
import type { OnboardingInput, Profile, Settings } from '../../../shared/schemas/profile.ts';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiError | null;
  constructor(status: number, body: ApiError | null) {
    super(body?.message ?? `Erro ${status} na API local.`);
    this.status = status;
    this.body = body;
  }
}

/** The local server did not answer at all (closed window, stopped process, no network). */
export class ServerUnreachableError extends Error {
  constructor() {
    super('O servidor local não respondeu. Confira se o Larnape está rodando.');
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const person = getActivePerson();
  if (person !== null) headers[PERSON_HEADER] = String(person);

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ServerUnreachableError();
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A non-JSON answer (for example, an HTML error page) still becomes a readable error.
  }
  if (!response.ok) throw new ApiRequestError(response.status, data as ApiError | null);
  return data as T;
}

export const api = {
  health: () => request<{ ok: true }>('GET', '/api/health'),
  state: () => request<AppState>('GET', '/api/state'),
  createPerson: (input: OnboardingInput) => request<CreatedPerson>('POST', '/api/people', input),
  deletePerson: (id: number) => request<{ ok: true }>('DELETE', `/api/people/${id}`),
  previewPlan: (profile: Profile) => request<PlanPreview>('POST', '/api/plan/preview', { profile }),
  plan: () => request<PlanResponse>('GET', '/api/plan'),
  updateProfile: (update: ProfileUpdate) => request<{ ok: true }>('PUT', '/api/profile', update),
  updateSettings: (settings: Settings) => request<Settings>('PUT', '/api/settings', settings),
  patchMilestone: (id: string, patch: MilestonePatch) =>
    request<Milestone>('PATCH', `/api/milestones/${encodeURIComponent(id)}`, patch),
  recalculateMilestones: () => request<Milestone[]>('POST', '/api/milestones/recalculate'),
  exportBackup: () => request<BackupFile>('GET', '/api/backup'),
  importBackup: (backup: unknown) =>
    request<{ tables: number; rows: number }>('POST', '/api/backup', backup),
};

export const queryKeys = {
  state: ['state'] as const,
  plan: ['plan'] as const,
  health: ['health'] as const,
};

export function useAppState() {
  return useQuery({ queryKey: queryKeys.state, queryFn: api.state });
}

/** The active person. Only call it below Root, which guarantees there is one. */
export function useActivePerson() {
  const { data } = useAppState();
  return data?.person ?? null;
}

export function usePlan() {
  return useQuery({ queryKey: queryKeys.plan, queryFn: api.plan });
}

/**
 * Asks the server every 20 s (and when you come back to the tab) whether it is
 * still running, so a closed server window shows up before you lose any work.
 */
export function useServerHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: api.health,
    retry: false,
    staleTime: 0,
    refetchInterval: 20_000,
    refetchOnWindowFocus: true,
  });
}

/** Saves settings optimistically so toggles (theme, sound) feel instant. */
export function useSaveSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.updateSettings,
    onMutate: async (settings) => {
      await client.cancelQueries({ queryKey: queryKeys.state });
      const previous = client.getQueryData<AppState>(queryKeys.state);
      if (previous?.person) {
        client.setQueryData<AppState>(queryKeys.state, {
          ...previous,
          person: { ...previous.person, settings },
        });
      }
      return { previous };
    },
    onError: (_error, _settings, context) => {
      if (context?.previous) client.setQueryData(queryKeys.state, context.previous);
    },
    // The study day depends on the rollover hour, so the plan is refreshed too.
    onSettled: () => client.invalidateQueries(),
  });
}

export function useSaveProfile() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.updateProfile,
    onSuccess: () => client.invalidateQueries(),
  });
}

export function usePatchMilestone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: MilestonePatch }) =>
      api.patchMilestone(id, patch),
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.plan }),
  });
}

export function useRecalculateMilestones() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.recalculateMilestones,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.plan }),
  });
}

/** Replaces every table with the backup, then reloads everything the app shows. */
export function useImportBackup() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.importBackup,
    onSuccess: () => client.invalidateQueries(),
  });
}

/** Downloads the backup as a .json file through a temporary link. */
export async function downloadBackup(): Promise<string> {
  const backup = await api.exportBackup();
  const name = `larnape-backup-${backup.exportedAt.slice(0, 10)}.json`;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }),
  );
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start the download asynchronously, so the URL is released a bit later.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}

/** Turns any thrown value into a sentence for the interface. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    const issues = error.body?.issues?.map((i) => i.message).join(' ');
    return issues ? `${error.message} ${issues}` : error.message;
  }
  return error instanceof Error ? error.message : 'Algo deu errado.';
}
