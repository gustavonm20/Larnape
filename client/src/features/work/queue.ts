/**
 * Quick notes on their way to the PC (docs/ideias/modo-trabalho.md §7). Every
 * quick note passes here first. When the PC does not answer, it stays on this
 * device and goes by itself when the connection comes back, while the app is
 * open or the next time it opens.
 *
 * - The id is made here, and the server ignores a repeated one: sending twice
 *   never makes two notes.
 * - The note belongs to whoever wrote it, even if another person is active when
 *   it is finally sent.
 * - The copy is erased only after the PC confirms. A note the server refuses
 *   stays here with the reason: nothing disappears without a word.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiRequestError, api, isPcAway, queryKeys } from '../../lib/api.ts';
import type { NoteCreate } from '../../../../shared/schemas/work.ts';

const STORAGE_KEY = 'larnape:note-queue';
const RETRY_MS = 20_000;

export interface QueuedNote {
  personId: number;
  note: NoteCreate;
  /** Still in its first try: not worth calling it "waiting" yet. */
  fresh?: boolean;
  /** Why the server refused it (a Portuguese key), when it did. */
  refused?: string;
}

const EMPTY: readonly QueuedNote[] = [];
let cache: { raw: string | null; list: readonly QueuedNote[] } = { raw: null, list: EMPTY };
const listeners = new Set<() => void>();

/** The queue as stored now. The same list object while nothing changed. */
export function queuedNotes(): readonly QueuedNote[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return cache.list;
  }
  if (raw === cache.raw) return cache.list;
  let list: readonly QueuedNote[] = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed as QueuedNote[];
  } catch {
    // Not a list this file wrote: nothing in it can be sent.
  }
  cache = { raw, list };
  return list;
}

function save(list: readonly QueuedNote[]): boolean {
  try {
    if (list.length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  for (const listener of listeners) listener();
  return true;
}

/** Keeps a note on this device. False when the device refused: the text must stay on screen. */
export function enqueueNote(personId: number, note: NoteCreate): boolean {
  return save([
    ...queuedNotes().filter((q) => q.note.id !== note.id),
    { personId, note, fresh: true },
  ]);
}

export function discardNote(id: string): void {
  save(queuedNotes().filter((q) => q.note.id !== id));
}

let sending: Promise<number> | null = null;

/**
 * Sends what is waiting, oldest first, and answers how many arrived. It stops at
 * the first sign that the PC is away; a refused note is marked and skipped.
 */
export function flushQueue(includeRefused = false): Promise<number> {
  sending ??= send(includeRefused).finally(() => {
    sending = null;
  });
  return sending;
}

async function send(includeRefused: boolean): Promise<number> {
  let sent = 0;
  const tried = new Set<string>();
  // The queue is read again at every step: a note may arrive while another goes.
  for (;;) {
    const next = queuedNotes().find((q) => !tried.has(q.note.id) && (includeRefused || !q.refused));
    if (!next) break;
    const { personId, note } = next;
    tried.add(note.id);
    try {
      await api.createNote(note, personId);
      discardNote(note.id);
      sent += 1;
    } catch (error) {
      const away =
        isPcAway(error) ||
        (error instanceof ApiRequestError && (error.status === 401 || error.status >= 500));
      if (away) {
        save(queuedNotes().map(({ fresh: _fresh, ...q }) => q));
        break;
      }
      const reason = error instanceof Error ? error.message : String(error);
      save(
        queuedNotes().map((q) => (q.note.id === note.id ? { personId, note, refused: reason } : q)),
      );
    }
  }
  return sent;
}

function subscribe(listener: () => void): () => void {
  // "storage" tells about changes made by another tab.
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function useQueuedNotes(): readonly QueuedNote[] {
  return useSyncExternalStore(subscribe, queuedNotes);
}

/**
 * Tries to send when the app opens, when the PC answers again (`pcAnswers`), when
 * the app comes back to the screen or gets a network, and every 20 s.
 */
export function useQueueSync(pcAnswers: boolean): void {
  const client = useQueryClient();
  const waiting = useQueuedNotes().some((q) => !q.refused);

  useEffect(() => {
    if (!waiting) return;
    const attempt = () => {
      if (document.visibilityState === 'hidden') return;
      void flushQueue().then((sent) => {
        if (sent > 0) void client.invalidateQueries({ queryKey: queryKeys.workNotes });
      });
    };
    attempt();
    const timer = window.setInterval(attempt, RETRY_MS);
    window.addEventListener('online', attempt);
    document.addEventListener('visibilitychange', attempt);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', attempt);
      document.removeEventListener('visibilitychange', attempt);
    };
  }, [waiting, pcAnswers, client]);
}
