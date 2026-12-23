/**
 * Data of the Modo Trabalho: queries, mutations and the moves of the note tree.
 * Every request goes to this app's own API (/api/work/...): nothing leaves the
 * person's devices.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, queryKeys } from '../../lib/api.ts';
import { localDay } from '../../../../shared/domain/calendar.ts';
import { noteTree, type NoteNode } from '../../../../shared/domain/work.ts';
import type {
  NoteCreate,
  NotePatch,
  TicketCreate,
  TicketPatch,
  TicketStatus,
  TicketSummary,
  WorkNote,
} from '../../../../shared/schemas/work.ts';

/** The PC and the phone write to the same notes: read again on every visit. */
const SHARED_DATA = { staleTime: 0, refetchOnWindowFocus: true } as const;

export function useWorkNotes() {
  return useQuery({ queryKey: queryKeys.workNotes, queryFn: api.workNotes, ...SHARED_DATA });
}

export function useTickets() {
  return useQuery({ queryKey: queryKeys.tickets, queryFn: api.tickets, ...SHARED_DATA });
}

export function useTicket(id: number) {
  return useQuery({
    queryKey: queryKeys.ticket(id),
    queryFn: () => api.ticket(id),
    enabled: Number.isInteger(id) && id > 0,
    ...SHARED_DATA,
  });
}

function useRefreshNotes() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: queryKeys.workNotes });
}

/** A UUID made on this device, so a retried note or ticket never becomes two. */
export function newDeviceId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * The id of a ticket being sent, kept in this tab until it arrives: the same text
 * sent again, even after a reload, is the same ticket. A changed text is another one.
 */
export function sendingId(from: 'quick' | 'note', ticket: object): string {
  const key = `larnape:sending:${from}`;
  const text = JSON.stringify(ticket);
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as {
      text?: unknown;
      id?: unknown;
    } | null;
    if (saved?.text === text && typeof saved.id === 'string') return saved.id;
    const id = newDeviceId();
    sessionStorage.setItem(key, JSON.stringify({ text, id }));
    return id;
  } catch {
    return newDeviceId();
  }
}

export function sendingDone(from: 'quick' | 'note'): void {
  try {
    sessionStorage.removeItem(`larnape:sending:${from}`);
  } catch {
    // Nothing was kept.
  }
}

/** A complete NoteCreate from the parts that matter. */
export function noteInput(parts: Partial<NoteCreate>): NoteCreate {
  return {
    id: parts.id ?? newDeviceId(),
    parentId: parts.parentId ?? null,
    title: parts.title ?? '',
    body: parts.body ?? '',
    tags: parts.tags ?? [],
    inbox: parts.inbox ?? false,
  };
}

/** A quick note from what was typed: the first line is the title, and it lands in the inbox. */
export function quickNoteInput(text: string): NoteCreate {
  const first = firstLine(text);
  const lines = text.split('\n');
  const rest = lines
    .slice(lines.findIndex((l) => l.trim() !== '') + 1)
    .join('\n')
    .trim();
  // A long first line keeps its whole text in the body.
  const body = first.length > 120 ? text.trim() : rest;
  return noteInput({ title: first.slice(0, 120), body, inbox: true });
}

export function useCreateNote() {
  const refresh = useRefreshNotes();
  return useMutation({
    mutationFn: (input: NoteCreate) => api.createNote(input),
    onSuccess: refresh,
  });
}

export function usePatchNote() {
  const refresh = useRefreshNotes();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: NotePatch }) => api.patchNote(id, patch),
    // Also after an error: a conflict needs the other device's version on screen.
    onSettled: refresh,
  });
}

export function useDeleteNote() {
  const refresh = useRefreshNotes();
  return useMutation({ mutationFn: api.deleteNote, onSuccess: refresh });
}

export function useRestoreNote() {
  const refresh = useRefreshNotes();
  return useMutation({ mutationFn: api.restoreNote, onSuccess: refresh });
}

function useRefreshTickets() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: ['work'] });
}

export function useCreateTicket() {
  const client = useQueryClient();
  const refresh = useRefreshTickets();
  return useMutation({
    mutationFn: (input: TicketCreate) => api.createTicket(input),
    onSuccess: (view) => {
      client.setQueryData(queryKeys.ticket(view.id), view);
      void refresh();
    },
  });
}

/** Changes only the status, from a list of tickets: the row follows at once. */
export function useTicketStatus() {
  const client = useQueryClient();
  const refresh = useRefreshTickets();
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: TicketStatus }) =>
      api.patchTicket(id, { status }),
    onSuccess: (view) => {
      client.setQueryData(queryKeys.ticket(view.id), view);
      client.setQueryData<TicketSummary[]>(queryKeys.tickets, (list) =>
        list?.map((ticket) => (ticket.id === view.id ? view : ticket)),
      );
    },
    onSettled: () => void refresh(),
  });
}

export function usePatchTicket(id: number) {
  const client = useQueryClient();
  const refresh = useRefreshTickets();
  return useMutation({
    mutationFn: (patch: TicketPatch) => api.patchTicket(id, patch),
    onSuccess: (view) => client.setQueryData(queryKeys.ticket(id), view),
    // Also after an error: a conflict needs the other device's version on screen.
    onSettled: () => void refresh(),
  });
}

