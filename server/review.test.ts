import { describe, expect, it } from 'vitest';
import {
  FIXED_NOW,
  SAMPLE_ONBOARDING,
  SWITCHER_PROFILE,
  THEME_PROFILE,
  testApp,
} from './test-helpers.ts';
import type { CardsOverview, ReviewQueue } from '../shared/schemas/review.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';

const minutesLater = (m: number) => new Date(FIXED_NOW.getTime() + m * 60_000);

async function reviewApp(onboarding = SAMPLE_ONBOARDING) {
  let now = FIXED_NOW;
  const app = await testApp(undefined, () => now);
  await app.call('POST', '/api/people', onboarding);
  const setNow = (date: Date) => {
    now = date;
  };
  const queue = async () => (await app.call('GET', '/api/review')).json as ReviewQueue;
  const answer = async (id: number, rating: string) => {
    const res = await app.call('POST', `/api/review/${id}`, { rating, durationMs: 4000 });
    expect(res.status).toBe(200);
    return res.json as ReviewQueue;
  };
  return { ...app, setNow, queue, answer };
}

describe('decks', () => {
  it('lists the decks for the person and adds one only once', async () => {
    const { call } = await reviewApp();
    let overview = (await call('GET', '/api/cards')).json as CardsOverview;
    expect(overview.decks.map((d) => [d.id, d.added])).toEqual([
      ['git-basico', 0],
      ['sql-basico', 0],
    ]);
    expect(overview.decks[0]).toMatchObject({ name: 'Git do dia a dia (amostra)', sample: true });

    expect((await call('POST', '/api/decks/git-basico/add')).json).toEqual({ added: 10 });
    expect((await call('POST', '/api/decks/git-basico/add')).json).toEqual({ added: 0 });
    overview = (await call('GET', '/api/cards')).json as CardsOverview;
    expect(overview.decks[0]!.added).toBe(10);
    expect(overview.cards[0]).toMatchObject({
      origin: 'deck',
      front: 'git status',
      state: 'new',
      editable: false,
    });
    expect((await call('POST', '/api/decks/nada/add')).status).toBe(404);
  });

  it('shows deck cards in the person’s language', async () => {
    const { call } = await reviewApp({
      ...SAMPLE_ONBOARDING,
      settings: { ...DEFAULT_SETTINGS, language: 'en' },
    });
    await call('POST', '/api/decks/sql-basico/add');
    const overview = (await call('GET', '/api/cards')).json as CardsOverview;
    expect(overview.decks[1]!.name).toBe('Essential SQL (sample)');
    expect(overview.cards[0]!.front).toBe('What does WHERE filter?');
  });

  it('offers no tech decks for a theme outside technology', async () => {
    const { call } = await reviewApp({ ...SAMPLE_ONBOARDING, profile: THEME_PROFILE });
    expect(((await call('GET', '/api/cards')).json as CardsOverview).decks).toEqual([]);
  });
});

