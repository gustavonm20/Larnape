/**
 * The open tickets under the quick form: room, title, status and "Resolver" in one
 * tap. A resolved row stays in its place for a few seconds with "Desfazer", so the
 * list does not jump under the finger and a wrong tap costs nothing.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { DayBreak, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage } from '../../lib/api.ts';
import { OPEN_STATUSES, WAITING_STATUSES } from '../../../../shared/domain/work.ts';
import type { TicketSummary } from '../../../../shared/schemas/work.ts';
import { useTicketStatus, useTickets } from './hooks.ts';
import { STATUS_LABELS, priorityTone, priorityWord } from './labels.ts';
import { COMPACT_ROW, ROW_LINK, TicketFacts } from './parts.tsx';

/** How long "Desfazer" stays. After that, the status changes in the ticket itself. */
const UNDO_MS = 8_000;

/** The most urgent first, then the newest: resolving and undoing do not change the place. */
const byPriority = (a: TicketSummary, b: TicketSummary) =>
  a.priority - b.priority || b.createdAt.localeCompare(a.createdAt) || b.id - a.id;

export function OpenTickets() {
  const { t } = useI18n();
  const tickets = useTickets();
  const status = useTicketStatus();
  /** The tickets resolved just now, as they were before. */
  const [resolved, setResolved] = useState<readonly TicketSummary[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<unknown>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const busy = useRef(new Set<number>());
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  const drop = (id: number) => setResolved((list) => list.filter((ticket) => ticket.id !== id));

  function dropLater(id: number) {
    clearTimeout(timers.current.get(id));
    timers.current.set(
      id,
      setTimeout(() => {
        // The button in focus goes away with its row: the focus stays in the list.
        const focused = document.activeElement?.getAttribute('data-ticket-action');
        if (focused === String(id)) sectionRef.current?.focus({ preventScroll: true });
        drop(id);
      }, UNDO_MS),
    );
  }

  /** Runs one change at a time for each ticket; an error leaves the row as it was. */
  function change(ticket: TicketSummary, to: TicketSummary['status'], done: () => void) {
    if (busy.current.has(ticket.id)) return;
    busy.current.add(ticket.id);
    setError(null);
    status
      .mutateAsync({ id: ticket.id, status: to })
      .then(done, setError)
      .finally(() => busy.current.delete(ticket.id));
  }

  function resolve(ticket: TicketSummary) {
    change(ticket, 'resolved', () => {
      setResolved((list) => [...list.filter((other) => other.id !== ticket.id), ticket]);
      setNotice(t('Chamado resolvido: {title}', { title: ticket.title }));
      dropLater(ticket.id);
    });
  }

  function undo(ticket: TicketSummary) {
    change(ticket, ticket.status, () => {
      clearTimeout(timers.current.get(ticket.id));
      drop(ticket.id);
      setNotice(t('Chamado aberto de novo: {title}', { title: ticket.title }));
    });
  }

  const justResolved = new Set(resolved.map((ticket) => ticket.id));
  const rows = [
    ...(tickets.data ?? []).filter(
      (ticket) => OPEN_STATUSES.includes(ticket.status) && !justResolved.has(ticket.id),
    ),
    ...resolved,
  ].sort(byPriority);

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="chamados-abertos"
      className="space-y-4 outline-none"
    >
      <DayBreak as="h2" id="chamados-abertos">
        {t('Chamados abertos')}
      </DayBreak>
      <p role="status" className="sr-only">
        {notice}
      </p>
      {error !== null && (
        <Callout tone="danger" role="alert" title={t('O status não mudou')}>
          {errorMessage(error, t)}
        </Callout>
      )}
      {tickets.isPending ? (
        <Spinner />
      ) : tickets.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(tickets.error, t)}
        </Callout>
      ) : rows.length === 0 ? (
        <p className="text-muted">{t('Nenhum chamado aberto.')}</p>
      ) : (
        <ul className="grid gap-2">
          {rows.map((ticket) => (
            <OpenTicket
              key={ticket.id}
              ticket={ticket}
              resolved={justResolved.has(ticket.id)}
              onAction={justResolved.has(ticket.id) ? undo : resolve}
            />
          ))}
        </ul>
      )}
      <p>
        <Link to="/trabalho/chamados" className="inline-flex min-h-11 items-center font-bold">
          {t('Ver todos os chamados')}
        </Link>
      </p>
    </section>
  );
}

function OpenTicket({
  ticket,
  resolved,
  onAction,
}: {
  ticket: TicketSummary;
  resolved: boolean;
  onAction: (ticket: TicketSummary) => void;
}) {
  const { t } = useI18n();
  const { title } = ticket;
  // Only what is above normal gets a color, always with its word.
  const high = ticket.priority <= 2;
  return (
    <Strip
      as="li"
      tone={high ? priorityTone(ticket.priority) : 'plain'}
      quiet={resolved}
      pending={WAITING_STATUSES.includes(ticket.status)}
      className={COMPACT_ROW}
      title={
        <Link to={`/trabalho/chamados/${ticket.id}`} className={ROW_LINK}>
          {title}
        </Link>
      }
      detail={
        <TicketFacts
          room={ticket.room}
          facts={[
            resolved ? t('Resolvido') : t(STATUS_LABELS[ticket.status]),
            high && t('Prioridade {word}', { word: priorityWord(ticket.priority, t) }),
          ]}
        />
      }
      aside={
        // The same button in both states, so the focus stays on it.
        <Button
          size="sm"
          className="relative"
          data-ticket-action={ticket.id}
          aria-label={
            resolved ? t('Desfazer: {title}', { title }) : t('Resolver: {title}', { title })
          }
          onClick={(event) => {
            // The second click of a double click is not an "undo".
            if (event.detail < 2) onAction(ticket);
          }}
        >
          {resolved ? t('Desfazer') : t('Resolver')}
        </Button>
      }
    />
  );
}