export function useCommentTicket(id: number) {
  const client = useQueryClient();
  const refresh = useRefreshTickets();
  return useMutation({
    mutationFn: (text: string) => api.commentTicket(id, text),
    onSuccess: (view) => {
      client.setQueryData(queryKeys.ticket(id), view);
      void refresh();
    },
  });
}

// ---- The tree ---------------------------------------------------------------

export interface Placement {
  node: NoteNode;
  parent: NoteNode | null;
  siblings: NoteNode[];
  index: number;
  depth: number;
}

/** Where a note sits in the tree: its parent, its siblings and its depth. */
export function findPlacement(tree: NoteNode[], id: string): Placement | null {
  const walk = (nodes: NoteNode[], parent: NoteNode | null, depth: number): Placement | null => {
    for (let index = 0; index < nodes.length; index++) {
      const node = nodes[index]!;
      if (node.note.id === id) return { node, parent, siblings: nodes, index, depth };
      const found = walk(node.children, node, depth + 1);
      if (found) return found;
    }
    return null;
  };
  return walk(tree, null, 0);
}

export interface NoteMove {
  id: string;
  patch: NotePatch;
}

export type TreeAction = 'up' | 'down' | 'indent' | 'outdent';

/**
 * The patch for one move of the tree, or none when the move is not possible.
 * The server puts the note at the position asked among its new siblings and
 * renumbers them, so one patch per move is enough.
 */
export function treeMove(tree: NoteNode[], id: string, action: TreeAction): NoteMove[] {
  const place = findPlacement(tree, id);
  if (!place) return [];
  const { siblings, index, parent } = place;

  // A note whose parent is archived shows at the top level: moving it there makes it so.
  const shownUnder = parent?.note.id ?? null;
  const settle = place.node.note.parentId === shownUnder ? {} : { parentId: shownUnder };
  if (action === 'up') {
    return index === 0 ? [] : [{ id, patch: { ...settle, position: index - 1 } }];
  }
  if (action === 'down') {
    return index >= siblings.length - 1 ? [] : [{ id, patch: { ...settle, position: index + 1 } }];
  }
  if (action === 'indent') {
    // Into the item above, as its last child.
    if (index === 0) return [];
    const newParent = siblings[index - 1]!;
    return [{ id, patch: { parentId: newParent.note.id, position: newParent.children.length } }];
  }
  // Outdent: right after its parent, one level up.
  if (!parent) return [];
  const grand = findPlacement(tree, parent.note.id)!;
  return [{ id, patch: { parentId: grand.parent?.note.id ?? null, position: grand.index + 1 } }];
}

/**
 * The patch to put a note at the end of another one (or of the top level),
 * also taking it out of the inbox or the archive when asked.
 */
export function moveInto(
  notes: readonly WorkNote[],
  id: string,
  parentId: string | null,
  extra: NotePatch = {},
): NoteMove[] {
  const tree = noteTree(notes);
  if (!notes.some((n) => n.id === id)) return [];
  const target = parentId === null ? tree : (findPlacement(tree, parentId)?.node.children ?? []);
  const others = target.filter((n) => n.note.id !== id).length;
  return [{ id, patch: { ...extra, parentId, position: others } }];
}

/** Applies several patches one after the other, then reloads the notes once. */
export function useApplyMoves() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (moves: NoteMove[]) => {
      for (const move of moves) await api.patchNote(move.id, move.patch);
    },
    onSettled: () => client.invalidateQueries({ queryKey: queryKeys.workNotes }),
  });
}

/** The note's title, or a placeholder for an untitled one. */
export function noteTitle(note: Pick<WorkNote, 'title' | 'body'>, untitled: string): string {
  return note.title.trim() || firstLine(note.body) || untitled;
}

/** The first line with text, without Markdown heading or bullet marks. "10. andar" keeps its number. */
export function firstLine(text: string): string {
  const line = text.split('\n').find((l) => l.trim() !== '') ?? '';
  return line
    .replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?)/, '')
    .trim()
    .slice(0, 200);
}

/** A short preview of the body for the lists (hidden with "esconder prévias"). */
export function preview(body: string): string {
  const flat = body
    .split('\n')
    .map((l) => l.replace(/^\s*#{1,6}\s+/, '').trim())
    .filter(Boolean)
    .join(' · ');
  return flat.length > 110 ? `${flat.slice(0, 110)}…` : flat;
}

/** The local day (America/Sao_Paulo) a note was created on. */
export function createdDay(note: Pick<WorkNote, 'createdAt'>): string {
  return localDay(new Date(note.createdAt));
}

const PREVIEW_KEY = 'larnape:work-hide-previews';

export function storedHidePreviews(): boolean {
  try {
    return localStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return false;
  }
}

export function rememberHidePreviews(hide: boolean): void {
  try {
    if (hide) localStorage.setItem(PREVIEW_KEY, '1');
    else localStorage.removeItem(PREVIEW_KEY);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
}
