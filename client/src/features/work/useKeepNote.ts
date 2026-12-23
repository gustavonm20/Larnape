/**
 * Keeps a quick note: first in the queue of this device (queue.ts), then on the
 * PC. Shared by the quick note dialog and by the Anotações page.
 */
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../../lib/api.ts';
import { getActivePerson } from '../../lib/person.ts';
import { quickNoteInput } from './hooks.ts';
import { enqueueNote, flushQueue, queuedNotes } from './queue.ts';

/** Where the last note is: on its way, on the PC, only on this device, or refused by it. */
export type KeptState = 'no' | 'sending' | 'pc' | 'device' | 'failed';

const NOTICE_MS = 8_000;

export function useKeepNote() {
  const client = useQueryClient();
  const [state, setState] = useState<KeptState>('no');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  /** False when this device could not keep it: the text must stay on screen. */
  function keep(text: string): boolean {
    const note = quickNoteInput(text);
    const person = getActivePerson();
    clearTimeout(timer.current);
    if (person === null || !enqueueNote(person, note)) {
      setState('failed');
      return false;
    }
    setState('sending');
    void flushQueue().then((sent) => {
      if (sent > 0) void client.invalidateQueries({ queryKey: queryKeys.workNotes });
      setState(queuedNotes().some((q) => q.note.id === note.id) ? 'device' : 'pc');
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setState('no'), NOTICE_MS);
    });
    return true;
  }

  return { state, keep, reset: () => setState('no') };
}
