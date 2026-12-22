/**
 * What an already paired phone shows when it opens and the PC does not answer
 * (off, asleep, or Tailscale disconnected). A quick note still works: it waits
 * on the phone and goes by itself later (docs/adr/0022).
 */
import { useEffect, useEffectEvent } from 'react';
import { Wordmark } from '../../components/brand/Brand.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { useServerHealth } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { QuickNoteProvider, useOpenQuickNote } from '../work/QuickNote.tsx';
import { WaitingNotes } from '../work/WaitingNotes.tsx';

interface Props {
  trying: boolean;
  onRetry: () => void;
}

export function PcAwayPage(props: Props) {
  return (
    <QuickNoteProvider shortcut={false}>
      <Content {...props} />
    </QuickNoteProvider>
  );
}

function Content({ trying, onRetry }: Props) {
  usePageTitle('O computador não respondeu');
  const { t } = useI18n();
  const openQuickNote = useOpenQuickNote();
  // Asks every 20 s. The state is asked by Root: reading it here would start it again.
  const back = useServerHealth().isSuccess;

  // The PC answered again: open the app without asking for another tap.
  const retry = useEffectEvent(onRetry);
  useEffect(() => {
    if (back) retry();
  }, [back]);

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 p-6">
      <Wordmark />
      <div className="space-y-3">
        <h1 className="text-3xl">{t('O computador não respondeu')}</h1>
        <p className="text-muted">
          {t(
            'Confira se ele está ligado com o Larnape aberto e se o Tailscale está conectado aqui. Enquanto isso, dá para anotar.',
          )}
        </p>
      </div>
      <Button variant="primary" size="lg" icon="plus" className="w-full" onClick={openQuickNote}>
        {t('Nota rápida')}
      </Button>
      <WaitingNotes />
      <Button icon="refresh" disabled={trying} onClick={onRetry}>
        {trying ? t('Tentando…') : t('Tentar de novo')}
      </Button>
    </main>
  );
}
