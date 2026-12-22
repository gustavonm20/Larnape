/**
 * What a phone sees before it is paired (docs/adr/0022): type the 6-digit code
 * shown on the PC and give this device a name. Nothing of anyone's data is on
 * this screen, because the server has not handed over any.
 */
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Wordmark } from '../../components/brand/Brand.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { TextField } from '../../components/ui/Field.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';

export function PairingPage() {
  usePageTitle('Parear este aparelho');
  const { t } = useI18n();
  const client = useQueryClient();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ code?: string; name?: string }>({});
  const pair = useMutation({
    mutationFn: api.pair,
    onSuccess: () => client.resetQueries(),
    onError: () => setCode(''),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = {
      ...(/^\d{6}$/.test(code) ? {} : { code: t('O código tem 6 números.') }),
      ...(name.trim() ? {} : { name: t('Dê um nome a este aparelho.') }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) pair.mutate({ code, name: name.trim() });
  }

  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-6 p-6">
      <Wordmark />
      <div className="space-y-3">
        <h1 className="text-3xl">{t('Parear este aparelho')}</h1>
        <p className="text-muted">
          {t(
            'No computador, abra o Larnape em Configurações, seção “Celular”, e gere um código. Ele vale por 10 minutos.',
          )}
        </p>
      </div>
      <form onSubmit={submit} noValidate className="space-y-5">
        <TextField
          label={t('Código de 6 números')}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          error={errors.code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <TextField
          label={t('Nome deste aparelho')}
          value={name}
          maxLength={60}
          autoComplete="off"
          hint={t('Para reconhecê-lo na lista do computador. Por exemplo: Meu celular.')}
          error={errors.name}
          onChange={(e) => setName(e.target.value)}
        />
        {pair.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(pair.error, t)}
          </Callout>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={pair.isPending}
        >
          {pair.isPending ? t('Pareando…') : t('Parear')}
        </Button>
      </form>
    </main>
  );
}
