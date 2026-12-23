/**
 * Copies the clean text of a ticket, to paste into the company's system. When the
 * browser refuses, the text is there to select by hand.
 */
import { useState } from 'react';
import { Button, type ButtonProps } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { TextAreaField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import type { TicketView } from '../../../../shared/schemas/work.ts';
import { ticketText } from './ticketText.ts';

export function CopyTicketText({
  ticket,
  label,
  size,
}: {
  ticket: TicketView;
  label: string;
  size?: ButtonProps['size'];
}) {
  const { t } = useI18n();
  const [state, setState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const text = ticketText(ticket, t);

  function copy() {
    if (!navigator.clipboard?.writeText) {
      setState('manual');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => setState('copied'),
      () => setState('manual'),
    );
  }

  return (
    <>
      <Button icon="copy" size={size} onClick={copy}>
        {label}
      </Button>
      <p role="status" className="text-sm font-bold">
        {state === 'copied' && (
          <span className="inline-flex items-center gap-1">
            <Icon name="check" size={18} /> {t('Copiado')}
          </span>
        )}
      </p>
      {state === 'manual' && (
        <div className="basis-full space-y-2">
          <Callout tone="info">
            {t('O navegador não deixou copiar. Selecione o texto abaixo e copie à mão.')}
          </Callout>
          <TextAreaField
            label={t('Texto do chamado')}
            readOnly
            rows={10}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono"
          />
        </div>
      )}
    </>
  );
}
