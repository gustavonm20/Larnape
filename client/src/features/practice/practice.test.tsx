// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import { DEFAULT_SETTINGS } from '../../../../shared/schemas/profile.ts';
import type { ExerciseView } from '../../../../shared/schemas/episode.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** A choice whose right option is "Certa" (options are shuffled on screen). */
function choice(id: string, difficulty: number): ExerciseView {
  return {
    id,
    type: 'multiple-choice',
    topic: 'sql',
    difficulty,
    tags: [],
    prompt: `Pergunta ${id}`,
    explanation: `Porque sim (${id}).`,
    options: [
      { id: 'certa', text: 'Certa', correct: true },
      { id: 'errada', text: 'Errada', correct: false, feedback: 'Não é essa.' },
    ],
  };
}

const person = () => fakePerson(1, SAMPLE_PROFILE, { ...DEFAULT_SETTINGS, sound: false });

describe('Sala de edição', () => {
  it('lists the takes and redoes one, sent as a second try', async () => {
    const user = userEvent.setup();
    const { calls } = installFakeApi({
      people: [person()],
      editRoom: {
        pending: [
          { exercise: choice('sql-a', 1), activityId: 'amostra-sql-select', wrongs: 2, lastAt: '' },
        ],
        fixed: 1,
      },
    });
    renderApp('/sala-de-edicao');
    expect(await screen.findByText('1 tomada para refazer')).toBeTruthy();
    expect(screen.getByText(/2 tentativas que não deram certo/)).toBeTruthy();
    expect(screen.getByText('1 já refeita')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Refazer' }));
    await user.click(screen.getByText('Certa'));
    await user.click(screen.getByRole('button', { name: 'Conferir' }));
    expect((await screen.findAllByText('Certo!')).length).toBeGreaterThan(0);
    expect(calls.find((c) => c.path === '/api/sessions')?.body).toEqual({
      activityId: 'sala-de-edicao',
      kind: 'review',
    });
    const attempt = calls.find((c) => c.path === '/api/attempts');
    expect(attempt?.body).toMatchObject({
      exerciseId: 'sql-a',
      activityId: 'amostra-sql-select',
      firstTry: false,
      correct: true,
    });
  });

  it('says there is nothing to redo', async () => {
    installFakeApi({ people: [person()] });
    renderApp('/sala-de-edicao');
    expect(await screen.findByText('Nada para refazer')).toBeTruthy();
  });
});

describe('nivelamento', () => {
  it('asks without showing the result, then shows the level and offers to skip', async () => {
    const user = userEvent.setup();
    const bank = [1, 2, 2, 3, 3, 4, 4, 5].map((d, i) => choice(`sql-n${i}`, d));
    const { calls } = installFakeApi({
      people: [person()],
      placementBanks: { sql: bank },
      placementLevel: 3,
      skippable: [{ id: 'amostra-sql-select', title: 'SELECT e WHERE' }],
    });
    renderApp('/nivelamento/sql');
    await user.click(await screen.findByRole('button', { name: 'Começar o nivelamento' }));

    // Always right: up to 8 questions, nothing graded on screen, no AI question.
    for (let i = 0; i < 8; i++) {
      const asked = screen.queryByRole('button', { name: 'Conferir' });
      if (!asked) break;
      expect(screen.queryByRole('combobox', { name: 'Usou IA nesta resposta?' })).toBeNull();
      await user.click(screen.getByText('Certa'));
      await user.click(asked);
      expect(screen.queryByText('Certo!')).toBeNull();
    }

    expect(await screen.findByRole('heading', { name: 'Nível 3 de 5' })).toBeTruthy();
    const saved = calls.find((c) => c.method === 'POST' && c.path === '/api/placement/sql');
    const steps = (saved?.body as { steps: Array<{ correct: boolean }> }).steps;
    expect(steps.length).toBeGreaterThanOrEqual(5);
    expect(steps.every((s) => s.correct)).toBe(true);
    expect(calls.find((c) => c.path === '/api/sessions')?.body).toEqual({
      activityId: 'nivelamento-sql',
      kind: 'placement',
    });

    await user.click(screen.getByRole('button', { name: 'Pular estes episódios' }));
    expect(await screen.findByText(/eles contam como feitos/)).toBeTruthy();
    expect(calls.some((c) => c.path === '/api/activities/amostra-sql-select/skip')).toBe(true);
  });
});

describe('desplugada', () => {
  it('runs the set without AI or on-the-spot grading and ends with the result', async () => {
    const user = userEvent.setup();
    const { calls } = installFakeApi({
      people: [person()],
      unplugged: [choice('sql-x', 1), choice('sql-y', 2)],
    });
    renderApp('/desplugada');
    await user.click(await screen.findByRole('button', { name: 'Começar a desplugada' }));

    await user.click(screen.getByText('Certa'));
    await user.click(screen.getByRole('button', { name: 'Conferir' }));
    await user.click(await screen.findByText('Errada'));
    await user.click(screen.getByRole('button', { name: 'Conferir' }));

    expect(await screen.findByRole('heading', { name: '1 de 2 sem ajuda' })).toBeTruthy();
    expect(calls.find((c) => c.path === '/api/sessions')?.body).toEqual({
      activityId: 'desplugada',
      kind: 'unplugged',
    });
    const attempts = calls.filter((c) => c.path === '/api/attempts').map((c) => c.body);
    expect(attempts).toEqual([
      expect.objectContaining({ exerciseId: 'sql-x', correct: true, aiUse: 'none' }),
      expect.objectContaining({ exerciseId: 'sql-y', correct: false, aiUse: 'none' }),
    ]);
    expect(calls.find((c) => c.path === '/api/sessions/1/finish')?.body).toMatchObject({
      completed: true,
    });
  });
});
