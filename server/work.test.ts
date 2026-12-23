import { describe, expect, it } from 'vitest';
import {
  FIXED_NOW,
  SAMPLE_ONBOARDING,
  THEME_PROFILE,
  freshDatabase,
  testApp,
} from './test-helpers.ts';
import { MIGRATIONS_DIR, openDatabase, runMigrations } from './db/database.ts';
import { exportBackup } from './services/backup.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';
import type { TicketSummary, TicketView, WorkNote } from '../shared/schemas/work.ts';

const WORK_TABLES = ['work_note', 'ticket', 'ticket_event', 'work_link'];
const DAY = 86_400_000;

/** A valid UUID (v4 layout) that is easy to read in a test. */
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Two people (1: the intern, 2: Bia) and a clock the test can move. */
async function workApp() {
  let now = FIXED_NOW;
  const app = await testApp(freshDatabase(), () => now);
  await app.call('POST', '/api/people', SAMPLE_ONBOARDING);
  await app.call('POST', '/api/people', { profile: THEME_PROFILE, settings: DEFAULT_SETTINGS });
  const later = (ms: number) => {
    now = new Date(now.getTime() + ms);
    return now.toISOString();
  };
  const as = (person: number) => ({
    get: (path: string) => app.call('GET', path, undefined, person),
    post: (path: string, body?: unknown) => app.call('POST', path, body ?? {}, person),
    patch: (path: string, body: unknown) => app.call('PATCH', path, body, person),
    del: (path: string) => app.call('DELETE', path, undefined, person),
  });
  const notes = async (person = 1) => (await as(person).get('/api/work/notes')).json as WorkNote[];
  return { ...app, later, as, notes, me: as(1), other: as(2) };
}

