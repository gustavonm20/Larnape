/**
 * The Modo Trabalho on the server (Phase 2B, docs/ideias/modo-trabalho.md):
 * each person's notes in a tree, with an inbox, an archive and a trash, and
 * tickets with priority by impact × urgency, status and a timeline. The rules
 * come from shared/domain/work.ts, and "now" is always a parameter.
 *
 * Nothing here writes to the study engine (sessions, attempts, XP, streak), and
 * nothing here talks to the company's ticket system.
 */
import { and, asc, eq, inArray, isNull, max, or } from 'drizzle-orm';
import type { Db } from '../db/database.ts';
import { ticket, ticketEvent, workLink, workNote } from '../db/schema.ts';
import { OPEN_STATUSES, branchIds, isExpired, ticketPriority } from '../../shared/domain/work.ts';
import type { Language } from '../../shared/schemas/profile.ts';
import type {
  NoteCreate,
  NotePatch,
  TicketCreate,
  TicketEvent,
  TicketPatch,
  TicketStatus,
  TicketSummary,
  TicketView,
  WorkLink,
  WorkNote,
} from '../../shared/schemas/work.ts';

/** The tables of the Modo Trabalho, left out of a study-only backup. */
export const WORK_TABLES: readonly string[] = ['work_note', 'ticket', 'ticket_event', 'work_link'];

export type WorkErrorCode =
  'not-found' | 'conflict' | 'invalid-parent' | 'cycle' | 'invalid-source';

