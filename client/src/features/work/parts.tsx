/**
 * Pieces shared by the screens of the Modo Trabalho: the discreet tab title,
 * the sensitive-data warning, the dialogs to move a note, to confirm the trash
 * and to open a ticket, and the priority shown with color and text.
 */
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Badge } from '../../components/ui/Card.tsx';
import { Dialog } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, useActivePerson } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import {
  branchIds,
  categoriesFor,
  noteTree,
  sensitiveHints,
  ticketPriority,
  type NoteNode,
} from '../../../../shared/domain/work.ts';
import {
  TICKET_TYPES,
  TRASH_DAYS,
  type ImpactLevel,
  type TicketSource,
  type TicketType,
  type WorkNote,
} from '../../../../shared/schemas/work.ts';
import {
  firstLine,
  noteTitle,
  sendingDone,
  sendingId,
  useCreateTicket,
  useTickets,
} from './hooks.ts';
import {
  IMPACT_LABELS,
  SENSITIVE_LABELS,
  TYPE_LABELS,
  URGENCY_LABELS,
  priorityTone,
  priorityWord,
} from './labels.ts';
import { recentRooms } from './quickTicket.ts';
import { BAR_FILL } from '../../components/ui/Strip.tsx';

/**
 * The tab title of the Modo Trabalho: only "Anotações" or "Chamados", without
 * the app name, so the tab bar stays discreet (idea §3).
 */
export function useWorkTitle(title: 'Anotações' | 'Chamados'): void {
  const { t } = useI18n();
  const translated = t(title);
  useEffect(() => {
    document.title = translated;
  }, [translated]);
}

/** The way back from a note, or from organizing them, to the simple Anotações page. */
export function BackToNotes() {
  const { t } = useI18n();
  return (
    <Link to="/trabalho/anotacoes" className="inline-flex min-h-11 items-center gap-2 font-bold">
      <Icon name="arrowLeft" />
      {t('Anotações')}
    </Link>
  );
}

/** Warns, never blocks: text that looks like a password, a CPF or a card number. */
export function SensitiveHints({ text, id }: { text: string; id?: string }) {
  const { t } = useI18n();
  const hints = sensitiveHints(text);
  if (hints.length === 0) return null;
  return (
    <ul id={id} className="space-y-1 text-sm text-muted" aria-live="polite">
      {hints.map((hint) => (
        <li key={hint} className="flex gap-2">
          <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-text" />
          <span>{t(SENSITIVE_LABELS[hint])}</span>
        </li>
      ))}
    </ul>
  );
}

/** The priority as a small chip in a series color, always with its word. */
export function PriorityBadge({ priority }: { priority: number }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-bold">
      <span
        aria-hidden
        className={cn('h-3 w-3 shrink-0 rounded-full', BAR_FILL[priorityTone(priority)])}
      />
      {t('Prioridade {word}', { word: priorityWord(priority, t) })}
    </span>
  );
}

