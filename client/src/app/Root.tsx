/**
 * Top of every screen: loads the app state, keeps the theme in sync with the
 * saved settings and sends you to the onboarding until it is done.
 */
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ShortcutsProvider } from './shortcuts.tsx';
import { Clapper, Wordmark } from '../components/brand/Brand.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Callout, Spinner } from '../components/ui/Card.tsx';
import { errorMessage, useAppState } from '../lib/api.ts';
import { applyAppearance } from '../lib/preferences.ts';
import type { Settings } from '../../../shared/schemas/profile.ts';

function useAppearanceSync(settings: Settings | undefined) {
  const theme = settings?.theme;
  const motion = settings?.motion;
  const sound = settings?.sound;

  useEffect(() => {
    if (!theme || !motion || sound === undefined) return;
    applyAppearance({ theme, motion, sound });
    if (theme !== 'system') return;
    // "Seguir o sistema": react when Windows switches between light and dark.
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    const onChange = () => applyAppearance({ theme, motion, sound });
    media?.addEventListener('change', onChange);
    return () => media?.removeEventListener('change', onChange);
  }, [theme, motion, sound]);
}

export function Root() {
  const state = useAppState();
  const { pathname } = useLocation();
  useAppearanceSync(state.data?.settings);

  if (state.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label="Abrindo o Larnape…" />
      </div>
    );
  }

  if (state.isError) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 p-6">
        <Wordmark />
        <Clapper size={80} />
        <h1 className="text-2xl font-bold">O servidor local não respondeu</h1>
        <Callout tone="danger" role="alert">
          {errorMessage(state.error)}
        </Callout>
        <p className="text-muted">
          Se você abriu o app pelo <code className="font-mono">iniciar-larnape.cmd</code>, confira
          se a janela do servidor continua aberta. Em desenvolvimento, rode{' '}
          <code className="font-mono">npm run dev</code>.
        </p>
        <div>
          <Button variant="primary" icon="refresh" onClick={() => void state.refetch()}>
            Tentar de novo
          </Button>
        </div>
      </main>
    );
  }

  if (!state.data.onboarded && pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <ShortcutsProvider>
      <Outlet />
    </ShortcutsProvider>
  );
}
