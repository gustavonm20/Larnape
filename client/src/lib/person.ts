/**
 * Who is studying on this device. Kept in localStorage, so a phone and a PC can
 * each open straight into a different person (docs/adr/0011).
 */
const STORAGE_KEY = 'larnape:person';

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
