/**
 * Configurações → Celular, on the PC: make a pairing code, see the paired
 * phones and unpair any of them at once (docs/adr/0022).
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys } from '../../lib/api.ts';
import { localDay } from '../../../../shared/domain/calendar.ts';
import type { DeviceView } from '../../../../shared/schemas/api.ts';

export function DevicesPanel() {
  const { t, date, language } = useI18n();
  const client = useQueryClient();
  /** How many phones there were when the code was made: one more means it worked. */
  const [before, setBefore] = useState<number | null>(null);
  const [removing, setRemoving] = useState<DeviceView | null>(null);
  const makeCode = useMutation({ mutationFn: api.newPairingCode });
  const devices = useQuery({
    queryKey: queryKeys.devices,
    queryFn: api.devices,
    staleTime: 0,
    refetchInterval: before === null ? false : 3_000,
  });
  const revoke = useMutation({
    mutationFn: api.revokeDevice,
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.devices }),
    onSettled: () => setRemoving(null),
  });

  const list = devices.data ?? [];
  const paired = before !== null && list.length > before;
  const code = before !== null && !paired ? makeCode.data : undefined;

  function newCode() {
    setBefore(null);
    makeCode.mutate(undefined, { onSuccess: () => setBefore(list.length) });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Button icon="plus" disabled={makeCode.isPending || !devices.data} onClick={newCode}>
          {t('Gerar código de pareamento')}
        </Button>
        {makeCode.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(makeCode.error, t)}
          </Callout>
        )}
        <div role="status">
          {code && (
            <div className="space-y-1">
              <p className="font-display text-4xl tracking-widest tabular-nums">{code.code}</p>
              <p className="text-sm text-muted">
                {t('Digite no celular até as {time}. O código vale uma vez só.', {
                  time: new Date(code.expiresAt).toLocaleTimeString(
                    language === 'en' ? 'en-GB' : 'pt-BR',
                    {
                      hour: '2-digit',
                      minute: '2-digit',
                    },
                  ),
                })}
              </p>
            </div>
          )}
          {paired && (
            <Callout tone="success">
              {t('{name} foi pareado.', { name: list[0]?.name ?? '' })}
            </Callout>
          )}
        </div>
      </div>

      {devices.isPending ? (
        <Spinner />
      ) : devices.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(devices.error, t)}
        </Callout>
      ) : list.length === 0 ? (
        <p className="text-muted">{t('Nenhum celular pareado.')}</p>
      ) : (
        <ul aria-label={t('Celulares pareados')} className="divide-y divide-line">
          {list.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-bold break-words">{device.name}</p>
                <p className="text-sm text-muted">
                  {t('Pareado em {date}.', { date: date(localDay(new Date(device.createdAt))) })}{' '}
                  {device.lastSeenAt &&
                    t('Último acesso em {date}.', {
                      date: date(localDay(new Date(device.lastSeenAt))),
                    })}
                </p>
              </div>
              <Button size="sm" variant="danger" onClick={() => setRemoving(device)}>
                {t('Desparear')}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {revoke.isError && (
        <Callout tone="danger" role="alert">
          {errorMessage(revoke.error, t)}
        </Callout>
      )}

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t('Desparear {name}?', { name: removing?.name ?? '' })}
        description={t(
          'Ele perde o acesso na hora. Notas rápidas que ainda estejam só nele continuam lá e vão quando for pareado de novo.',
        )}
      >
        <div className="flex flex-wrap justify-end gap-3">
          <Button onClick={() => setRemoving(null)}>{t('Cancelar')}</Button>
          <Button
            variant="danger"
            disabled={revoke.isPending}
            onClick={() => removing && revoke.mutate(removing.id)}
          >
            {t('Desparear')}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
