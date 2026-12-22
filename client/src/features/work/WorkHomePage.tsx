/**
 * Início do Trabalho (idea §7): the big "Nota rápida" button within reach of
 * the thumb, the open tickets by priority with their status in sight, and
 * today's shift diary. Neutral frame, no "on air" screen, nothing that draws
 * the eye of whoever walks behind you.
 */
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { DayBreak, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, useAppState } from '../../lib/api.ts';
import { OPEN_STATUSES } from '../../../../shared/domain/work.ts';
import {
  createdDay,
  noteInput,
  noteTitle,
  preview,
  useCreateNote,
  useTickets,
  useWorkNotes,
} from './hooks.ts';
import { templateBody } from './labels.ts';
import { useWorkTitle } from './parts.tsx';
import { useOpenQuickNote } from './QuickNote.tsx';
import { WaitingNotes } from './WaitingNotes.tsx';
import { TicketStrip } from './TicketsPage.tsx';

export function WorkHomePage() {
  useWorkTitle('Anotações');
  const { t, date } = useI18n();
  const today = useAppState().data?.today ?? '';
  const openQuickNote = useOpenQuickNote();
  const navigate = useNavigate();
  const notes = useWorkNotes();
  const tickets = useTickets();
  const createNote = useCreateNote();

  const diaryPrefixes = ['Diário do turno', t('Diário do turno')];
  const diary = (notes.data ?? []).find(
    (n) =>
      !n.deletedAt &&
      !n.archivedAt &&
      createdDay(n) === today &&
      diaryPrefixes.some((prefix) => n.title.startsWith(prefix)),
  );
  const inbox = (notes.data ?? []).filter((n) => n.inbox && !n.deletedAt && !n.archivedAt);
  const open = (tickets.data ?? [])
    .filter((ticket) => OPEN_STATUSES.includes(ticket.status))
    .sort((a, b) => a.priority - b.priority || b.updatedAt.localeCompare(a.updatedAt));

  function startDiary() {
    createNote.mutate(
      noteInput({
        title: `${t('Diário do turno')} · ${date(today, 'short')}`,
        body: templateBody('shift', t),
      }),
      { onSuccess: (note) => void navigate(`/trabalho/anotacoes/${note.id}`) },
    );
  }

  return (
    <div className="space-y-10">
      <header className="space-y-4">
        <h1 className="text-3xl sm:text-4xl">{t('Trabalho')}</h1>
        <Button
          variant="primary"
          size="lg"
          icon="plus"
          className="w-full sm:w-auto"
          onClick={openQuickNote}
        >
          {t('Nota rápida')}
        </Button>
        <p className="text-sm text-muted">
          {inbox.length === 0
            ? t('A nota rápida cai na caixa de entrada. Organize depois, quando der.')
            : inbox.length === 1
              ? t('1 nota na caixa de entrada.')
              : t('{n} notas na caixa de entrada.', { n: inbox.length })}{' '}
          {inbox.length > 0 && (
            <Link to="/trabalho/anotacoes" className="inline-flex min-h-11 items-center font-bold">
              {t('Organizar')}
            </Link>
          )}
        </p>
        <WaitingNotes />
      </header>

      <section aria-labelledby="chamados-abertos" className="space-y-4">
        <DayBreak as="h2" id="chamados-abertos">
          {t('Chamados abertos')}
        </DayBreak>
        {tickets.isPending ? (
          <Spinner />
        ) : tickets.isLoadingError ? (
          <Callout tone="danger" role="alert">
            {errorMessage(tickets.error, t)}
          </Callout>
        ) : open.length === 0 ? (
          <p className="text-muted">{t('Nenhum chamado aberto.')}</p>
        ) : (
          <ol className="grid gap-2">
            {open.map((ticket) => (
              <TicketStrip key={ticket.id} ticket={ticket} />
            ))}
          </ol>
        )}
        <p>
          <Link to="/trabalho/chamados" className="inline-flex min-h-11 items-center font-bold">
            {t('Ver todos os chamados')}
          </Link>
        </p>
      </section>

      <section aria-labelledby="diario" className="space-y-4">
        <DayBreak as="h2" id="diario">
          {t('Diário do turno de hoje')}
        </DayBreak>
        {notes.isPending ? (
          <Spinner />
        ) : diary ? (
          <Strip
            title={
              <Link
                to={`/trabalho/anotacoes/${diary.id}`}
                className="inline-flex min-h-11 items-center"
              >
                {noteTitle(diary, t('Sem título'))}
              </Link>
            }
            detail={preview(diary.body) || undefined}
          />
        ) : (
          <div className="space-y-2">
            <p className="text-muted">
              {t('O que chegou, o que você resolveu, o que ficou pendente e o que aprendeu.')}
            </p>
            <Button icon="note" onClick={startDiary} disabled={createNote.isPending}>
              {t('Começar o diário de hoje')}
            </Button>
            {createNote.isError && (
              <p role="alert" className="text-sm font-bold text-danger">
                {errorMessage(createNote.error, t)}
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
