/** Typed calls to the local API (server/api.ts) plus TanStack Query hooks. */
import type {
  ActivityState,
  AttemptInput,
  ProgressSummary,
  SessionFinish,
  SessionResult,
  SessionStart,
} from '../../../shared/schemas/engine.ts';
import type {
  CardPatch,
  CardsOverview,
  OwnCardInput,
  ReviewAnswer,
  ReviewQueue,
} from '../../../shared/schemas/review.ts';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getActivePerson, setActivePerson } from './person.ts';
import { msg } from '../i18n/index.tsx';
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
import type { EpisodeSummary, PlayableEpisode } from '../../../shared/schemas/episode.ts';
import type {
  EditRoomView,
  PlacementBank,
  PlacementInput,
  PlacementOutcome,
  PlacementTopic,
  UnpluggedSet,
} from '../../../shared/schemas/practice.ts';
import type {
  NoteCreate,
  NotePatch,
  TicketCreate,
  TicketPatch,
  TicketSummary,
  TicketView,
  WorkNote,
} from '../../../shared/schemas/work.ts';

export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiError | null;
  constructor(status: number, body: ApiError | null) {
    super(body?.message ?? msg('A API local respondeu com um erro.'));
    this.status = status;
    this.body = body;
  }
}

/** The local server did not answer at all (closed window, stopped process, no network). */
export class ServerUnreachableError extends Error {
  constructor() {
    super(msg('O servidor local não respondeu. Confira se o Larnape está rodando.'));
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  as: 'json' | 'text' = 'json',
  /** Lets the request finish even if the page is closing. */
  keepalive = false,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const person = getActivePerson();
  if (person !== null) headers[PERSON_HEADER] = String(person);

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      keepalive,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ServerUnreachableError();
  }
  const text = await response.text();
  if (as === 'text' && response.ok) return text as T;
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
  progress: () => request<ProgressSummary>('GET', '/api/progress'),
  review: () => request<ReviewQueue>('GET', '/api/review'),
  answerCard: (id: number, answer: ReviewAnswer) =>
    request<ReviewQueue>('POST', `/api/review/${id}`, answer),
  cards: () => request<CardsOverview>('GET', '/api/cards'),
  addDeck: (id: string) =>
    request<{ added: number }>('POST', `/api/decks/${encodeURIComponent(id)}/add`),
  createCard: (input: OwnCardInput) => request<{ id: number }>('POST', '/api/cards', input),
  patchCard: (id: number, patch: CardPatch) =>
    request<{ ok: true }>('PATCH', `/api/cards/${id}`, patch),
  deleteCard: (id: number) => request<{ ok: true }>('DELETE', `/api/cards/${id}`),
  ankiFile: () => request<string>('GET', '/api/cards/anki', undefined, 'text'),
  activities: () => request<ActivityState[]>('GET', '/api/activities'),
  skipActivity: (id: string) =>
    request<ActivityState[]>('POST', `/api/activities/${encodeURIComponent(id)}/skip`),
  startSession: (input: SessionStart) => request<{ id: number }>('POST', '/api/sessions', input),
  recordAttempt: (input: AttemptInput) => request<{ id: number }>('POST', '/api/attempts', input),
  finishSession: (id: number, finish: SessionFinish, keepalive = false) =>
    request<SessionResult>('POST', `/api/sessions/${id}/finish`, finish, 'json', keepalive),
  episodes: () => request<EpisodeSummary[]>('GET', '/api/episodes'),
  episode: (id: string) =>
    request<PlayableEpisode>('GET', `/api/episodes/${encodeURIComponent(id)}`),
  editRoom: () => request<EditRoomView>('GET', '/api/edit-room'),
  placementTopics: () => request<PlacementTopic[]>('GET', '/api/placement'),
  placementBank: (topic: string) =>
    request<PlacementBank>('GET', `/api/placement/${encodeURIComponent(topic)}`),
  savePlacement: (topic: string, input: PlacementInput) =>
    request<PlacementOutcome>('POST', `/api/placement/${encodeURIComponent(topic)}`, input),
  unplugged: () => request<UnpluggedSet>('GET', '/api/unplugged'),
  // Modo Trabalho (Phase 2B): everything stays in this app's own API.
  workNotes: () => request<WorkNote[]>('GET', '/api/work/notes'),
  createNote: (input: NoteCreate) => request<WorkNote>('POST', '/api/work/notes', input),
  patchNote: (id: string, patch: NotePatch) =>
    request<WorkNote>('PATCH', `/api/work/notes/${encodeURIComponent(id)}`, patch),
  deleteNote: (id: string) =>
    request<{ ok: true; ids: string[] }>('DELETE', `/api/work/notes/${encodeURIComponent(id)}`),
  restoreNote: (id: string) =>
    request<WorkNote>('POST', `/api/work/notes/${encodeURIComponent(id)}/restore`),
  tickets: () => request<TicketSummary[]>('GET', '/api/work/tickets'),
  ticket: (id: number) => request<TicketView>('GET', `/api/work/tickets/${id}`),
  createTicket: (input: TicketCreate) => request<TicketView>('POST', '/api/work/tickets', input),
  patchTicket: (id: number, patch: TicketPatch) =>
    request<TicketView>('PATCH', `/api/work/tickets/${id}`, patch),
  commentTicket: (id: number, text: string) =>
    request<TicketView>('POST', `/api/work/tickets/${id}/comments`, { text }),
};

