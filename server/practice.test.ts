import { describe, expect, it } from 'vitest';
import { SAMPLE_ONBOARDING, THEME_PROFILE, testApp } from './test-helpers.ts';
import type { CardsOverview } from '../shared/schemas/review.ts';
import type {
  EditRoomView,
  PlacementBank,
  PlacementOutcome,
  PlacementTopic,
  UnpluggedSet,
} from '../shared/schemas/practice.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';

async function practiceApp(onboarding = SAMPLE_ONBOARDING) {
  const app = await testApp();
  await app.call('POST', '/api/people', onboarding);
  const answer = (
    exerciseId: string,
    correct: boolean,
    extra: { sessionId?: number | null; activityId?: string | null } = {},
  ) =>
    app.call('POST', '/api/attempts', {
      sessionId: extra.sessionId ?? null,
      exerciseId,
      activityId: extra.activityId ?? 'sql-select-where',
      topic: 'sql',
      exerciseType: 'multiple-choice',
      difficulty: 1,
      correct,
      score: correct ? 1 : 0,
      confidence: null,
      aiUse: 'none',
      hintsUsed: 0,
      timeMs: 4000,
      firstTry: true,
      answer: null,
    });
  return { ...app, answer };
}

describe('Sala de edição', () => {
  it('turns a wrong answer into one card and one take to redo', async () => {
    const { call, answer } = await practiceApp();
    await answer('sql-select-tudo', false);
    await answer('sql-select-tudo', false);

    const room = (await call('GET', '/api/edit-room')).json as EditRoomView;
    expect(room.pending.map((p) => [p.exercise.id, p.wrongs])).toEqual([['sql-select-tudo', 2]]);
    expect(room.pending[0]!.activityId).toBe('sql-select-where');

    const cards = (await call('GET', '/api/cards')).json as CardsOverview;
    const mistakes = cards.cards.filter((card) => card.origin === 'mistake');
    expect(mistakes).toHaveLength(1);
    expect(mistakes[0]!.front).toBe('O que a consulta SELECT * FROM alunos; devolve?');
    expect(mistakes[0]!.back).toContain('Todas as colunas de todas as linhas da tabela alunos');
  });

  it('a right retake clears the take but keeps the card', async () => {
    const { call, answer } = await practiceApp();
    await answer('sql-select-tudo', false);
    await answer('sql-select-tudo', true);
    const room = (await call('GET', '/api/edit-room')).json as EditRoomView;
    expect(room).toEqual({ pending: [], fixed: 1 });
    const cards = (await call('GET', '/api/cards')).json as CardsOverview;
    expect(cards.cards.filter((card) => card.origin === 'mistake')).toHaveLength(1);
  });

  it('shows the card of a mistake in the person’s current language', async () => {
    const { call, answer } = await practiceApp();
    await answer('sql-bug-null', false);
    await call('PUT', '/api/settings', { ...DEFAULT_SETTINGS, language: 'en' });
    const cards = (await call('GET', '/api/cards')).json as CardsOverview;
    const card = cards.cards.find((c) => c.origin === 'mistake')!;
    expect(card.front).toContain('An AI wrote this query');
    expect(card.front).toContain('WHERE telefone = NULL;');
    expect(card.back).toContain('Line 3: WHERE telefone IS NULL;');
  });

  it('does not count the answers of a placement test as mistakes', async () => {
    const { call, answer } = await practiceApp();
    const session = (
      await call('POST', '/api/sessions', {
        activityId: 'nivelamento-sql',
        kind: 'placement',
      })
    ).json as { id: number };
    await answer('sql-select-tudo', false, { sessionId: session.id, activityId: null });
    expect((await call('GET', '/api/edit-room')).json).toEqual({ pending: [], fixed: 0 });
    const cards = (await call('GET', '/api/cards')).json as CardsOverview;
    expect(cards.cards).toHaveLength(0);
  });
});

