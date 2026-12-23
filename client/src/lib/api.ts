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
  type DeviceSelf,
  type DeviceView,
  type Milestone,
  type MilestonePatch,
  type PairingCodeView,
  type PlanPreview,
  type PlanResponse,
  type ProfileUpdate,
} from '../../../shared/schemas/api.ts';
import type { OnboardingInput, Profile, Settings } from '../../../shared/schemas/profile.ts';
import type { DeckTopic } from '../../../shared/schemas/content.ts';
import type {
  LessonPage,
  PracticeRound,
  StudyToday,
  TopicPage,
} from '../../../shared/schemas/lesson.ts';
import type { DayReport } from '../../../shared/schemas/report.ts';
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

/**
 * Whether the PC is out of reach: no answer at all, or only the proxy answered
 * (Tailscale says 502 when Larnape is closed on the PC).
 */
export function isPcAway(error: unknown): boolean {
  return (
    error instanceof ServerUnreachableError ||
    (error instanceof ApiRequestError && [502, 503, 504].includes(error.status))
  );
}

export function isNotPaired(error: unknown): boolean {
  return error instanceof ApiRequestError && error.body?.error === 'not-paired';
}

/** Sent when any request finds out that this device is no longer paired. */
export const NOT_PAIRED_EVENT = 'larnape:not-paired';

/** A PC that is off does not refuse the connection, it only never answers. */
const PATIENCE_MS = 8_000;

interface RequestOptions {
  as?: 'json' | 'text';
  /** Lets the request finish even if the page is closing. */
  keepalive?: boolean;
  /** Gives up after this long, for what has something useful to do without the PC. */
  timeout?: number;
  /** Someone other than the active person (a note that waited for the PC); null is nobody. */
  personId?: number | null;
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  { as = 'json', keepalive = false, timeout, personId }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const person = personId === undefined ? getActivePerson() : personId;
  if (person !== null) headers[PERSON_HEADER] = String(person);

