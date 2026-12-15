/**
 * Top of every screen: loads the app state, keeps the appearance in sync with
 * the active person's settings, and decides where to go:
 * - nobody yet → the onboarding;
 * - several people and none chosen on this device → "Pessoas";
 * - otherwise → the page you asked for.
 * It also warns when the local server stops answering, before any work is lost.
 */
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ShortcutsProvider } from './shortcuts.tsx';
import { Clapper, Wordmark } from '../components/brand/Brand.tsx';
import { Button } from '../components/ui/Button.tsx';
import { Callout, Spinner } from '../components/ui/Card.tsx';
import { errorMessage, useAppState, useServerHealth } from '../lib/api.ts';
import { getActivePerson, setActivePerson } from '../lib/person.ts';
import { applyAppearance } from '../lib/preferences.ts';
import { I18nProvider, useDeviceLanguage, useI18n } from '../i18n/index.tsx';
import type { Settings } from '../../../shared/schemas/profile.ts';

function useAppearanceSync(settings: Settings | undefined) {
  const theme = settings?.theme;
  const motion = settings?.motion;
  const sound = settings?.sound;
  const textSize = settings?.textSize;

  useEffect(() => {
    if (!theme || !motion || sound === undefined || !textSize) return;
    applyAppearance({ theme, motion, sound, textSize });
    if (theme !== 'system') return;
    // "Seguir o sistema": react when the system switches between light and dark.
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    const onChange = () => applyAppearance({ theme, motion, sound, textSize });
    media?.addEventListener('change', onChange);
    return () => media?.removeEventListener('change', onChange);
  }, [theme, motion, sound, textSize]);
}

/** Remembers on this device the person the server picked (when there is only one). */
function useRememberPerson(id: number | undefined) {
  useEffect(() => {
    if (id !== undefined && getActivePerson() !== id) setActivePerson(id);
  }, [id]);
}

/** A warning that stays on top while the server is down, with a way to try again. */
function ServerStatusBanner() {
  const health = useServerHealth();
  const client = useQueryClient();
  const { t } = useI18n();
  const wasDown = useRef(false);
  const down = health.isError;

  // When the server comes back, reload whatever failed while it was away.
  useEffect(() => {
    if (down) {
      wasDown.current = true;
      return;
    }
    if (wasDown.current && health.isSuccess) {
      wasDown.current = false;
      void client.refetchQueries({ predicate: (query) => query.state.status === 'error' });
    }
  }, [down, health.isSuccess, health.dataUpdatedAt, client]);

  if (!down) return null;
  return (
    <div className="sticky top-0 z-50 border-b border-danger bg-raised px-4 py-3">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div role="alert" className="min-w-0 flex-1 text-sm">
          <p className="font-bold text-text">{t('O servidor local parou de responder.')}</p>
          <p className="text-muted">
            {t(
              'O que você já preencheu continua aqui. Abra o {file} (ou confira se a janela dele continua aberta) e tente de novo.',
              { file: 'iniciar-larnape.cmd' },
            )}
          </p>
        </div>
        <Button
          size="sm"
          variant="primary"
          icon="refresh"
          disabled={health.isFetching}
          onClick={() => void health.refetch()}
        >
          {health.isFetching ? t('Tentando…') : t('Tentar de novo')}
        </Button>
      </div>
    </div>
  );
}

function RootContent() {
  // Read here, not received from Root: a navigation re-renders this component
  // alone, and a value passed down by Root could be one render behind the cache.
  const state = useAppState();
  const { pathname } = useLocation();
  const { t } = useI18n();

  if (state.isPending) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner label={t('Abrindo o Larnape…')} />
      </div>
    );
  }

  if (state.isError) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-6 p-6">
        <Wordmark />
        <Clapper size={80} />
        <h1 className="text-3xl">{t('O servidor local não respondeu')}</h1>
        <Callout tone="danger" role="alert">
          {errorMessage(state.error, t)}
        </Callout>
        <p className="text-muted">
          {t(
            'Se você abriu o app pelo {file}, confira se a janela do servidor continua aberta. Em desenvolvimento, rode {command}.',
            { file: 'iniciar-larnape.cmd', command: 'npm run dev' },
          )}
        </p>
        <div>
          <Button variant="primary" icon="refresh" onClick={() => void state.refetch()}>
            {t('Tentar de novo')}
          </Button>
        </div>
      </main>
    );
  }

  const { people, person } = state.data;
  if (people.length === 0 && pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  if (people.length > 0 && !person && pathname !== '/pessoas' && pathname !== '/onboarding') {
    return <Navigate to="/pessoas" replace />;
  }

  return (
    <ShortcutsProvider>
      <ServerStatusBanner />
      <Outlet />
    </ShortcutsProvider>
  );
}

export function Root() {
  const state = useAppState();
  const [deviceLanguage] = useDeviceLanguage();
  useAppearanceSync(state.data?.person?.settings);
  useRememberPerson(state.data?.person?.id);
  // The active person's language; before anyone exists, the one chosen on this device.
  const language = state.data?.person?.settings.language ?? deviceLanguage;

  return (
    <I18nProvider language={language}>
      <RootContent />
    </I18nProvider>
  );
}