/** The message is a Portuguese key, translated on screen (docs/adr/0014). */
export class WorkError extends Error {
  readonly code: WorkErrorCode;
  constructor(code: WorkErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/**
 * Refuses to write over a value another device saved in the meantime. Sending the
 * same change twice (the answer got lost on the way) is not a conflict.
 */
function checkBase(
  current: Record<string, unknown>,
  patch: Record<string, unknown>,
  base: Record<string, unknown> | undefined,
): void {
  const text = (value: unknown) => JSON.stringify(value ?? null);
  for (const [field, was] of Object.entries(base ?? {})) {
    if (patch[field] === undefined) continue;
    const now = text(current[field]);
    if (now !== text(was) && now !== text(patch[field])) {
      throw new WorkError(
        'conflict',
        'Isto mudou em outro aparelho enquanto você editava. Compare as duas versões antes de salvar.',
      );
    }
  }
}

// ---- Notes -----------------------------------------------------------------

type NoteRow = typeof workNote.$inferSelect;

const toNote = (row: NoteRow): WorkNote => ({
  id: row.id,
  parentId: row.parentId,
  position: row.position,
  title: row.title,
  body: row.body,
  tags: row.tags,
  inbox: row.inbox,
  archivedAt: row.archivedAt,
  deletedAt: row.deletedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/** The same order as the tree on screen (shared/domain/work.ts). */
const byPosition = (a: WorkNote, b: WorkNote) =>
  a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/** In the tree: not in the inbox, the archive or the trash. */
const inTree = (note: WorkNote) => !note.inbox && !note.archivedAt && !note.deletedAt;

const notFound = () => new WorkError('not-found', 'Anotação não encontrada.');

async function allNotes(db: Db, personId: number): Promise<WorkNote[]> {
  const rows = await db
    .select()
    .from(workNote)
    .where(eq(workNote.personId, personId))
    .orderBy(asc(workNote.position), asc(workNote.createdAt), asc(workNote.id));
  return rows.map(toNote);
}

async function noteOf(db: Db, personId: number, id: string): Promise<WorkNote | null> {
  const row = await db
    .select()
    .from(workNote)
    .where(and(eq(workNote.personId, personId), eq(workNote.id, id)))
    .get();
  return row ? toNote(row) : null;
}

/**
 * Deletes for good the notes that have been in the trash for more than
 * TRASH_DAYS, with the links that pointed to them. Children left behind (restored
 * on their own earlier) move to the top level.
 */
export async function purgeTrash(db: Db, personId: number, now: Date): Promise<string[]> {
  const expired = (await allNotes(db, personId)).filter((n) => isExpired(n, now)).map((n) => n.id);
  if (expired.length === 0) return [];
  await db
    .delete(workLink)
    .where(
      and(
        eq(workLink.personId, personId),
        or(
          and(eq(workLink.fromKind, 'note'), inArray(workLink.fromId, expired)),
          and(eq(workLink.toKind, 'note'), inArray(workLink.toId, expired)),
        ),
      ),
    );
  await db
    .update(workNote)
    .set({ parentId: null })
    .where(and(eq(workNote.personId, personId), inArray(workNote.parentId, expired)));
  await db
    .delete(workNote)
    .where(and(eq(workNote.personId, personId), inArray(workNote.id, expired)));
  return expired;
}

/** Every note of the person: the tree, the inbox, the archive and the trash. */
export async function listNotes(db: Db, personId: number, now: Date): Promise<WorkNote[]> {
  await purgeTrash(db, personId, now);
  return allNotes(db, personId);
}

async function nextPosition(db: Db, personId: number, parentId: string | null): Promise<number> {
  const row = await db
    .select({ last: max(workNote.position) })
    .from(workNote)
    .where(
      and(
        eq(workNote.personId, personId),
        parentId === null ? isNull(workNote.parentId) : eq(workNote.parentId, parentId),
      ),
    )
    .get();
  return row?.last === null || row?.last === undefined ? 0 : row.last + 1;
}

/**
 * Creates a note, at the end of its siblings. The id comes from the device, so a
 * resent note (the phone's offline queue) answers with the stored one and changes
 * nothing.
 */
export async function createNote(
  db: Db,
  personId: number,
  input: NoteCreate,
  now: Date,
): Promise<{ note: WorkNote; created: boolean }> {
  const existing = await db.select().from(workNote).where(eq(workNote.id, input.id)).get();
  if (existing) {
    if (existing.personId !== personId) {
      throw new WorkError('conflict', 'Este identificador de anotação já está em uso.');
    }
    return { note: toNote(existing), created: false };
  }
  if (input.parentId !== null && !(await noteOf(db, personId, input.parentId))) {
    throw new WorkError('invalid-parent', 'A anotação de cima não foi encontrada.');
  }
  const stamp = now.toISOString();
  const row = await db
    .insert(workNote)
    .values({
      id: input.id,
      personId,
      parentId: input.parentId,
      position: await nextPosition(db, personId, input.parentId),
      title: input.title,
      body: input.body,
      tags: input.tags,
      inbox: input.inbox,
      createdAt: stamp,
      updatedAt: stamp,
    })
    .returning()
    .get();
  if (!row) throw new Error('The note was not created.');
  return { note: toNote(row), created: true };
}

/**
 * Edits, moves, archives or reorders a note. A move or a new position renumbers
 * the siblings in the tree from 0, with the note at the place asked (or at the
 * end). A note never goes under itself or one of its own descendants.
 */
export async function patchNote(
  db: Db,
  personId: number,
  id: string,
  patch: NotePatch,
  now: Date,
): Promise<WorkNote> {
  const notes = await allNotes(db, personId);
  const current = notes.find((n) => n.id === id);
  if (!current) throw notFound();
  checkBase({ ...current }, patch, patch.base);

  const set: Partial<typeof workNote.$inferInsert> = { updatedAt: now.toISOString() };
  let parentId = current.parentId;
  if (patch.parentId !== undefined && patch.parentId !== current.parentId) {
    if (patch.parentId !== null) {
      if (!notes.some((n) => n.id === patch.parentId)) {
        throw new WorkError('invalid-parent', 'A anotação de cima não foi encontrada.');
      }
      if (branchIds(notes, id).includes(patch.parentId)) {
        throw new WorkError(
          'cycle',
          'Uma anotação não pode ficar dentro dela mesma nem de uma sub-anotação dela.',
        );
      }
    }
    parentId = patch.parentId;
    set.parentId = parentId;
  }
  if (patch.title !== undefined) set.title = patch.title;
  if (patch.body !== undefined) set.body = patch.body;
  if (patch.tags !== undefined) set.tags = patch.tags;
  if (patch.inbox !== undefined) set.inbox = patch.inbox;
  if (patch.archived === true && !current.archivedAt) set.archivedAt = now.toISOString();
  if (patch.archived === false) set.archivedAt = null;

  const leavesInbox = patch.inbox === false && current.inbox;
  const reorder = patch.position !== undefined || set.parentId !== undefined || leavesInbox;
  if (reorder) {
    const siblings = notes
      .filter((n) => n.id !== id && n.parentId === parentId && inTree(n))
      .sort(byPosition);
    const index = Math.min(patch.position ?? siblings.length, siblings.length);
    set.position = index;
    for (const [i, sibling] of siblings.entries()) {
      const position = i < index ? i : i + 1;
      if (sibling.position !== position) {
        await db
          .update(workNote)
          .set({ position })
          .where(and(eq(workNote.personId, personId), eq(workNote.id, sibling.id)));
      }
    }
  }

  await db
    .update(workNote)
    .set(set)
    .where(and(eq(workNote.personId, personId), eq(workNote.id, id)));
  return (await noteOf(db, personId, id))!;
}

/**
 * Moves a note and its whole branch to the trash. Notes of the branch already in
 * the trash keep their own date. Answers the ids that went to the trash with it.
 */
export async function trashNote(
  db: Db,
  personId: number,
  id: string,
  now: Date,
): Promise<string[]> {
  const notes = await allNotes(db, personId);
  const root = notes.find((n) => n.id === id);
  if (!root) throw notFound();
  const byId = new Map(notes.map((n) => [n.id, n]));
  const branch = branchIds(notes, id);
  if (root.deletedAt) {
    // Already in the trash: answer the branch that went with it, change nothing.
    return branch.filter((nid) => byId.get(nid)?.deletedAt === root.deletedAt);
  }
  const ids = branch.filter((nid) => !byId.get(nid)?.deletedAt);
  const stamp = now.toISOString();
  await db
    .update(workNote)
    .set({ deletedAt: stamp, updatedAt: stamp })
    .where(and(eq(workNote.personId, personId), inArray(workNote.id, ids)));
  return ids;
}

/**
 * Brings a note back from the trash, with the part of its branch that went to the
 * trash with it. If its parent is gone for good, it comes back at the top level.
 */
export async function restoreNote(
  db: Db,
  personId: number,
  id: string,
  now: Date,
): Promise<WorkNote> {
  const notes = await allNotes(db, personId);
  const root = notes.find((n) => n.id === id);
  if (!root) throw notFound();
  if (!root.deletedAt) return root;
  const byId = new Map(notes.map((n) => [n.id, n]));
  const ids = branchIds(notes, id).filter((nid) => byId.get(nid)?.deletedAt === root.deletedAt);
  const stamp = now.toISOString();
  await db
    .update(workNote)
    .set({ deletedAt: null, updatedAt: stamp })
    .where(and(eq(workNote.personId, personId), inArray(workNote.id, ids)));
  if (root.parentId !== null && !byId.has(root.parentId)) {
    await db
      .update(workNote)
      .set({ parentId: null })
      .where(and(eq(workNote.personId, personId), eq(workNote.id, id)));
  }
  return (await noteOf(db, personId, id))!;
}

// ---- Tickets ---------------------------------------------------------------

type TicketRow = typeof ticket.$inferSelect;

const ticketNotFound = () => new WorkError('not-found', 'Chamado não encontrado.');

const isOpen = (status: TicketStatus) => OPEN_STATUSES.includes(status);

const toSummary = (row: TicketRow): TicketSummary => ({
  id: row.id,
  title: row.title,
  type: row.type,
  category: row.category,
  room: row.room,
  status: row.status,
  priority: row.priority,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

/**
 * Open tickets first, the most urgent on top (then the most recently touched);
 * then the resolved and closed ones, the most recent first.
 */
export async function listTickets(db: Db, personId: number): Promise<TicketSummary[]> {
  const rows = await db.select().from(ticket).where(eq(ticket.personId, personId));
  return rows
    .map(toSummary)
    .sort(
      (a, b) =>
        Number(isOpen(b.status)) - Number(isOpen(a.status)) ||
        (isOpen(a.status) ? a.priority - b.priority : 0) ||
        b.updatedAt.localeCompare(a.updatedAt) ||
        b.id - a.id,
    );
}

async function ticketRow(db: Db, personId: number, id: number): Promise<TicketRow> {
  const row = await db
    .select()
    .from(ticket)
    .where(and(eq(ticket.personId, personId), eq(ticket.id, id)))
    .get();
  if (!row) throw ticketNotFound();
  return row;
}

/** A ticket with its timeline (oldest first) and its links, in both directions. */
export async function ticketView(db: Db, personId: number, id: number): Promise<TicketView> {
  const row = await ticketRow(db, personId, id);
  const events = await db
    .select()
    .from(ticketEvent)
    .where(and(eq(ticketEvent.personId, personId), eq(ticketEvent.ticketId, id)))
    .orderBy(asc(ticketEvent.at), asc(ticketEvent.id));
  const links = await db
    .select()
    .from(workLink)
    .where(
      and(
        eq(workLink.personId, personId),
        or(
          and(eq(workLink.fromKind, 'ticket'), eq(workLink.fromId, String(id))),
          and(eq(workLink.toKind, 'ticket'), eq(workLink.toId, String(id))),
        ),
      ),
    )
    .orderBy(asc(workLink.id));
  return {
    ...toSummary(row),
    description: row.description,
    requester: row.requester,
    impact: row.impact,
    urgency: row.urgency,
    steps: row.steps,
    tried: row.tried,
    solution: row.solution,
    cause: row.cause,
    minutes: row.minutes,
    resolvedAt: row.resolvedAt,
    events: events.map((e): TicketEvent => ({
      id: e.id,
      kind: e.kind,
      from: e.fromValue,
      to: e.toValue,
      text: e.text,
      at: e.at,
    })),
    links: links.map((l): WorkLink => ({
      fromKind: l.fromKind,
      fromId: l.fromId,
      toKind: l.toKind,
      toId: l.toId,
      excerpt: l.excerpt,
    })),
  };
}

const DESCRIPTION_MAX = 10_000;

/**
 * The description of a ticket made from a note when the person left it empty:
 * the selected excerpt (or the whole note), then a line saying where it came from.
 */
function descriptionFromNote(note: WorkNote, excerpt: string, language: Language): string {
  const name = note.title || (language === 'en' ? 'Untitled note' : 'Anotação sem título');
  const reference = language === 'en' ? `From the note “${name}”.` : `Da anotação “${name}”.`;
  const base = (excerpt || note.body).trim();
  if (!base) return reference;
  return `${base.slice(0, DESCRIPTION_MAX - reference.length - 2)}\n\n${reference}`;
}

/**
 * Creates a ticket: priority from impact × urgency, status "new" and a "created"
 * event. Made from a note, it keeps a link to the note with the excerpt quoted.
 */
export async function createTicket(
  db: Db,
  personId: number,
  input: TicketCreate,
  language: Language,
  now: Date,
): Promise<number> {
  const { source, ...fields } = input;
  if (fields.clientId) {
    const sent = await db
      .select({ id: ticket.id })
      .from(ticket)
      .where(and(eq(ticket.personId, personId), eq(ticket.clientId, fields.clientId)))
      .get();
    if (sent) return sent.id;
  }
  let description = fields.description;
  if (source) {
    const note = await noteOf(db, personId, source.id);
    if (!note) throw new WorkError('invalid-source', 'A anotação de origem não foi encontrada.');
    if (description === '') description = descriptionFromNote(note, source.excerpt ?? '', language);
  }
  const stamp = now.toISOString();
  const row = await db
    .insert(ticket)
    .values({
      ...fields,
      personId,
      description,
      priority: ticketPriority(fields.impact, fields.urgency),
      status: 'new',
      createdAt: stamp,
      updatedAt: stamp,
    })
    .returning({ id: ticket.id })
    .get();
  if (!row) throw new Error('The ticket was not created.');
  await db.insert(ticketEvent).values({
    personId,
    ticketId: row.id,
    kind: 'created',
    toValue: 'new',
    at: stamp,
  });
  if (source) {
    await db.insert(workLink).values({
      personId,
      fromKind: 'note',
      fromId: source.id,
      toKind: 'ticket',
      toId: String(row.id),
      excerpt: source.excerpt ?? '',
    });
  }
  return row.id;
}

/** The fields an "update" event lists by name. */
const TICKET_FIELDS = [
  'title',
  'description',
  'type',
  'requester',
  'room',
  'category',
  'impact',
  'urgency',
  'steps',
  'tried',
  'solution',
  'cause',
  'minutes',
] as const;

/**
 * Changes a ticket. Only the fields whose value really changed count: they make
 * one "update" event with their names, and a new status makes a "status" event.
 * Moving to resolved or closed from an open status stamps resolved_at; reopening
 * clears it. Nothing changed, nothing recorded.
 */
export async function patchTicket(
  db: Db,
  personId: number,
  id: number,
  patch: Partial<TicketPatch>,
  now: Date,
): Promise<void> {
  const current = await ticketRow(db, personId, id);
  checkBase(current, patch, patch.base);
  const set: Partial<typeof ticket.$inferInsert> = {};
  const changed: string[] = [];
  for (const field of TICKET_FIELDS) {
    const value = patch[field];
    if (value === undefined || value === current[field]) continue;
    (set as Record<string, unknown>)[field] = value;
    changed.push(field);
  }
  if (set.impact !== undefined || set.urgency !== undefined) {
    set.priority = ticketPriority(set.impact ?? current.impact, set.urgency ?? current.urgency);
  }
  const status =
    patch.status !== undefined && patch.status !== current.status ? patch.status : null;
  const stamp = now.toISOString();
  if (status) {
    set.status = status;
    if (isOpen(current.status) && !isOpen(status)) set.resolvedAt = stamp;
    if (!isOpen(current.status) && isOpen(status)) set.resolvedAt = null;
  }
  if (changed.length === 0 && !status) return;

  set.updatedAt = stamp;
  await db
    .update(ticket)
    .set(set)
    .where(and(eq(ticket.personId, personId), eq(ticket.id, id)));
  if (changed.length > 0) {
    await db.insert(ticketEvent).values({
      personId,
      ticketId: id,
      kind: 'update',
      toValue: changed.join(','),
      at: stamp,
    });
  }
  if (status) {
    await db.insert(ticketEvent).values({
      personId,
      ticketId: id,
      kind: 'status',
      fromValue: current.status,
      toValue: status,
      at: stamp,
    });
  }
}

/** A comment on the timeline of a ticket. */
export async function commentTicket(
  db: Db,
  personId: number,
  id: number,
  text: string,
  now: Date,
): Promise<void> {
  await ticketRow(db, personId, id);
  const stamp = now.toISOString();
  await db.insert(ticketEvent).values({ personId, ticketId: id, kind: 'comment', text, at: stamp });
  await db
    .update(ticket)
    .set({ updatedAt: stamp })
    .where(and(eq(ticket.personId, personId), eq(ticket.id, id)));
}