describe('work notes', () => {
  it('creates notes at the end of their siblings', async () => {
    const { me } = await workApp();
    const a = await me.post('/api/work/notes', { id: uuid(1), title: '  Procedimentos  ' });
    expect(a.status).toBe(201);
    expect(a.json).toMatchObject({
      id: uuid(1),
      parentId: null,
      position: 0,
      title: 'Procedimentos',
      body: '',
      tags: [],
      inbox: false,
      archivedAt: null,
      deletedAt: null,
      createdAt: FIXED_NOW.toISOString(),
      updatedAt: FIXED_NOW.toISOString(),
    });
    expect((await me.post('/api/work/notes', { id: uuid(2) })).json.position).toBe(1);
    const child = await me.post('/api/work/notes', { id: uuid(3), parentId: uuid(1) });
    expect(child.json).toMatchObject({ parentId: uuid(1), position: 0 });
  });

  it('answers a resent note with the stored one and changes nothing', async () => {
    const { me, notes } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1), title: 'Nota rápida', inbox: true });
    const again = await me.post('/api/work/notes', { id: uuid(1), title: 'Outra coisa' });
    expect(again.status).toBe(200);
    expect(again.json).toMatchObject({ title: 'Nota rápida', inbox: true });
    expect(await notes()).toHaveLength(1);
  });

  it('refuses an id another person has, a foreign parent and a bad body', async () => {
    const { me, other } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1) });
    expect(await other.post('/api/work/notes', { id: uuid(1) })).toMatchObject({
      status: 409,
      json: { error: 'conflict' },
    });
    expect(await other.post('/api/work/notes', { id: uuid(2), parentId: uuid(1) })).toMatchObject({
      status: 400,
      json: { error: 'invalid-parent' },
    });
    expect((await me.post('/api/work/notes', { id: 'not-a-uuid' })).status).toBe(400);
    expect((await me.post('/api/work/notes', { id: uuid(3), title: 'x'.repeat(201) })).status).toBe(
      400,
    );
  });

  it('keeps every person’s notes apart', async () => {
    const { me, other, notes } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1) });
    expect(await notes(2)).toEqual([]);
    for (const response of [
      await other.patch(`/api/work/notes/${uuid(1)}`, { title: 'x' }),
      await other.del(`/api/work/notes/${uuid(1)}`),
      await other.post(`/api/work/notes/${uuid(1)}/restore`),
    ]) {
      expect(response).toMatchObject({ status: 404, json: { error: 'not-found' } });
    }
    expect((await me.patch('/api/work/notes/abc', { title: 'x' })).status).toBe(404);
  });

  it('edits, archives and unarchives, updating the change date', async () => {
    const { me, later } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1), inbox: true });
    const at = later(60_000);
    const edited = await me.patch(`/api/work/notes/${uuid(1)}`, {
      title: 'Sem internet',
      body: '- [ ] ipconfig',
      tags: ['rede'],
      archived: true,
    });
    expect(edited.json).toMatchObject({
      title: 'Sem internet',
      body: '- [ ] ipconfig',
      tags: ['rede'],
      archivedAt: at,
      updatedAt: at,
      createdAt: FIXED_NOW.toISOString(),
    });
    const back = await me.patch(`/api/work/notes/${uuid(1)}`, { archived: false });
    expect(back.json.archivedAt).toBeNull();
    expect((await me.patch(`/api/work/notes/${uuid(1)}`, {})).status).toBe(400);
  });

  it('moves and reorders, renumbering the siblings from 0', async () => {
    const { me, notes } = await workApp();
    for (const n of [1, 2, 3]) await me.post('/api/work/notes', { id: uuid(n) });
    await me.patch(`/api/work/notes/${uuid(3)}`, { position: 0 });
    const order = (list: WorkNote[], parentId: string | null) =>
      list
        .filter((n) => n.parentId === parentId)
        .sort((a, b) => a.position - b.position)
        .map((n) => [n.id, n.position]);
    expect(order(await notes(), null)).toEqual([
      [uuid(3), 0],
      [uuid(1), 1],
      [uuid(2), 2],
    ]);

    await me.patch(`/api/work/notes/${uuid(2)}`, { parentId: uuid(1) });
    await me.patch(`/api/work/notes/${uuid(3)}`, { parentId: uuid(1), position: 0 });
    const after = await notes();
    expect(order(after, uuid(1))).toEqual([
      [uuid(3), 0],
      [uuid(2), 1],
    ]);
    expect(order(after, null)).toEqual([[uuid(1), 1]]);
  });

  it('refuses to move a note under itself or its own branch', async () => {
    const { me } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1) });
    await me.post('/api/work/notes', { id: uuid(2), parentId: uuid(1) });
    await me.post('/api/work/notes', { id: uuid(3), parentId: uuid(2) });
    for (const parentId of [uuid(1), uuid(3)]) {
      const response = await me.patch(`/api/work/notes/${uuid(1)}`, { parentId });
      expect(response).toMatchObject({ status: 400, json: { error: 'cycle' } });
      expect(response.json.message).toContain('dentro dela mesma');
    }
    expect((await me.patch(`/api/work/notes/${uuid(1)}`, { parentId: uuid(9) })).status).toBe(400);
  });

  it('trashes and restores a whole branch, keeping what was trashed before', async () => {
    const { me, later, notes } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1) });
    await me.post('/api/work/notes', { id: uuid(2), parentId: uuid(1) });
    await me.post('/api/work/notes', { id: uuid(3), parentId: uuid(2) });
    await me.post('/api/work/notes', { id: uuid(4), parentId: uuid(1) });

    const first = later(1000);
    expect((await me.del(`/api/work/notes/${uuid(4)}`)).json).toEqual({ ok: true, ids: [uuid(4)] });
    const second = later(1000);
    const trashed = await me.del(`/api/work/notes/${uuid(1)}`);
    expect(trashed.json).toEqual({ ok: true, ids: [uuid(1), uuid(2), uuid(3)] });
    const deletedAt = Object.fromEntries((await notes()).map((n) => [n.id, n.deletedAt]));
    expect(deletedAt).toEqual({
      [uuid(1)]: second,
      [uuid(2)]: second,
      [uuid(3)]: second,
      [uuid(4)]: first,
    });

    const restored = await me.post(`/api/work/notes/${uuid(1)}/restore`);
    expect(restored.json).toMatchObject({ id: uuid(1), deletedAt: null });
    const now = Object.fromEntries((await notes()).map((n) => [n.id, n.deletedAt]));
    expect(now).toEqual({ [uuid(1)]: null, [uuid(2)]: null, [uuid(3)]: null, [uuid(4)]: first });
  });

  it('deletes for good what stayed more than 30 days in the trash', async () => {
    const { me, later, notes } = await workApp();
    await me.post('/api/work/notes', { id: uuid(1), title: 'Velha' });
    await me.post('/api/work/notes', { id: uuid(2), parentId: uuid(1) });
    await me.post('/api/work/notes', { id: uuid(3), title: 'Fica' });
    const source = { kind: 'note', id: uuid(1), excerpt: 'trecho' };
    const made = await me.post('/api/work/tickets', { title: 'Chamado', source });
    await me.del(`/api/work/notes/${uuid(1)}`);

    later(30 * DAY);
    expect((await notes()).map((n) => n.id).sort()).toEqual([uuid(1), uuid(2), uuid(3)]);
    later(1);
    expect((await notes()).map((n) => n.id)).toEqual([uuid(3)]);
    expect((await me.get(`/api/work/tickets/${made.json.id}`)).json.links).toEqual([]);
  });
});