export const queryKeys = {
  state: ['state'] as const,
  plan: ['plan'] as const,
  health: ['health'] as const,
  progress: ['progress'] as const,
  review: ['review'] as const,
  cards: ['cards'] as const,
  activities: ['activities'] as const,
  episodes: ['episodes'] as const,
  episode: (id: string) => ['episode', id] as const,
  editRoom: ['edit-room'] as const,
  placement: ['placement'] as const,
  placementBank: (topic: string) => ['placement', topic] as const,
  unplugged: ['unplugged'] as const,
  workNotes: ['work', 'notes'] as const,
  tickets: ['work', 'tickets'] as const,
  ticket: (id: number) => ['work', 'tickets', id] as const,
};

export function useAppState() {
  return useQuery({ queryKey: queryKeys.state, queryFn: api.state });
}

/** The active person. Only call it below Root, which guarantees there is one. */
export function useActivePerson() {
  const { data } = useAppState();
  return data?.person ?? null;
}

/** Streaks, week, level and mastery: derived on the server from the study history. */
export function useProgress() {
  return useQuery({ queryKey: queryKeys.progress, queryFn: api.progress });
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

/**
 * Changes who is studying on this device (docs/adr/0011). The cached data of the
 * previous person is dropped, and the new app state is fetched and stored before
 * returning: a plain refetch could still be settling when the next screen reads
 * it, and that screen would send you back to the list of people.
 */
export async function switchPerson(client: QueryClient, id: number | null): Promise<void> {
  setActivePerson(id);
  client.removeQueries({
    predicate: (query) => query.queryKey[0] !== 'state' && query.queryKey[0] !== 'health',
  });
  client.setQueryData(queryKeys.state, await api.state());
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

/**
 * Turns any thrown value into a sentence for the interface. The messages are
 * Portuguese keys, so pass the `t` of the current language to translate them.
 */
export function errorMessage(
  error: unknown,
  t: (key: string, params?: Record<string, string | number>) => string = (key) => key,
): string {
  if (error instanceof ApiRequestError) {
    const message = t(error.message, error.body?.params);
    const issues = error.body?.issues?.map((i) => t(i.message)).join(' ');
    return issues ? `${message} ${issues}` : message;
  }
  return error instanceof Error ? t(error.message) : t('Algo deu errado.');
}
