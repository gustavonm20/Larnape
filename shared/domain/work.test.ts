import { describe, expect, it } from 'vitest';
import {
  branchIds,
  categoriesFor,
  isExpired,
  noteTree,
  searchNotes,
  sensitiveHints,
  ticketPriority,
  type NoteNode,
} from './work.ts';
import { TRASH_DAYS, type WorkNote } from '../schemas/work.ts';

const NOW = new Date('2026-12-21T15:00:00Z');

function note(id: string, extra: Partial<WorkNote> = {}): WorkNote {
  return {
    id,
    parentId: null,
    position: 0,
    title: id,
    body: '',
    tags: [],
    inbox: false,
    archivedAt: null,
    deletedAt: null,
    createdAt: '2026-12-21T12:00:00.000Z',
    updatedAt: '2026-12-21T12:00:00.000Z',
    ...extra,
  };
}

/** The tree as nested ids, easier to compare. */
const shape = (nodes: NoteNode[]): unknown[] =>
  nodes.map((n) => (n.children.length ? [n.note.id, shape(n.children)] : n.note.id));

describe('ticketPriority', () => {
  it('follows the 3 × 3 matrix: 1 critical to 5 planned', () => {
    expect(ticketPriority(1, 1)).toBe(1);
    expect(ticketPriority(1, 3)).toBe(3);
    expect(ticketPriority(3, 1)).toBe(3);
    expect(ticketPriority(2, 2)).toBe(3);
    expect(ticketPriority(1, 2)).toBe(2);
    expect(ticketPriority(3, 3)).toBe(5);
  });

  it('is symmetric in impact and urgency', () => {
    for (const a of [1, 2, 3] as const) {
      for (const b of [1, 2, 3] as const) expect(ticketPriority(a, b)).toBe(ticketPriority(b, a));
    }
  });
});

describe('noteTree', () => {
  it('orders siblings by position, then creation, then id', () => {
    const notes = [
      note('c', { position: 1 }),
      note('b', { position: 0, createdAt: '2026-12-21T13:00:00.000Z' }),
      note('a', { position: 0 }),
      note('a2', { parentId: 'a', position: 1 }),
      note('a1', { parentId: 'a', position: 0 }),
    ];
    expect(shape(noteTree(notes))).toEqual([['a', ['a1', 'a2']], 'b', 'c']);
  });

  it('shows at the top a note whose parent is gone, archived, in the inbox or deleted', () => {
    const notes = [
      note('orphan', { parentId: 'nowhere', position: 3 }),
      note('archived', { archivedAt: NOW.toISOString() }),
      note('under-archived', { parentId: 'archived', position: 1 }),
      note('quick', { inbox: true }),
      note('under-quick', { parentId: 'quick', position: 2 }),
      note('trashed', { deletedAt: NOW.toISOString() }),
    ];
    expect(shape(noteTree(notes))).toEqual(['under-archived', 'under-quick', 'orphan']);
  });

  it('is empty without notes', () => {
    expect(noteTree([])).toEqual([]);
  });
});

describe('branchIds', () => {
  const notes = [
    note('a'),
    note('b', { parentId: 'a' }),
    note('c', { parentId: 'b' }),
    note('d', { parentId: 'a' }),
    note('e'),
  ];

  it('lists a note and everything under it, the note first', () => {
    expect(branchIds(notes, 'a')).toEqual(['a', 'b', 'd', 'c']);
    expect(branchIds(notes, 'b')).toEqual(['b', 'c']);
    expect(branchIds(notes, 'e')).toEqual(['e']);
  });

  it('stops on a cycle in stored data instead of looping', () => {
    const looped = [note('x', { parentId: 'y' }), note('y', { parentId: 'x' })];
    expect(branchIds(looped, 'x')).toEqual(['x', 'y']);
  });
});

describe('searchNotes', () => {
  const notes = [
    note('1', { title: 'Configuração da impressora', body: 'Driver novo' }),
    note('2', { title: 'Reunião', body: 'IMPRESSORA do 2º andar', tags: ['rede'] }),
    note('3', { title: 'Impressão', deletedAt: NOW.toISOString() }),
    note('4', { title: 'VPN', tags: ['Acesso'] }),
  ];

  it('ignores case and accents, in titles, bodies and tags', () => {
    expect(searchNotes(notes, 'impressora').map((n) => n.id)).toEqual(['1', '2']);
    expect(searchNotes(notes, 'CONFIGURACAO').map((n) => n.id)).toEqual(['1']);
    expect(searchNotes(notes, 'reuniao rede').map((n) => n.id)).toEqual(['2']);
    expect(searchNotes(notes, 'acesso').map((n) => n.id)).toEqual(['4']);
  });

  it('needs every word, skips the trash and finds nothing for an empty query', () => {
    expect(searchNotes(notes, 'impressora vpn')).toEqual([]);
    expect(searchNotes(notes, 'impressao')).toEqual([]);
    expect(searchNotes(notes, '   ')).toEqual([]);
  });
});

describe('isExpired', () => {
  const days = TRASH_DAYS * 86_400_000;

  it('keeps a deleted note for exactly TRASH_DAYS, then lets it go', () => {
    const deletedAt = new Date(NOW.getTime() - days).toISOString();
    expect(isExpired({ deletedAt }, NOW)).toBe(false);
    expect(isExpired({ deletedAt }, new Date(NOW.getTime() + 1))).toBe(true);
  });

  it('never expires a note that is not in the trash', () => {
    expect(isExpired({ deletedAt: null }, new Date('2099-01-01T00:00:00Z'))).toBe(false);
  });
});

describe('sensitiveHints', () => {
  it('finds what looks like a password, a CPF or a card number', () => {
    expect(sensitiveHints('senha: abc123')).toEqual(['password']);
    expect(sensitiveHints('Password=hunter2')).toEqual(['password']);
    expect(sensitiveHints('CPF 123.456.789-09')).toEqual(['cpf']);
    expect(sensitiveHints('cartão 4111 1111 1111 1111')).toEqual(['card']);
  });

  it('stays quiet on ordinary work text', () => {
    expect(sensitiveHints('Troquei a senha do usuário pelo portal')).toEqual([]);
    expect(sensitiveHints('ping 192.168.0.1 e ipconfig /all')).toEqual([]);
    expect(sensitiveHints('')).toEqual([]);
  });
});

describe('categoriesFor', () => {
  it('suggests categories by area, support by default', () => {
    expect(categoriesFor([])).toContain('Impressora');
    expect(categoriesFor(['development'])).toContain('Deploy');
    expect(categoriesFor(['data', 'development'])).toContain('Relatório');
  });
});
