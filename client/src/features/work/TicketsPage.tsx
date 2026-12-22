/**
 * Chamados (idea §5 and v8): each ticket is a row with a chip. The chip color
 * says the priority, always with its word next to it; the category and the
 * status are text. Tickets waiting on someone else have the dashed edge.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { DayBreak, PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage } from '../../lib/api.ts';
import { OPEN_STATUSES, WAITING_STATUSES } from '../../../../shared/domain/work.ts';
import type { TicketSummary } from '../../../../shared/schemas/work.ts';
import { useTickets } from './hooks.ts';
import { STATUS_LABELS, TYPE_LABELS, priorityTone, priorityWord } from './labels.ts';
import { NewTicketDialog, StatusBadge, useWorkTitle, type TicketDraft } from './parts.tsx';

export function TicketStrip({ ticket }: { ticket: TicketSummary }) {
  const { t } = useI18n();
  const waiting = WAITING_STATUSES.includes(ticket.status);
  return (
    <Strip
      as="li"
      tone={priorityTone(ticket.priority)}
      lead={ticket.priority}
      pending={waiting}
      title={
        <Link
          to={`/trabalho/chamados/${ticket.id}`}
          className="inline-flex min-h-11 items-center break-words"
        >
          {ticket.title}
        </Link>
      }
      detail={[
        t('Prioridade {word}', { word: priorityWord(ticket.priority, t) }),
        ticket.category ? t(ticket.category) : t('Sem categoria'),
        t(TYPE_LABELS[ticket.type]),
      ].join(' · ')}
      aside={<StatusBadge label={t(STATUS_LABELS[ticket.status])} waiting={waiting} />}
    />
  );
}

const EMPTY_DRAFT: TicketDraft = { title: '', description: '' };

export function TicketsPage() {
  useWorkTitle('Chamados');
  const { t } = useI18n();
  const tickets = useTickets();
  const [creating, setCreating] = useState(false);

  const all = tickets.data ?? [];
  const open = all
    .filter((ticket) => OPEN_STATUSES.includes(ticket.status))
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));
  const done = all
    .filter((ticket) => !OPEN_STATUSES.includes(ticket.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-10">
      <PageHeader
        title={t('Chamados')}
        lead={t(
          'O que você atende e as suas tarefas, com prioridade por impacto e urgência. O texto pronto para colar no sistema da empresa fica em cada chamado.',
        )}
      >
        <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
          {t('Novo chamado')}
        </Button>
      </PageHeader>

      {tickets.isPending ? (
        <Spinner />
      ) : tickets.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(tickets.error, t)}
        </Callout>
      ) : all.length === 0 ? (
        <Callout title={t('Nenhum chamado ainda')}>
          {t('Crie um aqui ou a partir de uma anotação, inteira ou só de um trecho.')}
        </Callout>
      ) : (
        <>
          <section aria-labelledby="abertos" className="space-y-4">
            <DayBreak as="h2" id="abertos">
              {t('Abertos ({n})', { n: open.length })}
            </DayBreak>
            {open.length === 0 ? (
              <p className="text-muted">{t('Nenhum chamado aberto.')}</p>
            ) : (
              <ol className="grid gap-2">
                {open.map((ticket) => (
                  <TicketStrip key={ticket.id} ticket={ticket} />
                ))}
              </ol>
            )}
          </section>
          {done.length > 0 && (
            <section aria-labelledby="encerrados" className="space-y-4">
              <DayBreak as="h2" id="encerrados">
                {t('Resolvidos e fechados ({n})', { n: done.length })}
              </DayBreak>
              <ol className="grid gap-2">
                {done.map((ticket) => (
                  <TicketStrip key={ticket.id} ticket={ticket} />
                ))}
              </ol>
            </section>
          )}
        </>
      )}

      <NewTicketDialog draft={EMPTY_DRAFT} open={creating} onOpenChange={setCreating} />
    </div>
  );
}
