/**
 * One note (idea §4): title, Markdown text, tags and templates. From here a
 * ticket can be made from the whole note or from a stretch selected in the
 * text, with a link back to the note. Text that looks like a password, a CPF or
 * a card number gets a warning, never a block.
 */
import { useId, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Badge, Callout, Spinner } from '../../components/ui/Card.tsx';
import { TextField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, useAppState } from '../../lib/api.ts';
import type { WorkNote } from '../../../../shared/schemas/work.ts';
import {
  firstLine,
  moveInto,
  noteTitle,
  useApplyMoves,
  useDeleteNote,
  usePatchNote,
  useRestoreNote,
  useWorkNotes,
} from './hooks.ts';
import { Conflicts, LeaveGuard } from './DraftGuards.tsx';
import { useDraft } from './useDraft.ts';
import { TEMPLATES, templateBody, type TemplateId } from './labels.ts';
import {
  ConfirmTrash,
  MoveDialog,
  NewTicketDialog,
  SensitiveHints,
  useWorkTitle,
  type TicketDraft,
} from './parts.tsx';

export function NotePage() {
  useWorkTitle('Anotações');
  const { t } = useI18n();
  const { id = '' } = useParams();
  const notes = useWorkNotes();

  if (notes.isPending) return <Spinner />;
  if (notes.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(notes.error, t)}
      </Callout>
    );
  }
  const note = notes.data.find((n) => n.id === id);
  if (!note) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Callout tone="danger">{t('Anotação não encontrada.')}</Callout>
      </div>
    );
  }
  return <NoteEditor key={note.id} note={note} notes={notes.data} />;
}

function BackLink() {
  const { t } = useI18n();
  return (
    <Link to="/trabalho/anotacoes" className="inline-flex min-h-11 items-center gap-2 font-bold">
      <Icon name="arrowLeft" />
      {t('Anotações')}
    </Link>
  );
}

const parseTags = (text: string) =>
  [
    ...new Set(
      text
        .split(',')
        .map((tag) => tag.trim().slice(0, 40))
        .filter(Boolean),
    ),
  ].slice(0, 12);

interface NoteDraft {
  title: string;
  body: string;
  tags: string;
}

const sameText = (key: keyof NoteDraft, a: string, b: string) =>
  key === 'body'
    ? a === b
    : key === 'title'
      ? a.trim() === b.trim()
      : parseTags(a).join(',') === parseTags(b).join(',');

/** A ticket's description is shorter than a note may be. */
const TICKET_TEXT = 10_000;

