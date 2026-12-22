/** What protects the text of a note or ticket being edited: see useDraft.ts. */
import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { useI18n } from '../../i18n/index.tsx';

/** Asks before leaving the page with changes that were not saved. */
export function LeaveGuard({ dirty }: { dirty: boolean }) {
  const { t } = useI18n();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  );

  // Closing the tab: the browser shows its own question.
  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [dirty]);

  return (
    <Dialog
      open={blocker.state === 'blocked'}
      onOpenChange={(open) => !open && blocker.reset?.()}
      title={t('Sair sem salvar?')}
      description={t('O que você mudou aqui ainda não foi salvo.')}
    >
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="danger" onClick={() => blocker.proceed?.()}>
          {t('Sair sem salvar')}
        </Button>
        <Button variant="primary" onClick={() => blocker.reset?.()}>
          {t('Continuar editando')}
        </Button>
      </div>
    </Dialog>
  );
}

export interface FieldConflict {
  key: string;
  label: string;
  other: string;
}

/** The texts another device saved in fields that are being edited here. */
export function Conflicts({
  items,
  onTake,
}: {
  items: FieldConflict[];
  onTake: (key: string) => void;
}) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <Callout tone="danger" role="alert" title={t('Isto também mudou em outro aparelho')}>
      <p>{t('O seu texto continua no formulário. Se você salvar, ele fica no lugar deste:')}</p>
      <ul className="mt-3 space-y-4">
        {items.map(({ key, label, other }) => (
          <li key={key} className="space-y-2">
            <p className="font-bold">{label}</p>
            <p className="max-h-48 overflow-y-auto rounded-[12px] border border-line bg-sunken p-3 break-words whitespace-pre-wrap">
              {other || t('(vazio)')}
            </p>
            <Button size="sm" onClick={() => onTake(key)}>
              {t('Usar esta versão: {field}', { field: label })}
            </Button>
          </li>
        ))}
      </ul>
    </Callout>
  );
}
