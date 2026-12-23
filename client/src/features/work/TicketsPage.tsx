/** Every ticket (idea §5): the open ones by priority, then the ones already closed. */
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { DayBreak, PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage } from '../../lib/api.ts';
import { OPEN_STATUSES } from '../../../../shared/domain/work.ts';
import { useTickets } from './hooks.ts';
import { useWorkTitle } from './parts.tsx';
import { TicketStrip } from './TicketStrip.tsx';
import { WorkTabs } from './WorkTabs.tsx';

export function TicketsPage() {
  useWorkTitle('Chamados');
  const { t } = useI18n();
  const tickets = useTickets();

  const all = tickets.data ?? [];
  const open = all
    .filter((ticket) => OPEN_STATUSES.includes(ticket.status))
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));
  const done = all
    .filter((ticket) => !OPEN_STATUSES.includes(ticket.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="space-y-10">
      <WorkTabs />
      <PageHeader
        title={t('Chamados')}
        lead={t(
          'O que você atende e as suas tarefas, com prioridade por impacto e urgência. O texto pronto para colar no sistema da empresa fica em cada chamado.',
        )}
      />

      {tickets.isPending ? (
        <Spinner />
      ) : tickets.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(tickets.error, t)}
        </Callout>
      ) : all.length === 0 ? (
        <Callout title={t('Nenhum chamado ainda')}>
          {t(
            'Crie um na aba Criar chamado ou a partir de uma anotação, inteira ou só de um trecho.',
          )}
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
    </div>
  );
}
