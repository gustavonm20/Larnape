/**
 * Criar chamado (docs/adr/0023), the home of the Trabalho: the form is open and
 * ready, with the room and what happened. Someone types this standing in a
 * corridor, so nothing else is asked. The second button saves the same ticket and
 * opens the complete one, with everything a bigger case needs.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout } from '../../components/ui/Card.tsx';
import { Switch } from '../../components/ui/Dialog.tsx';
import { TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, isPcAway } from '../../lib/api.ts';
import type { TicketView } from '../../../../shared/schemas/work.ts';
import { CopyTicketText } from './CopyTicketText.tsx';
import { sendingDone, sendingId, useCreateTicket } from './hooks.ts';
import { OpenTickets } from './OpenTickets.tsx';
import {
  RoomOptions,
  SensitiveHints,
  hasFinePointer,
  useFocusOnOpen,
  useWorkTitle,
} from './parts.tsx';
import { EMPTY_TICKET, isBlank, ticketFromForm, type QuickTicket } from './quickTicket.ts';
import { useStoredDraft } from './useStoredDraft.ts';
import { WaitingNotes } from './WaitingNotes.tsx';
import { WorkTabs } from './WorkTabs.tsx';

const ROOM_ID = 'chamado-sala';
const DESCRIPTION_ID = 'chamado-descricao';

const focusField = (id: string) => document.getElementById(id)?.focus();

export function NewTicketPage() {
  useWorkTitle('Chamados');
  const { t } = useI18n();
  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <h1 className="sr-only">{t('Criar chamado')}</h1>
        <WorkTabs />
        <QuickTicketForm />
        {/* Only when a note is still on this device: the app opens on this page. */}
        <WaitingNotes />
      </div>
      <OpenTickets />
    </div>
  );
}

