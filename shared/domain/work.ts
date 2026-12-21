/**
 * Pure rules of the Modo Trabalho (Phase 2B): ticket priority, the note tree,
 * search and the trash. The "today" and "now" always come as parameters.
 */
import type { Area } from './catalog.ts';
import { TRASH_DAYS, type ImpactLevel, type TicketStatus, type WorkNote } from '../schemas/work.ts';

/**
 * Priority from impact × urgency, the 3 × 3 matrix used in service desks (ITIL):
 * 1 critical, 2 high, 3 medium, 4 low, 5 planned. Both scales go 1 (high) to 3 (low).
 */
export function ticketPriority(impact: ImpactLevel, urgency: ImpactLevel): number {
  return impact + urgency - 1;
}

/** Statuses where the ticket is still someone's to-do. */
export const OPEN_STATUSES: readonly TicketStatus[] = [
  'new',
  'in-progress',
  'waiting-user',
  'waiting-third',
];

/** Waiting on someone else: shown with the dashed edge of "not open yet" (v8 of the idea). */
export const WAITING_STATUSES: readonly TicketStatus[] = ['waiting-user', 'waiting-third'];

/**
 * Suggested categories by the area of the person's work (idea §2b). Portuguese
 * keys: the screen translates them. They stay editable: a ticket takes any text.
 */
export const CATEGORY_SUGGESTIONS: Record<'support' | 'dev' | 'data', readonly string[]> = {
  support: ['Hardware', 'Software', 'Rede', 'Acesso e conta', 'Impressora', 'E-mail', 'Outro'],
  dev: ['Bug', 'Melhoria', 'Deploy', 'Revisão de código', 'Outro'],
  data: ['Relatório', 'Carga de dados', 'Acesso a dados', 'Qualidade do dado', 'Outro'],
};

/** Which list of categories fits an area of interest; support is the default. */
export function categoriesFor(areas: readonly Area[]): readonly string[] {
  if (areas.some((a) => a === 'data')) return CATEGORY_SUGGESTIONS.data;
  if (areas.some((a) => a === 'development' || a === 'qa')) return CATEGORY_SUGGESTIONS.dev;
  return CATEGORY_SUGGESTIONS.support;
}

export interface NoteNode {
  note: WorkNote;
  children: NoteNode[];
}

const byPosition = (a: WorkNote, b: WorkNote) =>
  a.position - b.position || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);

/**
 * The tree of the notes that are not in the inbox, the archive or the trash.
 * A note whose parent is gone (deleted, archived, in the inbox) shows at the top
 * level, so nothing disappears by accident.
 */
export function noteTree(notes: readonly WorkNote[]): NoteNode[] {
  const live = notes.filter((n) => !n.inbox && !n.archivedAt && !n.deletedAt);
  const ids = new Set(live.map((n) => n.id));
  const build = (parentId: string | null): NoteNode[] =>
    live
      .filter((n) =>
        parentId === null ? n.parentId === null || !ids.has(n.parentId) : n.parentId === parentId,
      )
      .sort(byPosition)
      .map((note) => ({ note, children: build(note.id) }));
  return build(null);
}

/** The ids of a note and everything under it (to move or delete a branch). */
export function branchIds(notes: readonly WorkNote[], id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) {
    for (const n of notes) if (n.parentId === out[i] && !out.includes(n.id)) out.push(n.id);
  }
  return out;
}

/** Search in titles, bodies and tags, ignoring case and accents. */
export function searchNotes(notes: readonly WorkNote[], query: string): WorkNote[] {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return notes.filter((n) => {
    if (n.deletedAt) return false;
    const haystack = fold(`${n.title}\n${n.body}\n${n.tags.join(' ')}`);
    return words.every((w) => haystack.includes(w));
  });
}

/** A deleted note is gone for good after TRASH_DAYS. */
export function isExpired(note: Pick<WorkNote, 'deletedAt'>, now: Date): boolean {
  if (!note.deletedAt) return false;
  return now.getTime() - new Date(note.deletedAt).getTime() > TRASH_DAYS * 86_400_000;
}

/**
 * Patterns that look like a password, a CPF or a card number (idea §2: care with
 * sensitive data). The screen warns and suggests masking; it never blocks.
 */
export function sensitiveHints(text: string): Array<'password' | 'cpf' | 'card'> {
  const found = new Set<'password' | 'cpf' | 'card'>();
  if (/\b(senha|password|pwd)\s*[:=]\s*\S+/i.test(text)) found.add('password');
  if (/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(text)) found.add('cpf');
  if (/\b(?:\d[ -]?){13,16}\b/.test(text)) found.add('card');
  return [...found];
}