describe('work tickets', () => {
  it('does not make a second ticket when the same one is sent again', async () => {
    const { me, other } = await workApp();
    const body = { title: 'Sem rede', room: 'Sala 3', clientId: uuid(7) };
    const first = await me.post('/api/work/tickets', body);
    const again = await me.post('/api/work/tickets', body);
    expect(again.json.id).toBe(first.json.id);
    expect((await me.get('/api/work/tickets')).json).toHaveLength(1);
    // Another person may have the same id by chance: it is another ticket.
    expect((await other.post('/api/work/tickets', body)).json.id).not.toBe(first.json.id);
  });

  it('creates a ticket with the priority of the matrix and a "created" event', async () => {
    const { me } = await workApp();
    const made = await me.post('/api/work/tickets', {
      title: 'Sem internet no 2º andar',
      impact: 1,
      urgency: 1,
      category: 'Rede',
    });
    expect(made.status).toBe(201);
    const view = made.json as TicketView;
    expect(view).toMatchObject({
      title: 'Sem internet no 2º andar',
      type: 'service',
      room: '',
      category: 'Rede',
      impact: 1,
      urgency: 1,
      priority: 1,
      status: 'new',
      description: '',
      minutes: null,
      resolvedAt: null,
      links: [],
    });
    expect(view.events).toEqual([
      expect.objectContaining({ kind: 'created', from: null, to: 'new', text: '' }),
    ]);
    expect((await me.post('/api/work/tickets', { title: '  ' })).status).toBe(400);
  });

  it('lists open tickets by priority, then resolved and closed ones by date', async () => {
    const { me, later } = await workApp();
    const make = async (title: string, impact: number, urgency: number) => {
      later(1000);
      return (await me.post('/api/work/tickets', { title, impact, urgency })).json.id as number;
    };
    const low = await make('baixa', 3, 3);
    const high = await make('alta', 1, 2);
    const done = await make('resolvida', 1, 1);
    const high2 = await make('alta mais recente', 2, 1);
    later(1000);
    await me.patch(`/api/work/tickets/${done}`, { status: 'resolved' });

    const list = (await me.get('/api/work/tickets')).json as TicketSummary[];
    expect(list.map((t) => t.id)).toEqual([high2, high, low, done]);
    expect(list[0]).toEqual({
      id: high2,
      title: 'alta mais recente',
      type: 'service',
      category: '',
      room: '',
      status: 'new',
      priority: 2,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  it('records status changes and stamps resolved_at, keeping the other fields', async () => {
    const { me, later } = await workApp();
    const id = (
      await me.post('/api/work/tickets', {
        title: 'Impressora',
        description: 'Não imprime',
        type: 'task',
        impact: 1,
        urgency: 3,
        minutes: 15,
      })
    ).json.id as number;

    const resolvedAt = later(60_000);
    const resolved = (await me.patch(`/api/work/tickets/${id}`, { status: 'resolved' }))
      .json as TicketView;
    expect(resolved).toMatchObject({
      status: 'resolved',
      resolvedAt,
      updatedAt: resolvedAt,
      description: 'Não imprime',
      type: 'task',
      impact: 1,
      urgency: 3,
      priority: 3,
      minutes: 15,
    });
    expect(resolved.events.map((e) => [e.kind, e.from, e.to])).toEqual([
      ['created', null, 'new'],
      ['status', 'new', 'resolved'],
    ]);

    later(60_000);
    const closed = (await me.patch(`/api/work/tickets/${id}`, { status: 'closed' }))
      .json as TicketView;
    expect(closed.resolvedAt).toBe(resolvedAt);

    later(60_000);
    const reopened = (await me.patch(`/api/work/tickets/${id}`, { status: 'in-progress' }))
      .json as TicketView;
    expect(reopened.resolvedAt).toBeNull();
    expect(reopened.events.at(-1)).toMatchObject({
      kind: 'status',
      from: 'closed',
      to: 'in-progress',
    });
  });

  it('records one update with only the fields that really changed', async () => {
    const { me } = await workApp();
    const id = (await me.post('/api/work/tickets', { title: 'VPN', category: 'Rede' })).json
      .id as number;
    const updated = (
      await me.patch(`/api/work/tickets/${id}`, {
        title: 'VPN',
        category: 'Rede',
        impact: 1,
        solution: 'Reinstalei o cliente',
      })
    ).json as TicketView;
    expect(updated.priority).toBe(2);
    expect(updated.events.at(-1)).toMatchObject({
      kind: 'update',
      from: null,
      to: 'impact,solution',
    });

    const same = (await me.patch(`/api/work/tickets/${id}`, { title: 'VPN', impact: 1 }))
      .json as TicketView;
    expect(same.events).toHaveLength(2);
    expect(same.updatedAt).toBe(updated.updatedAt);

    const both = (await me.patch(`/api/work/tickets/${id}`, { status: 'waiting-user', urgency: 1 }))
      .json as TicketView;
    expect(both.priority).toBe(1);
    expect(both.events.slice(-2).map((e) => [e.kind, e.to])).toEqual([
      ['update', 'urgency'],
      ['status', 'waiting-user'],
    ]);
    expect((await me.patch(`/api/work/tickets/${id}`, {})).status).toBe(400);
    expect((await me.patch(`/api/work/tickets/${id}`, { status: 'done' })).status).toBe(400);
  });

  it('adds comments to the timeline', async () => {
    const { me, later } = await workApp();
    const id = (await me.post('/api/work/tickets', { title: 'E-mail' })).json.id as number;
    const at = later(5000);
    const view = (
      await me.post(`/api/work/tickets/${id}/comments`, { text: 'Liguei para o usuário' })
    ).json as TicketView;
    expect(view.events.at(-1)).toMatchObject({
      kind: 'comment',
      text: 'Liguei para o usuário',
      at,
    });
    expect(view.updatedAt).toBe(at);
    expect((await me.post(`/api/work/tickets/${id}/comments`, { text: ' ' })).status).toBe(400);
  });

  it('makes a ticket from a note or an excerpt, linked to it', async () => {
    const { me, other } = await workApp();
    await me.post('/api/work/notes', {
      id: uuid(1),
      title: 'Diário do turno',
      body: 'Impressora do RH travou.\nTroquei o toner.',
    });

    const fromExcerpt = (
      await me.post('/api/work/tickets', {
        title: 'Impressora do RH',
        source: { kind: 'note', id: uuid(1), excerpt: 'Impressora do RH travou.' },
      })
    ).json as TicketView;
    expect(fromExcerpt.description).toBe(
      'Impressora do RH travou.\n\nDa anotação “Diário do turno”.',
    );
    expect(fromExcerpt.links).toEqual([
      {
        fromKind: 'note',
        fromId: uuid(1),
        toKind: 'ticket',
        toId: String(fromExcerpt.id),
        excerpt: 'Impressora do RH travou.',
      },
    ]);

    const wholeNote = (
      await me.post('/api/work/tickets', { title: 'Toner', source: { kind: 'note', id: uuid(1) } })
    ).json as TicketView;
    expect(wholeNote.description).toBe(
      'Impressora do RH travou.\nTroquei o toner.\n\nDa anotação “Diário do turno”.',
    );
    expect(wholeNote.links[0]!.excerpt).toBe('');

    const written = (
      await me.post('/api/work/tickets', {
        title: 'Com descrição',
        description: 'Minha descrição',
        source: { kind: 'note', id: uuid(1), excerpt: 'Troquei o toner.' },
      })
    ).json as TicketView;
    expect(written.description).toBe('Minha descrição');

    const foreign = await other.post('/api/work/tickets', {
      title: 'De outra pessoa',
      source: { kind: 'note', id: uuid(1) },
    });
    expect(foreign).toMatchObject({ status: 400, json: { error: 'invalid-source' } });
    expect((await other.get('/api/work/tickets')).json).toEqual([]);
  });

  it('keeps every person’s tickets apart', async () => {
    const { me, other } = await workApp();
    const id = (await me.post('/api/work/tickets', { title: 'Só meu' })).json.id as number;
    for (const response of [
      await other.get(`/api/work/tickets/${id}`),
      await other.patch(`/api/work/tickets/${id}`, { status: 'closed' }),
      await other.post(`/api/work/tickets/${id}/comments`, { text: 'oi' }),
    ]) {
      expect(response).toMatchObject({ status: 404, json: { error: 'not-found' } });
    }
    expect((await other.get('/api/work/tickets')).json).toEqual([]);
    expect((await me.get('/api/work/tickets/abc')).status).toBe(404);
    expect((await me.get(`/api/work/tickets/${id}`)).json.status).toBe('new');
  });
});

describe('work and the rest of the app', () => {
  it('never writes to the study engine', async () => {
    const { me, call } = await workApp();
    const engine = ['study_session', 'attempt', 'xp_event', 'streak_day'];
    const pick = async () => {
      const tables = (await call('GET', '/api/backup')).json.tables;
      return Object.fromEntries(engine.map((t) => [t, tables[t]]));
    };
    const before = await pick();
    await me.post('/api/work/notes', { id: uuid(1), title: 'Nota' });
    const id = (await me.post('/api/work/tickets', { title: 'Chamado' })).json.id as number;
    await me.patch(`/api/work/tickets/${id}`, { status: 'resolved', minutes: 30 });
    await me.post(`/api/work/tickets/${id}/comments`, { text: 'Feito' });
    expect(await pick()).toEqual(before);
    for (const table of engine) expect(before[table]).toEqual([]);
  });

  it('exports a study-only backup with ?work=0 that imports back', async () => {
    const source = await workApp();
    await source.me.post('/api/work/notes', { id: uuid(1), title: 'Do trabalho' });
    await source.me.post('/api/work/tickets', { title: 'Chamado' });

    const full = await source.call('GET', '/api/backup');
    for (const table of WORK_TABLES) expect(full.json.tables).toHaveProperty(table);
    expect(full.json.tables.work_note).toHaveLength(1);

    const study = await source.call('GET', '/api/backup?work=0');
    expect(study.headers.get('content-disposition')).toContain('larnape-backup-estudo-2026-12-11');
    for (const table of WORK_TABLES) expect(study.json.tables).not.toHaveProperty(table);
    expect(study.json.tables.person).toHaveLength(2);

    const target = await testApp(freshDatabase());
    const imported = await target.call('POST', '/api/backup', study.json);
    expect(imported.status).toBe(200);
    const again = await target.call('GET', '/api/backup');
    for (const table of WORK_TABLES) expect(again.json.tables[table]).toEqual([]);
    const { tables: studyTables } = (await target.call('GET', '/api/backup?work=0')).json;
    expect(studyTables).toEqual(study.json.tables);
  });

  it('importing a study-only backup keeps the work notes and tickets already here', async () => {
    const app = await workApp();
    const study = await app.call('GET', '/api/backup?work=0');
    await app.me.post('/api/work/notes', { id: uuid(1), title: 'Escrita depois do backup' });
    await app.me.post('/api/work/tickets', { title: 'Chamado de depois' });
    expect((await app.call('POST', '/api/backup', study.json)).status).toBe(200);
    const after = (await app.call('GET', '/api/backup')).json.tables;
    expect(after.work_note).toHaveLength(1);
    expect(after.ticket).toHaveLength(1);
    expect(after.ticket_event).toHaveLength(1);
  });

  it('refuses a study-only backup that would leave someone’s work notes without an owner', async () => {
    const app = await workApp();
    await app.me.post('/api/work/notes', { id: uuid(1), title: 'Minha' });
    const other = await testApp(freshDatabase(), new Date('2026-12-20T15:00:00Z'));
    await other.call('POST', '/api/people', SAMPLE_ONBOARDING);
    const study = await other.call('GET', '/api/backup?work=0');
    expect((await app.call('POST', '/api/backup', study.json)).status).toBe(422);
    expect((await app.call('GET', '/api/backup')).json.tables.work_note).toHaveLength(1);
  });

  it('keeps work notes and tickets when the backup is older than the Modo Trabalho', async () => {
    const old = openDatabase(':memory:');
    runMigrations(old.sqlite, MIGRATIONS_DIR, 6);
    const source = await testApp(old);
    await source.call('POST', '/api/people', SAMPLE_ONBOARDING);
    const backup = exportBackup(old.sqlite, FIXED_NOW);

    const app = await testApp();
    await app.call('POST', '/api/people', SAMPLE_ONBOARDING);
    await app.call('POST', '/api/work/notes', { id: uuid(1), title: 'Só existe aqui' });
    await app.call('POST', '/api/work/tickets', { title: 'Também' });
    expect((await app.call('POST', '/api/backup', backup)).status).toBe(200);
    expect((await app.call('GET', '/api/work/notes')).json).toHaveLength(1);
    expect((await app.call('GET', '/api/work/tickets')).json).toHaveLength(1);
  });

  it('does not write over what another device changed in the meantime', async () => {
    const { me } = await workApp();
    const note = `/api/work/notes/${uuid(1)}`;
    await me.post('/api/work/notes', { id: uuid(1), title: 'Título', body: 'v1' });
    await me.patch(note, { body: 'v2', base: { body: 'v1' } });

    const late = await me.patch(note, { body: 'mine', base: { body: 'v1' } });
    expect(late).toMatchObject({ status: 409, json: { error: 'conflict' } });
    // The same change sent twice, and a change in another field, are not conflicts.
    expect((await me.patch(note, { body: 'v2', base: { body: 'v1' } })).status).toBe(200);
    expect((await me.patch(note, { title: 'Novo', base: { title: 'Título' } })).status).toBe(200);
    expect((await me.patch(note, { base: { body: 'v2' } })).status).toBe(400);

    const { id } = (await me.post('/api/work/tickets', { title: 'Chamado' })).json as {
      id: number;
    };
    const ticket = `/api/work/tickets/${id}`;
    await me.patch(ticket, { solution: 'a', base: { solution: '' } });
    expect((await me.patch(ticket, { solution: 'b', base: { solution: '' } })).status).toBe(409);
    expect((await me.patch(ticket, { minutes: 5, base: { minutes: null } })).status).toBe(200);
  });

  it('imports a backup from before the Modo Trabalho', async () => {
    const old = openDatabase(':memory:');
    runMigrations(old.sqlite, MIGRATIONS_DIR, 6);
    const source = await testApp(old);
    await source.call('POST', '/api/people', SAMPLE_ONBOARDING);
    const backup = exportBackup(old.sqlite, FIXED_NOW);
    expect(backup.schemaVersion).toBe(6);
    expect(backup.tables).not.toHaveProperty('work_note');

    const { call } = await testApp();
    expect((await call('POST', '/api/backup', backup)).status).toBe(200);
    expect((await call('GET', '/api/work/notes')).json).toEqual([]);
    const made = await call('POST', '/api/work/notes', { id: uuid(1) });
    expect(made.status).toBe(201);
  });
});
