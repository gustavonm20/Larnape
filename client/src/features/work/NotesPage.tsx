/**
 * Anotações (docs/adr/0023): one open field, ready to write, and the latest notes
 * below. What is written here is a quick note: it goes first to the queue of this
 * device (queue.ts) and lands in the inbox. Folders, archive and trash are one
 * link away, for when there is time.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage } from '../../lib/api.ts';
import { APP_TIME_ZONE, localDay } from '../../../../shared/domain/calendar.ts';
import { searchNotes } from '../../../../shared/domain/work.ts';
import type { WorkNote } from '../../../../shared/schemas/work.ts';
import { noteTitle, preview, storedHidePreviews, useWorkNotes } from './hooks.ts';
import {
  COMPACT_ROW,
  NewTicketDialog,
  ROW_LINK,
  SensitiveHints,
  hasFinePointer,
  ticketDraftFromNote,
  useFocusOnOpen,
  useWorkTitle,
  type TicketDraft,
} from './parts.tsx';
import { NOTE_FIELD_ID } from './QuickNote.tsx';
import { useKeepNote } from './useKeepNote.ts';
import { useStoredDraft } from './useStoredDraft.ts';
import { WaitingNotes } from './WaitingNotes.tsx';
import { WorkTabs } from './WorkTabs.tsx';

export function NotesPage() {
  useWorkTitle('Anotações');
  const { t } = useI18n();
  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <h1 className="sr-only">{t('Anotações')}</h1>
        <WorkTabs />
        <NoteForm />
        <WaitingNotes />
      </div>
      <LatestNotes />
    </div>
  );
}

const EMPTY_NOTE = { text: '' };

function NoteForm() {
  const { t } = useI18n();
  const [draft, setDraft, clearSent] = useStoredDraft('note', EMPTY_NOTE);
  const { state, keep } = useKeepNote();
  const [missing, setMissing] = useState(false);
  useFocusOnOpen(NOTE_FIELD_ID);

  function save() {
    const field = document.getElementById(NOTE_FIELD_ID);
    if (draft.text.trim() === '') {
      setMissing(true);
      field?.focus();
      return;
    }
    // On this device from here on, so the field can be cleared at once.
    if (!keep(draft.text)) return;
    clearSent(draft);
    if (hasFinePointer()) field?.focus();
  }

  return (
    <form
      noValidate
      className="max-w-2xl space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <TextAreaField
        id={NOTE_FIELD_ID}
        label={t('Escreva sua anotação')}
        value={draft.text}
        maxLength={20_000}
        hint={t('A primeira linha vira o título.')}
        error={missing ? t('Escreva alguma coisa antes de guardar.') : undefined}
        onChange={(e) => {
          setDraft({ text: e.target.value });
          setMissing(false);
        }}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
          event.preventDefault();
          save();
        }}
        className="[&_textarea]:field-sizing-content [&_textarea]:min-h-44"
      />
      <SensitiveHints text={draft.text} />
      {state === 'failed' && (
        <p role="alert" className="text-sm font-bold text-danger">
          {t(
            'Este aparelho não conseguiu guardar a nota. O texto continua aqui: copie-o antes de sair.',
          )}
        </p>
      )}
      <div className="grid items-center gap-3 sm:flex sm:flex-wrap">
        <Button type="submit" variant="primary" size="lg" icon="check">
          {t('Guardar')}
        </Button>
        <p role="status" className="text-sm font-bold">
          {state === 'sending' && t('Guardando a nota…')}
          {state === 'pc' && t('Anotação guardada.')}
          {state === 'device' &&
            t('Nota guardada neste aparelho. Ela vai para o computador quando ele responder.')}
        </p>
      </div>
      <p className="hidden text-sm text-muted pointer-fine:block">
        {t('No teclado, Ctrl + Enter guarda.')}
      </p>
    </form>
  );
}

const PAGE = 8;
/** With fewer notes than this, looking is faster than searching. */
const SEARCH_FROM = 6;

