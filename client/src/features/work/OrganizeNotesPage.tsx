/**
 * Organizar anotações (idea §4), behind the simple Anotações page: the tree of notes, the inbox of quick notes, the search,
 * the archive and the trash. Organizing works with buttons (Subir, Descer,
 * Entrar no item de cima, Sair um nível), with Alt + arrows on a focused row,
 * and with "Mover para…" on a phone. Nothing is deleted at once: the trash
 * keeps notes for 30 days, and sending to it asks first.
 */
import { useState, type KeyboardEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Switch } from '../../components/ui/Dialog.tsx';
import { TextField } from '../../components/ui/Field.tsx';
import { DayBreak, PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage } from '../../lib/api.ts';
import { localDay } from '../../../../shared/domain/calendar.ts';
import { isExpired, noteTree, searchNotes, type NoteNode } from '../../../../shared/domain/work.ts';
import { TRASH_DAYS, type WorkNote } from '../../../../shared/schemas/work.ts';
import {
  findPlacement,
  moveInto,
  noteInput,
  noteTitle,
  preview,
  rememberHidePreviews,
  storedHidePreviews,
  treeMove,
  useApplyMoves,
  useCreateNote,
  useDeleteNote,
  useRestoreNote,
  useWorkNotes,
  type TreeAction,
} from './hooks.ts';
import { BackToNotes, ConfirmTrash, MoveDialog, useWorkTitle } from './parts.tsx';
import { useOpenQuickNote } from './QuickNote.tsx';
import { WaitingNotes } from './WaitingNotes.tsx';

const DAY_MS = 86_400_000;

/** Puts the focus back on a note's row after it moved. */
function focusNote(id: string) {
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>(`[data-note-link="${CSS.escape(id)}"]`)?.focus(),
  );
}

