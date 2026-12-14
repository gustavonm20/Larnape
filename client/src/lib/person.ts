/**
 * Who is studying on this device. Kept in localStorage, so a phone and a PC can
 * each open straight into a different person (docs/adr/0011).
 */
import type { QueryClient } from '@tanstack/react-query';

const STORAGE_KEY = 'larnape:person';

/**
 * Changes who is studying on this device. Cached data of the previous person is
 * dropped and the app state is reloaded in place, so the screen does not go
 * blank (and pages being left are not mounted again).
 */
export async function switchPerson(client: QueryClient, id: number | null): Promise<void> {
  setActivePerson(id);
  client.removeQueries({
    predicate: (query) => query.queryKey[0] !== 'state' && query.queryKey[0] !== 'health',
  });
  await client.refetchQueries({ queryKey: ['state'] });
}

export function getActivePerson(): number | null {
  try {
    const value = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function setActivePerson(id: number | null): void {
  try {
    if (id === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, String(id));
  } catch {
    // Storage can be blocked: with a single person the server still knows who it is.
  }
}
