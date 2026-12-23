/**
 * A form that is still being written, kept in this tab (sessionStorage) for the
 * person who is writing: a reload or a visit to the other tab of the Trabalho
 * does not lose it, and closing the browser tab erases it.
 */
import { useState } from 'react';
import { useActivePerson } from '../../lib/api.ts';

/** Only the fields this form knows, and only with the right type. */
function read<T extends object>(key: string, empty: T): T {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (typeof stored !== 'object' || stored === null) return empty;
    const fields = stored as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(empty).map(([name, blank]) => [
        name,
        typeof fields[name] === typeof blank ? fields[name] : blank,
      ]),
    ) as T;
  } catch {
    return empty;
  }
}

function write<T extends object>(key: string, value: T, empty: T): void {
  try {
    const text = JSON.stringify(value);
    if (text === JSON.stringify(empty)) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, text);
  } catch {
    // Without storage the draft lasts while the page is open.
  }
}

/**
 * The draft, how to change it, and how to clear what was sent. Clearing leaves
 * alone anything typed after the sending, and works after leaving the page.
 */
export function useStoredDraft<T extends object>(name: string, empty: T) {
  const key = `larnape:draft:${name}:${useActivePerson()?.id ?? 0}`;
  const [draft, setDraft] = useState(() => read(key, empty));
  function change(next: T) {
    setDraft(next);
    write(key, next, empty);
  }
  function clearSent(sent: T) {
    setDraft((now) => (now === sent ? empty : now));
    if (JSON.stringify(read(key, empty)) === JSON.stringify(sent)) write(key, empty, empty);
  }
  return [draft, change, clearSent] as const;
}
