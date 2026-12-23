// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { emptyReview, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import type { QueueCard, ReviewQueue } from '../../../../shared/schemas/review.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function card(id: number, front: string, back: string): QueueCard {
  return {
    id,
    origin: 'deck',
    deckId: 'git-basico',
    topic: 'git',
    front,
    back,
    tags: ['git'],
    state: 'new',
    due: '2026-12-14T15:00:00.000Z',
    reps: 0,
    lapses: 0,
    suspended: false,
    editable: false,
    intervals: {
      again: { unit: 'minutes', value: 1 },
      hard: { unit: 'minutes', value: 6 },
      good: { unit: 'minutes', value: 10 },
      easy: { unit: 'days', value: 8 },
    },
  };
}

function queueOf(...cards: QueueCard[]): ReviewQueue {
  const review = emptyReview();
  return {
    ...review,
    queue: cards,
    counts: { ...review.counts, newToday: cards.length, total: cards.length },
  };
}

describe('Revisão', () => {
  it('invites to add decks when there are no cards', async () => {
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    renderApp('/ensaios');
    expect(await screen.findByText('Nenhum card ainda')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Escolher baralhos' }).getAttribute('href')).toBe(
      '/ensaios/baralhos',
    );
  });

  it('shows the front, then the answer and four answers with their intervals', async () => {
    const { calls } = installFakeApi({
      people: [fakePerson(1, SAMPLE_PROFILE)],
      review: queueOf(card(1, 'git status', 'Mostra o estado.'), card(2, 'git add', 'Prepara.')),
    });
    const user = userEvent.setup();
    renderApp('/ensaios');

    expect(await screen.findByText('git status')).toBeTruthy();
    expect(screen.queryByText('Mostra o estado.')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Mostrar resposta' }));
    expect(screen.getByText('Mostra o estado.')).toBeTruthy();
    const answers = within(screen.getByRole('group', { name: 'Como foi lembrar?' }));
    expect(answers.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'De novo1 min',
      'Difícil6 min',
      'Bom10 min',
      'Fácil8 d',
    ]);

    // The keyboard answers too: 3 is "Bom".
    await user.keyboard('3');
    expect(await screen.findByText('git add')).toBeTruthy();
    expect(screen.queryByText('Prepara.')).toBeNull();
    expect(calls.find((c) => c.path === '/api/review/1')?.body).toMatchObject({ rating: 'good' });
    expect(calls.some((c) => c.path === '/api/sessions')).toBe(true);

    // Space shows the next answer; the last answer ends the sitting.
    await user.keyboard(' ');
    expect(screen.getByText('Prepara.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /^Fácil/ }));
    expect(await screen.findByText('Revisão do dia concluída')).toBeTruthy();
    expect(screen.getByText(/Você respondeu 2 cards hoje/)).toBeTruthy();
    expect(calls.some((c) => c.path === '/api/sessions/1/finish')).toBe(true);
  });
});