function NoteEditor({ note, notes }: { note: WorkNote; notes: WorkNote[] }) {
  const { t, date } = useI18n();
  const today = useAppState().data?.today ?? '';
  const patch = usePatchNote();
  const moves = useApplyMoves();
  const remove = useDeleteNote();
  const restore = useRestoreNote();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const bodyId = useId();
  const form = useDraft<NoteDraft>(
    { title: note.title, body: note.body, tags: note.tags.join(', ') },
    sameText,
  );
  const { title, body, tags } = form.draft;
  const [selection, setSelection] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [ticketDraft, setTicketDraft] = useState<TicketDraft | null>(null);
  const [moving, setMoving] = useState(false);
  const [trashing, setTrashing] = useState(false);

  const dirty = form.changed.length > 0;

  function save(event?: FormEvent) {
    event?.preventDefault();
    if (!dirty) {
      setNotice(t('Nada mudou desde a última vez que você salvou.'));
      return;
    }
    const values = (from: NoteDraft) => {
      const all = { title: from.title.trim(), body: from.body, tags: parseTags(from.tags) };
      return Object.fromEntries(form.changed.map((key) => [key, all[key]]));
    };
    form.markSent();
    patch.mutate(
      { id: note.id, patch: { ...values(form.draft), base: values(form.base) } },
      { onSuccess: () => setNotice(t('Anotação salva.')) },
    );
  }

  function applyTemplate(id: TemplateId) {
    const text = templateBody(id, t);
    form.set({ body: body.trim() === '' ? text : `${body.replace(/\s+$/, '')}\n\n${text}` });
    if (title.trim() === '') {
      const name = t(TEMPLATES.find((item) => item.id === id)!.name);
      form.set({
        title: id === 'shift' && today ? `${name} · ${date(today, 'short')}` : name,
      });
    }
    setNotice(null);
  }

  /** The text selected in the body, read from the field itself. */
  function readSelection() {
    const field = bodyRef.current;
    if (!field) return;
    setSelection(field.value.slice(field.selectionStart, field.selectionEnd));
  }

  function noticeIfLong(text: string) {
    if (text.length <= TICKET_TEXT) return;
    setNotice(
      t(
        'O texto é longo: o chamado leva os primeiros {n} caracteres e a ligação com esta anotação.',
        {
          n: TICKET_TEXT,
        },
      ),
    );
  }

  function ticketFromNote() {
    noticeIfLong(body.trim());
    setTicketDraft({
      title: title.trim() || firstLine(body),
      description: body.trim().slice(0, TICKET_TEXT),
      source: { kind: 'note', id: note.id },
    });
  }

  function ticketFromSelection() {
    const excerpt = selection.trim();
    if (!excerpt) return;
    noticeIfLong(excerpt);
    setTicketDraft({
      title: firstLine(excerpt),
      description: excerpt.slice(0, TICKET_TEXT),
      source: { kind: 'note', id: note.id, excerpt: excerpt.slice(0, 4_000) },
    });
  }

  const error = patch.error ?? moves.error ?? remove.error ?? restore.error;
  const name = noteTitle(note, t('Sem título'));

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <BackLink />
        <h1 className="text-3xl break-words sm:text-4xl">{name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {note.inbox && <Badge icon="inbox">{t('Na caixa de entrada')}</Badge>}
          {note.archivedAt && <Badge icon="archive">{t('Arquivada')}</Badge>}
          {note.deletedAt && <Badge icon="trash">{t('Na lixeira')}</Badge>}
        </div>
      </header>

      {note.deletedAt && (
        <Callout title={t('Esta anotação está na lixeira.')}>
          <Button
            size="sm"
            icon="refresh"
            className="mt-2"
            disabled={restore.isPending}
            onClick={() => restore.mutate(note.id)}
          >
            {t('Restaurar')}
          </Button>
        </Callout>
      )}

      <LeaveGuard dirty={dirty} />
      <Conflicts
        items={(Object.keys(form.conflicts) as Array<keyof NoteDraft>).map((key) => ({
          key,
          label: { title: t('Título'), body: t('Texto'), tags: t('Etiquetas') }[key],
          other: form.conflicts[key] ?? '',
        }))}
        onTake={(key) => form.takeOther(key as keyof NoteDraft)}
      />

      <form onSubmit={save} className="space-y-5">
        <TextField
          label={t('Título')}
          value={title}
          maxLength={200}
          onChange={(e) => {
            form.set({ title: e.target.value });
            setNotice(null);
          }}
        />
        <div className="space-y-2">
          <p className="font-bold text-text">{t('Modelos')}</p>
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((template) => (
              <Button
                key={template.id}
                size="sm"
                icon="plus"
                onClick={() => applyTemplate(template.id)}
              >
                {t(template.name)}
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted">
            {t('O modelo entra no fim do texto, sem apagar nada.')}
          </p>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={bodyId} className="block font-bold text-text">
            {t('Texto')}
          </label>
          <p id={`${bodyId}-hint`} className="text-sm text-muted">
            {t('Em Markdown: ## para um título, - para uma lista, - [ ] para uma tarefa.')}
          </p>
          <textarea
            id={bodyId}
            ref={bodyRef}
            rows={14}
            value={body}
            maxLength={20_000}
            aria-describedby={`${bodyId}-hint`}
            onChange={(e) => {
              form.set({ body: e.target.value });
              setNotice(null);
            }}
            onSelect={readSelection}
            onKeyUp={readSelection}
            onMouseUp={readSelection}
            className="min-h-48 w-full resize-y rounded-[12px] border border-line-strong bg-sunken px-4 py-2.5 font-mono text-base text-text transition-colors duration-150 hover:border-text"
          />
          <SensitiveHints text={`${title}\n${body}`} />
        </div>
        <TextField
          label={t('Etiquetas')}
          optional
          value={tags}
          hint={t('Separadas por vírgula, por exemplo: rede, impressora.')}
          onChange={(e) => {
            form.set({ tags: e.target.value });
            setNotice(null);
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" icon="check" disabled={patch.isPending}>
            {t('Salvar a anotação')}
          </Button>
          <p role="status" className="text-sm font-bold">
            {notice ?? (dirty ? t('Alterações não salvas.') : '')}
          </p>
        </div>
      </form>

      {error && (
        <Callout tone="danger" role="alert">
          {errorMessage(error, t)}
        </Callout>
      )}

      <section aria-labelledby="virar-chamado" className="space-y-3">
        <DayBreak as="h2" id="virar-chamado">
          {t('Virar chamado')}
        </DayBreak>
        <p className="text-sm text-muted">
          {t(
            'Use a anotação inteira ou selecione um trecho do texto. O chamado guarda a ligação com esta anotação.',
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button icon="ticket" onClick={ticketFromNote}>
            {t('Criar chamado desta anotação')}
          </Button>
          <Button
            icon="ticket"
            disabled={selection.trim() === ''}
            aria-describedby={`${bodyId}-selecao`}
            onClick={ticketFromSelection}
          >
            {t('Criar chamado do trecho selecionado')}
          </Button>
        </div>
        <p id={`${bodyId}-selecao`} className="text-sm text-muted" aria-live="polite">
          {selection.trim() === ''
            ? t('Nenhum trecho selecionado no texto.')
            : t('{n} caracteres selecionados.', { n: selection.trim().length })}
        </p>
      </section>

      {!note.deletedAt && (
        <section aria-labelledby="organizar" className="space-y-3">
          <DayBreak as="h2" id="organizar">
            {t('Organizar')}
          </DayBreak>
          <div className="flex flex-wrap gap-2">
            <Button icon="folder" onClick={() => setMoving(true)}>
              {note.inbox ? t('Organizar na árvore') : t('Mover para…')}
            </Button>
            <Button
              icon="archive"
              disabled={moves.isPending}
              onClick={() => moves.mutate([{ id: note.id, patch: { archived: !note.archivedAt } }])}
            >
              {note.archivedAt ? t('Desarquivar') : t('Arquivar')}
            </Button>
            <Button variant="danger" icon="trash" onClick={() => setTrashing(true)}>
              {t('Mandar para a lixeira')}
            </Button>
          </div>
        </section>
      )}

      {ticketDraft && (
        <NewTicketDialog
          draft={ticketDraft}
          open
          onOpenChange={(open) => !open && setTicketDraft(null)}
        />
      )}
      <MoveDialog
        note={note}
        notes={notes}
        open={moving}
        onOpenChange={setMoving}
        busy={moves.isPending}
        onMove={(parentId) =>
          moves.mutate(moveInto(notes, note.id, parentId, note.inbox ? { inbox: false } : {}), {
            onSuccess: () => setMoving(false),
          })
        }
      />
      <ConfirmTrash
        note={note}
        notes={notes}
        open={trashing}
        onOpenChange={setTrashing}
        busy={remove.isPending}
        onConfirm={() => remove.mutate(note.id, { onSuccess: () => setTrashing(false) })}
      />
    </div>
  );
}