function QuickTicketForm() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const create = useCreateTicket();
  const [form, setForm, clearSent] = useStoredDraft('ticket', EMPTY_TICKET);
  const [missing, setMissing] = useState(false);
  const [created, setCreated] = useState<TicketView | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  /** A second tap before the answer must not make a second ticket. */
  const sending = useRef(false);
  useFocusOnOpen(ROOM_ID);

  const set = (values: Partial<QuickTicket>) => {
    setForm({ ...form, ...values });
    setMissing(false);
  };

  function save(complete: boolean) {
    if (sending.current) return;
    if (isBlank(form)) {
      setMissing(true);
      focusField(ROOM_ID);
      return;
    }
    const input = ticketFromForm(form, t);
    sending.current = true;
    setCreated(null);
    create
      .mutateAsync({ ...input, clientId: sendingId('quick', input) })
      .then(
        (ticket) => {
          // Also when the page was left meanwhile: the draft is a ticket now.
          clearSent(form);
          sendingDone('quick');
          if (!formRef.current) return;
          if (complete) {
            void navigate(`/trabalho/chamados/${ticket.id}`);
            return;
          }
          setCreated(ticket);
          if (hasFinePointer()) focusField(ROOM_ID);
        },
        // The form stays as it was, and create.error says why.
        () => {},
      )
      .finally(() => {
        sending.current = false;
      });
  }

  function createOnCtrlEnter(event: KeyboardEvent) {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    save(false);
  }

  function onRoomKey(event: KeyboardEvent) {
    createOnCtrlEnter(event);
    if (event.key !== 'Enter' || event.defaultPrevented) return;
    // Enter after the room goes on to what happened, instead of creating half a ticket.
    event.preventDefault();
    focusField(DESCRIPTION_ID);
  }

  return (
    <div className="max-w-2xl space-y-5">
      <form
        ref={formRef}
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          save(false);
        }}
      >
        <TextField
          id={ROOM_ID}
          label={t('Sala')}
          list="salas-usadas"
          autoComplete="off"
          enterKeyHint="next"
          value={form.room}
          maxLength={120}
          error={
            missing ? t('Escreva a sala ou o que aconteceu. Um dos dois já basta.') : undefined
          }
          onChange={(e) => set({ room: e.target.value })}
          onKeyDown={onRoomKey}
          className="[&_input]:min-h-14 [&_input]:text-lg [&_input]:font-bold"
        />
        <RoomOptions id="salas-usadas" />
        <div className="space-y-1.5">
          <TextAreaField
            id={DESCRIPTION_ID}
            label={t('O que aconteceu?')}
            value={form.description}
            maxLength={10_000}
            onChange={(e) => set({ description: e.target.value })}
            onKeyDown={createOnCtrlEnter}
            className="[&_textarea]:field-sizing-content [&_textarea]:min-h-28 sm:[&_textarea]:min-h-36"
          />
          <SensitiveHints text={form.description} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
          <TextField
            label={t('Quem pediu')}
            optional
            autoComplete="off"
            value={form.requester}
            maxLength={120}
            onChange={(e) => set({ requester: e.target.value })}
            onKeyDown={createOnCtrlEnter}
          />
          <div className="sm:self-end sm:pb-0.5">
            <Switch
              checked={form.urgent}
              onCheckedChange={(urgent) => set({ urgent })}
              label={t('É urgente')}
              description={t('Sobe para o topo da lista.')}
            />
          </div>
        </div>

        {create.isError && (
          <Callout tone="danger" role="alert" title={t('O chamado não foi criado')}>
            {isPcAway(create.error)
              ? t(
                  'O computador não respondeu. O que você escreveu continua aqui. Se ele for demorar, guarde como anotação: ela fica neste aparelho e vai depois.',
                )
              : `${errorMessage(create.error, t)} ${t('O que você escreveu continua aqui.')}`}
          </Callout>
        )}

        <div className="space-y-3">
          <div className="grid gap-3 sm:flex sm:flex-wrap">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              icon="ticket"
              disabled={create.isPending}
            >
              {t('Criar chamado')}
            </Button>
            <Button
              size="lg"
              disabled={create.isPending}
              aria-describedby="sobre-o-completo"
              onClick={() => save(true)}
            >
              {t('Criar chamado completo')}
            </Button>
          </div>
          <p id="sobre-o-completo" className="text-sm text-muted">
            {t('O completo também cria e já abre prioridade, passos, solução e histórico.')}
          </p>
          <p className="hidden text-sm text-muted pointer-fine:block">
            {t('No teclado, Ctrl + Enter cria.')}
          </p>
        </div>
      </form>
      <CreatedTicket ticket={created} />
    </div>
  );
}

/** What was just created, with the two things people do next. */
function CreatedTicket({ ticket }: { ticket: TicketView | null }) {
  const { t } = useI18n();
  const boxRef = useRef<HTMLDivElement>(null);
  // On a phone the confirmation may be under the tab bar: bring it into view.
  useEffect(() => {
    if (ticket) boxRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [ticket]);

  return (
    <div
      ref={boxRef}
      className={
        ticket
          ? 'scroll-mb-28 space-y-3 rounded-[var(--radius-row)] border border-success bg-raised p-4 lg:scroll-mb-6'
          : undefined
      }
    >
      <div role="status">
        {ticket && (
          <p className="flex gap-3">
            <Icon name="check" className="mt-0.5 shrink-0 text-success" />
            <span className="min-w-0 break-words">
              <strong className="block">{t('Chamado criado')}</strong>
              {[ticket.room, ticket.title].filter(Boolean).join(' · ')}
            </span>
          </p>
        )}
      </div>
      {ticket && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-8">
          <Link
            to={`/trabalho/chamados/${ticket.id}`}
            className="inline-flex min-h-11 min-w-11 items-center font-bold"
          >
            {t('Abrir')}
          </Link>
          <CopyTicketText key={ticket.id} ticket={ticket} label={t('Copiar texto')} size="sm" />
        </div>
      )}
    </div>
  );
}
