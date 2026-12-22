/**
 * "2 notas aguardando envio": the quick notes that are still only on this
 * device (queue.ts), with a way to send them now. A note the PC refused shows
 * the reason and its text, so it can be copied or discarded by whoever wrote it.
 */
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { queryKeys } from '../../lib/api.ts';
import { getActivePerson } from '../../lib/person.ts';
import type { AppState } from '../../../../shared/schemas/api.ts';
import { discardNote, flushQueue, useQueuedNotes } from './queue.ts';

export function WaitingNotes() {
  const { t } = useI18n();
  const client = useQueryClient();
  const person = getActivePerson();
  // Someone removed on the PC cannot open their notes anymore: whoever is here sees
  // them. Read from the cache, without asking the server from this component.
  const people = client.getQueryData<AppState>(queryKeys.state)?.people;
  const notes = useQueuedNotes().filter(
    (q) =>
      !q.fresh &&
      (q.personId === person || (people !== undefined && !people.some((p) => p.id === q.personId))),
  );
  const [sending, setSending] = useState(false);
  if (notes.length === 0) return null;
  const refused = notes.filter((q) => q.refused);

  async function sendNow() {
    setSending(true);
    const sent = await flushQueue(true);
    setSending(false);
    if (sent > 0) void client.invalidateQueries({ queryKey: queryKeys.workNotes });
  }

  return (
    <section
      aria-label={t('Notas aguardando envio')}
      className="space-y-3 rounded-[var(--radius-card)] border border-line-strong p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="min-w-0 flex-1 basis-56 text-sm">
          <strong className="block">
            {notes.length === 1
              ? t('1 nota aguardando envio')
              : t('{n} notas aguardando envio', { n: notes.length })}
          </strong>
          <span className="text-muted">{t('Só neste aparelho, até o computador responder.')}</span>
        </p>
        <Button size="sm" icon="refresh" disabled={sending} onClick={() => void sendNow()}>
          {sending ? t('Enviando…') : t('Enviar agora')}
        </Button>
      </div>
      {refused.length > 0 && (
        <ul className="space-y-3 border-t border-line pt-3">
          {refused.map(({ note, refused: reason }) => (
            <li key={note.id} className="space-y-2 text-sm">
              <p className="font-bold text-danger">
                {t('O computador não aceitou esta nota: {reason}', { reason: t(reason ?? '') })}
              </p>
              <p className="break-words whitespace-pre-wrap">
                {[note.title, note.body].filter(Boolean).join('\n')}
              </p>
              <Button size="sm" variant="danger" onClick={() => discardNote(note.id)}>
                {t('Descartar esta nota')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