  let response: Response;
  let text: string;
  try {
    response = await fetch(path, {
      method,
      headers,
      keepalive,
      ...(timeout ? { signal: AbortSignal.timeout(timeout) } : {}),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    text = await response.text();
  } catch {
    throw new ServerUnreachableError();
  }
  if (as === 'text' && response.ok) return text as T;
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // A non-JSON answer (for example, an HTML error page) still becomes a readable error.
  }
  if (!response.ok) {
    const error = new ApiRequestError(response.status, data as ApiError | null);
    // /api/state is what the pairing screen itself asks: no need to tell it.
    if (isNotPaired(error) && path !== '/api/state') {
      window.dispatchEvent(new Event(NOT_PAIRED_EVENT));
    }
    throw error;
  }
  return data as T;
}

export const api = {
  health: () => request<{ ok: true }>('GET', '/api/health', undefined, { timeout: PATIENCE_MS }),
  state: (personId?: number | null) =>
    request<AppState>('GET', '/api/state', undefined, {
      timeout: PATIENCE_MS,
      ...(personId === undefined ? {} : { personId }),
    }),
  createPerson: (input: OnboardingInput) => request<CreatedPerson>('POST', '/api/people', input),
  deletePerson: (id: number) => request<{ ok: true }>('DELETE', `/api/people/${id}`),
  previewPlan: (profile: Profile) => request<PlanPreview>('POST', '/api/plan/preview', { profile }),
  plan: () => request<PlanResponse>('GET', '/api/plan'),
  updateProfile: (update: ProfileUpdate) => request<{ ok: true }>('PUT', '/api/profile', update),
  updateSettings: (settings: Settings) => request<Settings>('PUT', '/api/settings', settings),
  patchMilestone: (id: string, patch: MilestonePatch) =>
    request<Milestone>('PATCH', `/api/milestones/${encodeURIComponent(id)}`, patch),
  recalculateMilestones: () => request<Milestone[]>('POST', '/api/milestones/recalculate'),
  exportBackup: (withWork = true) =>
    request<BackupFile>('GET', withWork ? '/api/backup' : '/api/backup?work=0'),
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
  ankiFile: () => request<string>('GET', '/api/cards/anki', undefined, { as: 'text' }),
  activities: () => request<ActivityState[]>('GET', '/api/activities'),
  skipActivity: (id: string) =>
    request<ActivityState[]>('POST', `/api/activities/${encodeURIComponent(id)}/skip`),
  startSession: (input: SessionStart) => request<{ id: number }>('POST', '/api/sessions', input),
  recordAttempt: (input: AttemptInput) => request<{ id: number }>('POST', '/api/attempts', input),
  finishSession: (id: number, finish: SessionFinish, keepalive = false) =>
    request<SessionResult>('POST', `/api/sessions/${id}/finish`, finish, { keepalive }),
  // Topics, lessons, practice and the report of the day (docs/adr/0023).
  study: () => request<StudyToday>('GET', '/api/study'),
  topic: (topic: string) => request<TopicPage>('GET', `/api/topics/${encodeURIComponent(topic)}`),
  lesson: (id: string) => request<LessonPage>('GET', `/api/lessons/${encodeURIComponent(id)}`),
  practice: (topic: DeckTopic | 'mixed') => request<PracticeRound>('GET', `/api/practice/${topic}`),
  report: (day?: string) =>
    request<DayReport>('GET', day ? `/api/report?day=${day}` : '/api/report'),
  editRoom: () => request<EditRoomView>('GET', '/api/edit-room'),
  placementTopics: () => request<PlacementTopic[]>('GET', '/api/placement'),
  placementBank: (topic: string) =>
    request<PlacementBank>('GET', `/api/placement/${encodeURIComponent(topic)}`),
  savePlacement: (topic: string, input: PlacementInput) =>
    request<PlacementOutcome>('POST', `/api/placement/${encodeURIComponent(topic)}`, input),
  unplugged: () => request<UnpluggedSet>('GET', '/api/unplugged'),
  // Modo Trabalho (Phase 2B): everything stays in this app's own API.
  workNotes: () => request<WorkNote[]>('GET', '/api/work/notes'),
  createNote: (input: NoteCreate, personId?: number) =>
    request<WorkNote>('POST', '/api/work/notes', input, {
      timeout: PATIENCE_MS,
      ...(personId === undefined ? {} : { personId }),
    }),
  patchNote: (id: string, patch: NotePatch) =>
    request<WorkNote>('PATCH', `/api/work/notes/${encodeURIComponent(id)}`, patch),
  deleteNote: (id: string) =>
    request<{ ok: true; ids: string[] }>('DELETE', `/api/work/notes/${encodeURIComponent(id)}`),
  restoreNote: (id: string) =>
    request<WorkNote>('POST', `/api/work/notes/${encodeURIComponent(id)}/restore`),
  tickets: () => request<TicketSummary[]>('GET', '/api/work/tickets'),
  ticket: (id: number) => request<TicketView>('GET', `/api/work/tickets/${id}`),
  // With the PC off, a phone would wait a long time: give up and say so.
  createTicket: (input: TicketCreate) =>
    request<TicketView>('POST', '/api/work/tickets', input, { timeout: PATIENCE_MS }),
  patchTicket: (id: number, patch: TicketPatch) =>
    request<TicketView>('PATCH', `/api/work/tickets/${id}`, patch, { timeout: PATIENCE_MS }),
  commentTicket: (id: number, text: string) =>
    request<TicketView>('POST', `/api/work/tickets/${id}/comments`, { text }),
  // Phones paired with this PC (docs/adr/0022).
  deviceSelf: () => request<DeviceSelf>('GET', '/api/devices/me'),
  pair: (input: { code: string; name: string }) =>
    request<{ id: number; name: string }>('POST', '/api/devices/pair', input),
  newPairingCode: () => request<PairingCodeView>('POST', '/api/devices/pairing-code'),
  devices: () => request<DeviceView[]>('GET', '/api/devices'),
  revokeDevice: (id: number) => request<{ ok: true }>('DELETE', `/api/devices/${id}`),
};

export const queryKeys = {
  state: ['state'] as const,
  plan: ['plan'] as const,
  health: ['health'] as const,
  progress: ['progress'] as const,
  review: ['review'] as const,
  cards: ['cards'] as const,
  activities: ['activities'] as const,
  study: ['study'] as const,
  topic: (topic: string) => ['study', 'topic', topic] as const,
  lesson: (id: string) => ['study', 'lesson', id] as const,
  /** Every report; the one of a day adds the day. */
  report: ['report'] as const,
  reportOf: (day: string | null) => ['report', day ?? 'today'] as const,
  editRoom: ['edit-room'] as const,
  placement: ['placement'] as const,
  placementBank: (topic: string) => ['placement', topic] as const,
  unplugged: ['unplugged'] as const,
  workNotes: ['work', 'notes'] as const,
  tickets: ['work', 'tickets'] as const,
  ticket: (id: number) => ['work', 'tickets', id] as const,
  deviceSelf: ['devices', 'me'] as const,
  devices: ['devices', 'list'] as const,
};

/** Whether this screen is on the PC or on a phone. Asked once per visit. */
export function useDeviceSelf() {
  return useQuery({ queryKey: queryKeys.deviceSelf, queryFn: api.deviceSelf });
}

export function useAppState() {
  return useQuery({ queryKey: queryKeys.state, queryFn: () => api.state() });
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
 * it, and that screen would send you back to the list of people. If the server
 * does not answer, nothing changes: this device stays with who it was.
 */
export async function switchPerson(client: QueryClient, id: number | null): Promise<void> {
  const state = await api.state(id);
  setActivePerson(id);
  client.removeQueries({
    predicate: (query) => !['state', 'health', 'devices'].includes(String(query.queryKey[0])),
  });
  client.setQueryData(queryKeys.state, state);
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
export async function downloadBackup(withWork = true): Promise<string> {
  const backup = await api.exportBackup(withWork);
  const name = `larnape-backup-${withWork ? '' : 'estudo-'}${backup.exportedAt.slice(0, 10)}.json`;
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