describe('nivelamento', () => {
  it('lists the fundamentals with a bank big enough, and serves one without open answers', async () => {
    const { call } = await practiceApp();
    const topics = (await call('GET', '/api/placement')).json as PlacementTopic[];
    expect(topics.find((t) => t.topic === 'sql')).toMatchObject({ last: null });
    const bank = (await call('GET', '/api/placement/sql')).json as PlacementBank;
    expect(bank.bank.length).toBeGreaterThanOrEqual(5);
    expect(bank.bank.every((e) => e.topic === 'sql' && e.type !== 'open-answer')).toBe(true);
    expect((await call('GET', '/api/placement/nada')).status).toBe(404);
  });

  it('saves the level from the content’s difficulties and offers the lessons below it', async () => {
    const { call } = await practiceApp();
    const bank = ((await call('GET', '/api/placement/sql')).json as PlacementBank).bank;
    const steps = bank.slice(0, 5).map((e) => ({ id: e.id, correct: e.difficulty <= 2 }));
    const res = await call('POST', '/api/placement/sql', { steps });
    expect(res.status).toBe(200);
    const outcome = res.json as PlacementOutcome;
    const right = bank.slice(0, 5).filter((e) => e.difficulty <= 2);
    expect(outcome).toMatchObject({ topic: 'sql', correct: right.length, total: 5 });
    expect(outcome.level).toBeGreaterThanOrEqual(1);
    if (outcome.level >= 2) {
      expect(outcome.skippable[0]).toEqual({
        id: 'sql-select-where',
        title: 'Buscar só o que interessa com SELECT e WHERE',
      });
    }
    const topics = (await call('GET', '/api/placement')).json as PlacementTopic[];
    expect(topics.find((t) => t.topic === 'sql')!.last).toMatchObject({ level: outcome.level });
  });

  it('refuses questions that are not in the bank or come twice', async () => {
    const { call } = await practiceApp();
    expect(
      (
        await call('POST', '/api/placement/sql', {
          steps: [{ id: 'git-add-arquivo', correct: true }],
        })
      ).status,
    ).toBe(400);
    const twice = [
      { id: 'sql-select-tudo', correct: true },
      { id: 'sql-select-tudo', correct: true },
    ];
    expect((await call('POST', '/api/placement/sql', { steps: twice })).status).toBe(400);
  });
});

describe('desplugada', () => {
  it('serves the same set all day, graded on the spot, the answered ones first', async () => {
    const { call, answer } = await practiceApp();
    await answer('git-add-arquivo', false, { activityId: 'git-primeiros-commits' });
    const first = (await call('GET', '/api/unplugged')).json as UnpluggedSet;
    const again = (await call('GET', '/api/unplugged')).json as UnpluggedSet;
    expect(first).toEqual(again);
    expect(first.exercises).toHaveLength(6);
    expect(first.exercises.every((e) => e.type !== 'open-answer')).toBe(true);
    expect(first.exercises.map((e) => e.id)).toContain('git-add-arquivo');
  });

  it('marks its answers as unplugged and gives the unplugged XP', async () => {
    const { call, answer } = await practiceApp();
    const session = (
      await call('POST', '/api/sessions', {
        activityId: 'desplugada',
        kind: 'unplugged',
      })
    ).json as { id: number };
    await answer('sql-select-tudo', true, { sessionId: session.id, activityId: null });
    const result = await call('POST', `/api/sessions/${session.id}/finish`, {
      minutes: 20,
      scenesCompleted: 0,
      completed: true,
    });
    expect((result.json as { xp: Array<{ type: string }> }).xp.map((g) => g.type)).toContain(
      'unplugged',
    );
    const backup = (await call('GET', '/api/backup')).json as {
      tables: { attempt: Array<{ unplugged: number }> };
    };
    expect(backup.tables.attempt.map((a) => a.unplugged)).toEqual([1]);
  });

  it('never asks for sound, which the person may not have', async () => {
    const { call } = await practiceApp({ ...SAMPLE_ONBOARDING, profile: THEME_PROFILE });
    const { exercises } = (await call('GET', '/api/unplugged')).json as UnpluggedSet;
    expect(exercises.length).toBeGreaterThan(0);
    expect(exercises.some((e) => e.type === 'dictation')).toBe(false);
  });
});