/** Confirms before anything goes to the trash: nothing is deleted at once. */
export function ConfirmTrash({
  note,
  notes,
  open,
  onOpenChange,
  onConfirm,
  busy,
}: {
  note: WorkNote;
  notes: readonly WorkNote[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  busy?: boolean;
}) {
  const { t } = useI18n();
  const inside =
    branchIds(
      notes.filter((n) => !n.deletedAt),
      note.id,
    ).length - 1;
  const title = noteTitle(note, t('Sem título'));
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Mandar para a lixeira?')}
      description={
        inside === 0
          ? t('“{title}” vai para a lixeira. Dá para restaurar por {days} dias.', {
              title,
              days: TRASH_DAYS,
            })
          : inside === 1
            ? t(
                '“{title}” e 1 anotação dentro dela vão para a lixeira. Dá para restaurar por {days} dias.',
                { title, days: TRASH_DAYS },
              )
            : t(
                '“{title}” e as {n} anotações dentro dela vão para a lixeira. Dá para restaurar por {days} dias.',
                { title, n: inside, days: TRASH_DAYS },
              )
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button variant="danger" icon="trash" onClick={onConfirm} disabled={busy}>
          {t('Mandar para a lixeira')}
        </Button>
        <Button variant="ghost" onClick={() => onOpenChange(false)}>
          {t('Cancelar')}
        </Button>
      </div>
    </Dialog>
  );
}

function flatten(nodes: NoteNode[], depth = 0): Array<{ note: WorkNote; depth: number }> {
  return nodes.flatMap((node) => [
    { note: node.note, depth },
    ...flatten(node.children, depth + 1),
  ]);
}

/**
 * "Mover para…": the whole tree as a list of places, for phones (and for the
 * inbox). A note cannot go inside itself or inside one of its own notes.
 */
export function MoveDialog({
  note,
  notes,
  open,
  onOpenChange,
  onMove,
  busy,
}: {
  note: WorkNote | null;
  notes: readonly WorkNote[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onMove: (parentId: string | null) => void;
  busy?: boolean;
}) {
  const { t } = useI18n();
  if (!note) return null;
  const blocked = new Set(branchIds(notes, note.id));
  const places = flatten(noteTree(notes)).filter((place) => !blocked.has(place.note.id));
  const title = noteTitle(note, t('Sem título'));
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Mover para…')}
      description={t('Escolha onde “{title}” vai ficar.', { title })}
    >
      <ul className="space-y-1">
        <li>
          <button
            type="button"
            disabled={busy}
            onClick={() => onMove(null)}
            className="flex min-h-11 w-full items-center gap-2 rounded-[12px] px-3 text-left font-bold hover:bg-raised"
          >
            <Icon name="folder" />
            {t('Primeiro nível')}
          </button>
        </li>
        {places.map((place) => {
          const name = noteTitle(place.note, t('Sem título'));
          return (
            <li key={place.note.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onMove(place.note.id)}
                aria-label={t('Dentro de “{title}”', { title: name })}
                style={{ paddingLeft: `${0.75 + Math.min(place.depth, 5) * 1}rem` }}
                className="flex min-h-11 w-full items-center gap-2 rounded-[12px] pr-3 text-left hover:bg-raised"
              >
                <Icon name="note" className="shrink-0 text-muted" />
                <span className="min-w-0 break-words">{name}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}

export interface TicketDraft {
  title: string;
  description: string;
  source?: TicketSource;
  /** The note was longer than a ticket may be: the description has only its start. */
  cut?: boolean;
}

/** A ticket's description is shorter than a note may be. */
const TICKET_TEXT = 10_000;

/** The start of a ticket made from a note, or from a stretch selected in it. */
export function ticketDraftFromNote(
  note: Pick<WorkNote, 'id' | 'title' | 'body'>,
  excerpt?: string,
): TicketDraft {
  const text = (excerpt ?? note.body).trim();
  return {
    title: excerpt === undefined ? note.title.trim() || firstLine(text) : firstLine(text),
    description: text.slice(0, TICKET_TEXT),
    source: {
      kind: 'note',
      id: note.id,
      ...(excerpt === undefined ? {} : { excerpt: text.slice(0, 4_000) }),
    },
    cut: text.length > TICKET_TEXT,
  };
}

/** The rooms used before, as suggestions for a field with `list={id}`. Any text is accepted. */
export function RoomOptions({ id }: { id: string }) {
  const rooms = recentRooms(useTickets().data ?? []);
  return (
    <datalist id={id}>
      {rooms.map((room) => (
        <option key={room} value={room} />
      ))}
    </datalist>
  );
}

/** The categories suggested by the area of the person's work; any text is accepted. */
export function useCategorySuggestions(): readonly string[] {
  const person = useActivePerson();
  const areas = person
    ? [...person.profile.interests, ...(person.profile.workArea ? [person.profile.workArea] : [])]
    : [];
  return categoriesFor(areas);
}

export const LEVELS: readonly ImpactLevel[] = [1, 2, 3];

/** A new ticket made from a note, or from a stretch selected in it. */
export function NewTicketDialog({
  draft,
  open,
  onOpenChange,
}: {
  draft: TicketDraft;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const create = useCreateTicket();
  const categories = useCategorySuggestions();
  const listId = useId();
  const roomsId = useId();
  const [form, setForm] = useState(() => ({
    title: draft.title,
    description: draft.description,
    room: '',
    type: 'service' as TicketType,
    category: '',
    impact: 2 as ImpactLevel,
    urgency: 2 as ImpactLevel,
  }));
  const [seenDraft, setSeenDraft] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  // A new draft (another note, another excerpt) starts the form again.
  if (draft !== seenDraft) {
    setSeenDraft(draft);
    setForm((f) => ({ ...f, title: draft.title, description: draft.description }));
    setError(null);
  }
  const priority = ticketPriority(form.impact, form.urgency);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (form.title.trim() === '') {
      setError(t('Escreva um título para o chamado.'));
      return;
    }
    const input = {
      ...form,
      title: form.title.trim(),
      room: form.room.trim(),
      requester: '',
      steps: '',
      tried: '',
      solution: '',
      cause: '',
      minutes: null,
      ...(draft.source ? { source: draft.source } : {}),
    };
    create.mutate(
      { ...input, clientId: sendingId('note', input) },
      {
        onSuccess: (view) => {
          sendingDone('note');
          onOpenChange(false);
          void navigate(`/trabalho/chamados/${view.id}`);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={t('Novo chamado')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {draft.source?.excerpt !== undefined && (
          <p className="text-sm text-muted">
            {t('A descrição vem do trecho que você selecionou, com a ligação para a anotação.')}
          </p>
        )}
        {draft.cut && (
          <p className="text-sm text-muted">
            {t(
              'O texto é longo: o chamado leva os primeiros {n} caracteres e a ligação com esta anotação.',
              { n: TICKET_TEXT },
            )}
          </p>
        )}
        <TextField
          label={t('Título')}
          value={form.title}
          maxLength={200}
          error={error ?? undefined}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
        />
        <TextAreaField
          label={t('Descrição')}
          rows={5}
          value={form.description}
          maxLength={10_000}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <TextField
          label={t('Sala ou local')}
          optional
          list={roomsId}
          autoComplete="off"
          value={form.room}
          maxLength={120}
          onChange={(e) => setForm({ ...form, room: e.target.value })}
        />
        <RoomOptions id={roomsId} />
        <SelectField
          label={t('Tipo')}
          value={form.type}
          options={TICKET_TYPES.map((value) => ({ value, label: t(TYPE_LABELS[value]) }))}
          onChange={(e) => setForm({ ...form, type: e.target.value as TicketType })}
        />
        <TextField
          label={t('Categoria')}
          optional
          list={listId}
          maxLength={60}
          value={form.category}
          hint={t('Sugestões conforme a área do seu trabalho. Escreva outra se precisar.')}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
        />
        <datalist id={listId}>
          {categories.map((c) => (
            <option key={c} value={t(c)} />
          ))}
        </datalist>
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label={t('Impacto')}
            value={form.impact}
            options={LEVELS.map((value) => ({ value, label: t(IMPACT_LABELS[value]) }))}
            onChange={(e) => setForm({ ...form, impact: Number(e.target.value) as ImpactLevel })}
          />
          <SelectField
            label={t('Urgência')}
            value={form.urgency}
            options={LEVELS.map((value) => ({ value, label: t(URGENCY_LABELS[value]) }))}
            onChange={(e) => setForm({ ...form, urgency: Number(e.target.value) as ImpactLevel })}
          />
        </div>
        <p aria-live="polite">
          <PriorityBadge priority={priority} />
        </p>
        {create.isError && (
          <p role="alert" className="text-sm font-bold text-danger">
            {errorMessage(create.error, t)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" icon="ticket" disabled={create.isPending}>
            {t('Criar chamado')}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('Cancelar')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** The line under a ticket's title: the room first, then what else matters in that list. */
export function TicketFacts({
  room,
  facts,
}: {
  room: string;
  facts: ReadonlyArray<string | false>;
}) {
  const rest = facts.filter(Boolean).join(' · ');
  return (
    <span className="break-words">
      {room && <strong className="text-text">{room}</strong>}
      {room && rest && ' · '}
      {rest}
    </span>
  );
}

/** A status as text, with the dashed edge when it waits on someone else. */
export function StatusBadge({ label, waiting }: { label: string; waiting: boolean }) {
  return (
    <Badge tone="neutral" className={cn(waiting && 'border-dashed')}>
      {label}
    </Badge>
  );
}

/**
 * For a Strip in the simple pages: the action stays at the right on a phone too,
 * so more rows fit, and a tap anywhere else opens the row (see ROW_LINK).
 */
export const COMPACT_ROW =
  'relative grid-cols-[auto_minmax(0,1fr)_auto]! gap-y-0! hover:bg-raised *:last:col-start-3!';

/** The link of a COMPACT_ROW: up to two lines of title, and the whole row as its touch area. */
export const ROW_LINK =
  "line-clamp-2 break-words text-text no-underline after:absolute after:inset-0 after:content-['']";

/** Whether this device has a mouse or a trackpad: on a touch screen, focusing a field opens the keyboard. */
export function hasFinePointer(): boolean {
  return window.matchMedia?.('(pointer: fine)').matches ?? false;
}

/** Puts the cursor in a field when the page opens, only where that does not open a keyboard. */
export function useFocusOnOpen(id: string): void {
  useEffect(() => {
    if (!hasFinePointer()) return;
    // After the shell has moved the focus to the new page.
    const frame = requestAnimationFrame(() =>
      document.getElementById(id)?.focus({ preventScroll: true }),
    );
    return () => cancelAnimationFrame(frame);
  }, [id]);
}