describe('the queue of the day', () => {
  it('brings at most 10 new cards a day and moves them through learning', async () => {
    const { call, queue, answer, setNow } = await reviewApp();
    await call('POST', '/api/decks/git-basico/add');
    await call('POST', '/api/decks/sql-basico/add');

    let q = await queue();
    expect(q.counts).toMatchObject({ due: 0, newToday: 10, newLimit: 10, total: 18 });
    expect(q.queue).toHaveLength(10);
    expect(q.queue[0]!.intervals.again).toEqual({ unit: 'minutes', value: 1 });

    // Answer the 10 new cards: they leave the queue for their learning step.
    for (const card of [...q.queue]) q = await answer(card.id, 'good');
    expect(q.counts).toMatchObject({ newToday: 0, reviewedToday: 10, due: 0 });
    // Nothing else today, so learning cards due within 20 minutes come early.
    expect(q.queue).toHaveLength(10);
    expect(q.queue.every((c) => c.state === 'learning')).toBe(true);

    // Later the same day they are due; "easy" sends one to review, days ahead.
    setNow(minutesLater(15));
    q = await queue();
    expect(q.counts.due).toBe(10);
    expect(q.dueByTopic).toEqual({ git: 10 });
    q = await answer(q.queue[0]!.id, 'easy');
    expect(q.counts.due).toBe(9);
    expect(q.nextDue).not.toBeNull();
  });

  it('keeps suspended cards out and lets own cards be edited, not deck cards', async () => {
    const { call, queue } = await reviewApp();
    await call('POST', '/api/decks/git-basico/add');
    const own = await call('POST', '/api/cards', {
      front: 'Ctrl + Shift + Esc',
      back: 'Abre o Gerenciador de Tarefas do Windows.',
      topic: 'linux',
    });
    expect(own.status).toBe(201);

    const first = (await queue()).queue[0]!;
    expect((await call('PATCH', `/api/cards/${first.id}`, { suspended: true })).status).toBe(200);
    const q = await queue();
    expect(q.queue.map((c) => c.id)).not.toContain(first.id);
    expect(q.counts.suspended).toBe(1);

    const edit = await call('PATCH', `/api/cards/${first.id}`, { front: 'outra coisa' });
    expect(edit).toMatchObject({ status: 409, json: { error: 'not-editable' } });
    expect(
      (await call('PATCH', `/api/cards/${own.json.id}`, { back: 'Gerenciador de Tarefas.' }))
        .status,
    ).toBe(200);
    const cards = ((await call('GET', '/api/cards')).json as CardsOverview).cards;
    expect(cards.find((c) => c.id === own.json.id)).toMatchObject({
      back: 'Gerenciador de Tarefas.',
      editable: true,
      origin: 'own',
    });

    expect((await call('DELETE', `/api/cards/${own.json.id}`)).status).toBe(200);
    expect((await call('DELETE', `/api/cards/${own.json.id}`)).status).toBe(404);
  });

  it('validates cards and answers', async () => {
    const { call } = await reviewApp();
    const bad = await call('POST', '/api/cards', { front: ' ', back: 'x', topic: 'astrologia' });
    expect(bad.status).toBe(400);
    expect(bad.json.issues).toEqual(
      expect.arrayContaining([
        { path: 'front', message: 'Escreva a frente do card.' },
        expect.objectContaining({ path: 'topic' }),
      ]),
    );
    const answer = await call('POST', '/api/review/1', { rating: 'perfect', durationMs: 1 });
    expect(answer.status).toBe(400);
    expect((await call('POST', '/api/review/99', { rating: 'good', durationMs: 1 })).status).toBe(
      404,
    );
  });

  it('never shows or answers another person’s cards', async () => {
    const { call } = await reviewApp();
    await call('POST', '/api/people', { ...SAMPLE_ONBOARDING, profile: SWITCHER_PROFILE });
    await call('POST', '/api/decks/git-basico/add', undefined, 1);
    const other = (await call('GET', '/api/review', undefined, 2)).json as ReviewQueue;
    expect(other.counts.total).toBe(0);
    const stolen = await call('POST', '/api/review/1', { rating: 'good', durationMs: 1 }, 2);
    expect(stolen.status).toBe(404);
  });
});

describe('Anki export', () => {
  it('exports every card that is not suspended, with tags', async () => {
    const { call } = await reviewApp();
    await call('POST', '/api/decks/sql-basico/add');
    await call('POST', '/api/cards', {
      front: 'Comando para ver o IP no Windows',
      back: 'ipconfig',
      topic: 'networking',
    });
    await call('PATCH', '/api/cards/2', { suspended: true });
    const res = await call('GET', '/api/cards/anki');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('charset=utf-8');
    expect(res.headers.get('Content-Disposition')).toContain('larnape-ensaios-2026-12-11.txt');
    const lines = res.text.trimEnd().split('\n');
    expect(lines.slice(0, 5)).toEqual([
      '#separator:Tab',
      '#html:false',
      '#columns:Frente\tVerso\tTags',
      '#tags column:3',
      '#tags:larnape',
    ]);
    // 8 SQL cards, minus the suspended one, plus the own card.
    expect(lines.slice(5)).toHaveLength(8);
    expect(lines[5]).toBe(
      'O que o WHERE filtra?\tAs linhas, antes de qualquer agrupamento.\tsql filtro',
    );
    expect(lines.at(-1)).toBe('Comando para ver o IP no Windows\tipconfig\tnetworking');
    expect(res.text).not.toContain('O que o HAVING filtra?');
  });
});
