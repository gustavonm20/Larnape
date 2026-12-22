/**
 * Estudo | Trabalho (docs/ideias/modo-trabalho.md §3). The mode is remembered
 * per device, in localStorage: the phone can open straight into the Trabalho
 * and the PC into the Estudo.
 *
 * The address also says which mode you are in: a /trabalho page is the Trabalho,
 * a study page is the Estudo, and the pages both modes share (Configurações)
 * keep the mode you came from.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';

export type AppMode = 'study' | 'work';

const STORAGE_KEY = 'larnape:mode';

/** Pages that belong to both modes. */
const SHARED_PATHS = ['/', '/configuracoes', '/styleguide'];

export const WORK_HOME = '/trabalho';

export function isWorkPath(pathname: string): boolean {
  return pathname === WORK_HOME || pathname.startsWith(`${WORK_HOME}/`);
}

export function storedMode(): AppMode {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'work' ? 'work' : 'study';
  } catch {
    return 'study';
  }
}

function rememberMode(mode: AppMode): void {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Without storage the mode lasts until the page closes.
  }
}

/** The mode an address asks for; shared pages keep the current one. */
function modeForPath(pathname: string, current: AppMode): AppMode {
  if (isWorkPath(pathname)) return 'work';
  if (SHARED_PATHS.includes(pathname)) return current;
  return 'study';
}

interface ModeContextValue {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
}

const ModeContext = createContext<ModeContextValue>({ mode: 'study', setMode: () => {} });

export function useMode(): ModeContextValue {
  return useContext(ModeContext);
}

export function ModeProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [mode, setMode] = useState<AppMode>(() => modeForPath(pathname, storedMode()));
  const [seenPath, setSeenPath] = useState(pathname);

  // Only a new address changes the mode on its own: right after the switch is
  // used, the old page may still be on screen for a moment.
  if (pathname !== seenPath) {
    setSeenPath(pathname);
    const wanted = modeForPath(pathname, mode);
    if (wanted !== mode) setMode(wanted);
  }

  useEffect(() => rememberMode(mode), [mode]);

  return <ModeContext.Provider value={{ mode, setMode }}>{children}</ModeContext.Provider>;
}
