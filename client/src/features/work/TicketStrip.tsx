/**
 * A ticket as a row (idea §5 and v8). The room comes first, because that is where
 * you have to go. The chip color says the priority, always with its word next to
 * it. Tickets waiting on someone else have the dashed edge.
 */
import { Link } from 'react-router';
import { Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { WAITING_STATUSES } from '../../../../shared/domain/work.ts';
import type { TicketSummary } from '../../../../shared/schemas/work.ts';
import { STATUS_LABELS, TYPE_LABELS, priorityTone, priorityWord } from './labels.ts';
import { StatusBadge, TicketFacts } from './parts.tsx';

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
      detail={
        <TicketFacts
          room={ticket.room}
          facts={[
            t('Prioridade {word}', { word: priorityWord(ticket.priority, t) }),
            ticket.category && t(ticket.category),
            t(TYPE_LABELS[ticket.type]),
          ]}
        />
      }
      aside={<StatusBadge label={t(STATUS_LABELS[ticket.status])} waiting={waiting} />}
    />
  );
}