export function OrganizeNotesPage() {
  useWorkTitle('Anotações');
  const { t, date } = useI18n();
  const navigate = useNavigate();
  const openQuickNote = useOpenQuickNote();
  const notes = useWorkNotes();
  const create = useCreateNote();
  const moves = useApplyMoves();
  const remove = useDeleteNote();
  const restore = useRestoreNote();
  const [query, setQuery] = useState('');
  const [hidePreviews, setHidePreviews] = useState(storedHidePreviews);
  const [openId, setOpenId] = useState<string | null>(null);
  const [moving, setMoving] = useState<{ note: WorkNote; fromInbox: boolean } | null>(null);
  const [trashing, setTrashing] = useState<WorkNote | null>(null);

  if (notes.isPending) return <Spinner />;
  if (notes.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(notes.error, t)}
      </Callout>
    );
  }

  const all = notes.data;
  const tree = noteTree(all);
  const inbox = all.filter((n) => n.inbox && !n.deletedAt && !n.archivedAt);
  const archived = all.filter((n) => n.archivedAt && !n.deletedAt);
  const now = new Date();
  const trash = all
    .filter((n) => n.deletedAt && !isExpired(n, now))
    .sort((a, b) => b.deletedAt!.localeCompare(a.deletedAt!));
  const results = query.trim() ? searchNotes(all, query) : [];
  const untitled = t('Sem título');
  const detailOf = (note: WorkNote) => (hidePreviews ? undefined : preview(note.body) || undefined);

  function apply(id: string, action: TreeAction) {
    const list = treeMove(tree, id, action);
    if (list.length === 0) return;
    moves.mutate(list, { onSettled: () => focusNote(id) });
  }

  function newNote() {
    create.mutate(noteInput({ parentId: null }), {
      onSuccess: (note) => void navigate(`/trabalho/anotacoes/${note.id}`),
    });
  }

  function onRowKey(event: KeyboardEvent, id: string) {
    if (!event.altKey) return;
    const action: TreeAction | null =
      event.key === 'ArrowUp'
        ? 'up'
        : event.key === 'ArrowDown'
          ? 'down'
          : event.key === 'ArrowRight'
            ? 'indent'
            : event.key === 'ArrowLeft'
              ? 'outdent'
              : null;
    if (!action) return;
    event.preventDefault();
    apply(id, action);
  }

  function renderNode(node: NoteNode, depth: number) {
    const { note } = node;
    const place = findPlacement(tree, note.id)!;
    const isOpen = openId === note.id;
    const title = noteTitle(note, untitled);
    return (
      <li key={note.id} className="space-y-2">
        <Strip
          size="sm"
          title={
            <Link
              to={`/trabalho/anotacoes/${note.id}`}
              data-note-link={note.id}
              onKeyDown={(e) => onRowKey(e, note.id)}
              className="inline-flex min-h-11 items-center break-words"
            >
              {title}
            </Link>
          }
          detail={detailOf(note)}
          aside={
            <Button
              size="sm"
              variant="ghost"
              aria-expanded={isOpen}
              aria-controls={`organizar-${note.id}`}
              aria-label={t('Organizar “{title}”', { title })}
              onClick={() => setOpenId(isOpen ? null : note.id)}
            >
              {t('Organizar')}
            </Button>
          }
        />
        {isOpen && (
          <div
            id={`organizar-${note.id}`}
            role="group"
            aria-label={t('Organizar “{title}”', { title })}
            className="flex flex-wrap gap-2 pl-2"
          >
            <Button
              size="sm"
              icon="arrowUp"
              disabled={place.index === 0 || moves.isPending}
              onClick={() => apply(note.id, 'up')}
            >
              {t('Subir')}
            </Button>
            <Button
              size="sm"
              icon="arrowDown"
              disabled={place.index === place.siblings.length - 1 || moves.isPending}
              onClick={() => apply(note.id, 'down')}
            >
              {t('Descer')}
            </Button>
            <Button
              size="sm"
              icon="arrowRight"
              disabled={place.index === 0 || moves.isPending}
              onClick={() => apply(note.id, 'indent')}
            >
              {t('Entrar no item de cima')}
            </Button>
            <Button
              size="sm"
              icon="arrowLeft"
              disabled={depth === 0 || moves.isPending}
              onClick={() => apply(note.id, 'outdent')}
            >
              {t('Sair um nível')}
            </Button>
            <Button size="sm" icon="folder" onClick={() => setMoving({ note, fromInbox: false })}>
              {t('Mover para…')}
            </Button>
            <Button
              size="sm"
              icon="archive"
              disabled={moves.isPending}
              onClick={() => moves.mutate([{ id: note.id, patch: { archived: true } }])}
            >
              {t('Arquivar')}
            </Button>
            <Button size="sm" variant="danger" icon="trash" onClick={() => setTrashing(note)}>
              {t('Mandar para a lixeira')}
            </Button>
          </div>
        )}
        {node.children.length > 0 && (
          <ul
            className="space-y-2 border-l border-line pl-3 sm:pl-5"
            aria-label={t('Dentro de “{title}”', { title })}
          >
            {node.children.map((child) => renderNode(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  }

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <BackToNotes />
        <PageHeader
          title={t('Organizar anotações')}
          lead={t(
            'Cadernos e sub-anotações, uma caixa de entrada para as notas rápidas e uma lixeira que guarda tudo por {days} dias.',
            { days: TRASH_DAYS },
          )}
        >
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon="plus" onClick={newNote} disabled={create.isPending}>
              {t('Nova anotação')}
            </Button>
            <Button icon="inbox" onClick={openQuickNote}>
              {t('Nota rápida')}
            </Button>
          </div>
        </PageHeader>
      </div>

      <WaitingNotes />

      <div className="space-y-4">
        <TextField
          label={t('Buscar nas anotações')}
          type="search"
          value={query}
          hint={t('Procura no título, no texto e nas etiquetas.')}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Switch
          checked={hidePreviews}
          onCheckedChange={(hide) => {
            setHidePreviews(hide);
            rememberHidePreviews(hide);
          }}
          label={t('Esconder prévias')}
          description={t('Mostra só os títulos nas listas, para quando alguém olha a tela.')}
        />
      </div>

      {(moves.isError || remove.isError || restore.isError || create.isError) && (
        <Callout tone="danger" role="alert">
          {errorMessage(moves.error ?? remove.error ?? restore.error ?? create.error, t)}
        </Callout>
      )}

      {query.trim() !== '' && (
        <section aria-labelledby="resultados" className="space-y-3">
          <DayBreak as="h2" id="resultados">
            {results.length === 1 ? t('1 resultado') : t('{n} resultados', { n: results.length })}
          </DayBreak>
          {results.length === 0 ? (
            <p className="text-muted">{t('Nada encontrado.')}</p>
          ) : (
            <ul className="grid gap-2">
              {results.map((note) => (
                <Strip
                  key={note.id}
                  as="li"
                  size="sm"
                  title={
                    <Link
                      to={`/trabalho/anotacoes/${note.id}`}
                      className="inline-flex min-h-11 items-center break-words"
                    >
                      {noteTitle(note, untitled)}
                    </Link>
                  }
                  detail={detailOf(note)}
                  aside={
                    note.inbox ? (
                      <span className="text-sm text-muted">{t('na caixa de entrada')}</span>
                    ) : note.archivedAt ? (
                      <span className="text-sm text-muted">{t('arquivada')}</span>
                    ) : undefined
                  }
                />
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="caixa-de-entrada" className="space-y-3">
        <DayBreak as="h2" id="caixa-de-entrada">
          {t('Caixa de entrada ({n})', { n: inbox.length })}
        </DayBreak>
        {inbox.length === 0 ? (
          <p className="text-muted">{t('Vazia. As notas rápidas aparecem aqui.')}</p>
        ) : (
          <ul className="grid gap-2">
            {inbox.map((note) => {
              const title = noteTitle(note, untitled);
              return (
                <Strip
                  key={note.id}
                  as="li"
                  size="sm"
                  pending
                  title={
                    <Link
                      to={`/trabalho/anotacoes/${note.id}`}
                      className="inline-flex min-h-11 items-center break-words"
                    >
                      {title}
                    </Link>
                  }
                  detail={detailOf(note)}
                  aside={
                    <Button
                      size="sm"
                      icon="folder"
                      aria-label={t('Organizar “{title}” na árvore', { title })}
                      onClick={() => setMoving({ note, fromInbox: true })}
                    >
                      {t('Organizar')}
                    </Button>
                  }
                />
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="arvore" className="space-y-3">
        <DayBreak as="h2" id="arvore">
          {t('Árvore')}
        </DayBreak>
        {tree.length === 0 ? (
          <p className="text-muted">
            {t(
              'Ainda vazia. Comece com cadernos como “Chamados do dia”, “Procedimentos” ou “Reuniões”.',
            )}
          </p>
        ) : (
          <>
            <p className="text-sm text-muted">
              {t(
                'No teclado: Alt + ↑ ou ↓ muda a ordem, Alt + → põe dentro da anotação de cima e Alt + ← tira um nível.',
              )}
            </p>
            <ul className="space-y-2" aria-label={t('Árvore de anotações')}>
              {tree.map((node) => renderNode(node, 0))}
            </ul>
          </>
        )}
      </section>

      <details className="group space-y-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-display text-base font-semibold">
          {t('Arquivadas ({n})', { n: archived.length })}
        </summary>
        {archived.length === 0 ? (
          <p className="text-muted">{t('Nenhuma anotação arquivada.')}</p>
        ) : (
          <ul className="grid gap-2">
            {archived.map((note) => (
              <Strip
                key={note.id}
                as="li"
                size="sm"
                quiet
                title={
                  <Link
                    to={`/trabalho/anotacoes/${note.id}`}
                    className="inline-flex min-h-11 items-center break-words"
                  >
                    {noteTitle(note, untitled)}
                  </Link>
                }
                detail={detailOf(note)}
                aside={
                  <Button
                    size="sm"
                    icon="refresh"
                    disabled={moves.isPending}
                    onClick={() => moves.mutate([{ id: note.id, patch: { archived: false } }])}
                  >
                    {t('Desarquivar')}
                  </Button>
                }
              />
            ))}
          </ul>
        )}
      </details>

      <details className="space-y-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-display text-base font-semibold">
          {t('Lixeira ({n})', { n: trash.length })}
        </summary>
        <p className="text-sm text-muted">
          {t('As anotações ficam {days} dias na lixeira. Depois disso, somem de vez.', {
            days: TRASH_DAYS,
          })}
        </p>
        {trash.length === 0 ? (
          <p className="text-muted">{t('A lixeira está vazia.')}</p>
        ) : (
          <ul className="grid gap-2">
            {trash.map((note) => {
              const left = Math.max(
                0,
                TRASH_DAYS - Math.floor((now.getTime() - Date.parse(note.deletedAt!)) / DAY_MS),
              );
              const title = noteTitle(note, untitled);
              return (
                <Strip
                  key={note.id}
                  as="li"
                  size="sm"
                  pending
                  title={title}
                  detail={`${t('Na lixeira desde {day}', {
                    day: date(localDay(new Date(note.deletedAt!)), 'short'),
                  })} · ${left === 1 ? t('some em 1 dia') : t('some em {n} dias', { n: left })}`}
                  aside={
                    <Button
                      size="sm"
                      icon="refresh"
                      aria-label={t('Restaurar “{title}”', { title })}
                      disabled={restore.isPending}
                      onClick={() => restore.mutate(note.id)}
                    >
                      {t('Restaurar')}
                    </Button>
                  }
                />
              );
            })}
          </ul>
        )}
      </details>

      <MoveDialog
        note={moving?.note ?? null}
        notes={all}
        open={moving !== null}
        onOpenChange={(open) => !open && setMoving(null)}
        busy={moves.isPending}
        onMove={(parentId) => {
          if (!moving) return;
          const extra = moving.fromInbox ? { inbox: false } : {};
          moves.mutate(moveInto(all, moving.note.id, parentId, extra), {
            onSuccess: () => setMoving(null),
          });
        }}
      />
      {trashing && (
        <ConfirmTrash
          note={trashing}
          notes={all}
          open
          onOpenChange={(open) => !open && setTrashing(null)}
          busy={remove.isPending}
          onConfirm={() =>
            remove.mutate(trashing.id, {
              onSuccess: () => {
                setTrashing(null);
                setOpenId(null);
              },
            })
          }
        />
      )}
    </div>
  );
}