function LatestNotes() {
  const { t } = useI18n();
  const notes = useWorkNotes();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [hidePreviews] = useState(storedHidePreviews);
  const [ticketDraft, setTicketDraft] = useState<TicketDraft | null>(null);

  const kept = (notes.data ?? []).filter((note) => !note.deletedAt);
  const current = kept.filter((note) => !note.archivedAt);
  const searching = query.trim() !== '';
  // The search also reaches the archive: whoever searches wants to find it.
  const found = (searching ? searchNotes(kept, query) : current).toSorted(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  );
  const inbox = current.filter((note) => note.inbox).length;

  return (
    <section aria-labelledby="ultimas-anotacoes" className="space-y-4">
      <DayBreak as="h2" id="ultimas-anotacoes">
        {t('Últimas anotações')}
      </DayBreak>
      {(searching || current.length >= SEARCH_FROM) && (
        <TextField
          label={t('Buscar nas anotações')}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(PAGE);
          }}
          className="max-w-2xl"
        />
      )}
      <p role="status" className="sr-only">
        {searching &&
          (found.length === 1 ? t('1 resultado') : t('{n} resultados', { n: found.length }))}
      </p>
      {notes.isPending ? (
        <Spinner />
      ) : notes.isLoadingError ? (
        <Callout tone="danger" role="alert">
          {errorMessage(notes.error, t)}
        </Callout>
      ) : found.length === 0 ? (
        <p className="text-muted">
          {searching ? t('Nada encontrado.') : t('O que você guardar aparece aqui.')}
        </p>
      ) : (
        <ul className="grid gap-2">
          {found.slice(0, limit).map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              hidePreview={hidePreviews}
              onTicket={() => setTicketDraft(ticketDraftFromNote(note))}
            />
          ))}
        </ul>
      )}
      {found.length > limit && (
        <Button size="sm" onClick={() => setLimit(limit + 3 * PAGE)}>
          {t('Mostrar mais')}
        </Button>
      )}
      <p className="flex flex-wrap items-center gap-x-4">
        <Link
          to="/trabalho/anotacoes/organizar"
          className="inline-flex min-h-11 items-center gap-2 font-bold"
        >
          <Icon name="folder" />
          {t('Organizar em pastas')}
        </Link>
        {inbox > 0 && (
          <span className="text-sm text-muted">
            {inbox === 1
              ? t('1 nota na caixa de entrada.')
              : t('{n} notas na caixa de entrada.', { n: inbox })}
          </span>
        )}
      </p>
      {ticketDraft && (
        <NewTicketDialog
          draft={ticketDraft}
          open
          onOpenChange={(open) => !open && setTicketDraft(null)}
        />
      )}
    </section>
  );
}

function NoteRow({
  note,
  hidePreview,
  onTicket,
}: {
  note: WorkNote;
  hidePreview: boolean;
  onTicket: () => void;
}) {
  const { t } = useI18n();
  const title = noteTitle(note, t('Sem título'));
  const text = hidePreview ? '' : preview(note.title.trim() ? note.body : '');
  return (
    <Strip
      as="li"
      size="sm"
      quiet
      lead={<NoteTime at={note.createdAt} />}
      className={COMPACT_ROW}
      title={
        <Link to={`/trabalho/anotacoes/${note.id}`} className={`text-base ${ROW_LINK}`}>
          {title}
        </Link>
      }
      detail={
        (note.archivedAt || text) && (
          <span className="line-clamp-1 break-words">
            {[note.archivedAt && t('arquivada'), text].filter(Boolean).join(' · ')}
          </span>
        )
      }
      aside={
        <Button
          size="sm"
          className="relative"
          aria-label={t('Virar chamado: {title}', { title })}
          onClick={onTicket}
        >
          <span className="sm:hidden">{t('Chamado')}</span>
          <span className="hidden sm:inline">{t('Virar chamado')}</span>
        </Button>
      }
    />
  );
}

/** The time for a note of today, the day for an older one, as in any list of messages. */
function NoteTime({ at }: { at: string }) {
  const { language } = useI18n();
  const date = new Date(at);
  const locale = language === 'en' ? 'en-GB' : 'pt-BR';
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { ...options, timeZone: APP_TIME_ZONE }).format(date);
  return (
    <time dateTime={at} title={format({ dateStyle: 'short', timeStyle: 'short' })}>
      {localDay(date) === localDay(new Date())
        ? format({ hour: '2-digit', minute: '2-digit' })
        : format({ day: '2-digit', month: '2-digit' })}
    </time>
  );
}
