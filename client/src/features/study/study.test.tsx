// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TODAY, installFakeApi, renderApp } from '../../test/render.tsx';
import { choice, lessonPage, lessonSummary, quietPerson, topicPage } from './testLesson.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

type User = ReturnType<typeof userEvent.setup>;

/** Answers the exercise inside `where`, the one on screen. */
async function answer(user: User, where: HTMLElement, option: 'Certa' | 'Errada') {
  await user.click(within(where).getByText(option));
  await user.click(within(where).getByRole('button', { name: 'Conferir' }));
}

describe('topic page', () => {
  it('opens every lesson, whatever was done, each group once', async () => {
    installFakeApi({ people: [quietPerson()], topics: { sql: topicPage() } });
    renderApp('/temas/sql');
    expect(await screen.findByRole('heading', { level: 1, name: /SQL/ })).toBeTruthy();
    for (const id of ['sql-um', 'sql-dois', 'sql-tres']) {
      const links = screen.getAllByRole('link', { name: `Lição ${id}` });
      expect(links[0]!.getAttribute('href')).toBe(`/licao/${id}`);
    }
    // "Consultar" holds the first and the third lesson, with another group between them.
    expect(screen.getAllByRole('heading', { name: 'Consultar' })).toHaveLength(1);
    expect(screen.getByText(/Nada fica trancado/)).toBeTruthy();
    expect(screen.getByText('Concluída')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Começar a lição' }).getAttribute('href')).toBe(
      '/licao/sql-dois',
    );
  });

  it('sends the English topic to its own page', async () => {
    const lessons = [lessonSummary('ingles-ola', { topic: 'english' })];
    installFakeApi({
      people: [quietPerson()],
      topics: { english: topicPage({ topic: 'english', lessons, videos: [] }) },
    });
    const { router } = renderApp('/temas/english');
    expect(await screen.findByRole('heading', { level: 1, name: 'Inglês' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/ingles');
    // Every mark of the pronunciation notes became bold: none is left on screen.
    const sounds = screen.getByRole('region', { name: /^Pronúncia/ });
    expect(sounds.textContent).toContain('O i de ship é curto');
    expect(sounds.textContent).not.toContain('**');
    expect(screen.getByRole('link', { name: 'Treinar o ouvido' }).getAttribute('href')).toBe(
      '/treino/english',
    );
  });

  it('asks nothing from YouTube until the click', async () => {
    const user = userEvent.setup();
    installFakeApi({ people: [quietPerson()], topics: { sql: topicPage() } });
    const { container } = renderApp('/temas/sql');
    const watch = await screen.findByRole('button', { name: 'Assistir aqui: Vídeo de teste' });
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.innerHTML).not.toMatch(/ytimg|youtube-nocookie/);
    const link = screen.getByRole('link', { name: /Abrir no YouTube/ });
    expect(link.getAttribute('href')).toBe('https://www.youtube.com/watch?v=aaaaaaaaaaa');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');

    await user.click(watch);
    expect(container.querySelector('iframe')?.getAttribute('src')).toMatch(
      /^https:\/\/www\.youtube-nocookie\.com\/embed\/aaaaaaaaaaa/,
    );
  });
});

describe('lesson', () => {
  it('goes from the reading to the summary, sending the session and the answers', async () => {
    const user = userEvent.setup();
    const { calls } = installFakeApi({
      people: [quietPerson()],
      lessons: { 'sql-um': lessonPage() },
    });
    renderApp('/licao/sql-um');

    const learn = await screen.findByRole('region', { name: 'Aprender' });
    expect(calls.some((c) => c.path === '/api/sessions')).toBe(false);
    await answer(user, learn, 'Certa');
    expect(within(learn).getAllByText('Certo!').length).toBeGreaterThan(0);

    await user.click(within(learn).getByRole('button', { name: 'Ir para a prática' }));
    const practice = screen.getByRole('region', { name: 'Praticar' });
    expect(document.activeElement).toBe(practice);
    expect(within(practice).getByText('Exercício 1 de 2')).toBeTruthy();
    await answer(user, practice, 'Errada');
    expect(within(practice).getByText('Não é essa.')).toBeTruthy();
    await user.click(within(practice).getByRole('button', { name: 'Próximo exercício' }));
    await answer(user, practice, 'Certa');
    await user.click(within(practice).getByRole('button', { name: 'Ver como foi' }));

    expect(within(practice).getByRole('heading', { name: 'Você acertou 1 de 2' })).toBeTruthy();
    await user.click(within(practice).getByRole('button', { name: 'Ver o resumo' }));
    const summary = screen.getByRole('region', { name: 'Resumo' });
    expect(await within(summary).findByText('Lição concluída')).toBeTruthy();
    expect(within(summary).getByText('Leve isto.')).toBeTruthy();
    expect(within(summary).getByRole('link', { name: 'Lição dois' }).getAttribute('href')).toBe(
      '/licao/sql-dois',
    );

    expect(calls.find((c) => c.path === '/api/sessions')?.body).toEqual({
      activityId: 'sql-um',
      kind: 'regular',
    });
    expect(calls.filter((c) => c.path === '/api/attempts').map((c) => c.body)).toEqual([
      expect.objectContaining({ exerciseId: 'sql-um-check', correct: true, sessionId: 1 }),
      expect.objectContaining({
        exerciseId: 'sql-um-a',
        correct: false,
        firstTry: true,
        confidence: null,
        aiUse: 'none',
      }),
      expect.objectContaining({ exerciseId: 'sql-um-b', correct: true }),
    ]);
    expect(calls.find((c) => c.path === '/api/sessions/1/finish')?.body).toMatchObject({
      completed: true,
      scenesCompleted: 5,
    });
  });

  it('redoes only the wrong ones, as a second try, without ending the lesson twice', async () => {
    const user = userEvent.setup();
    const { calls } = installFakeApi({
      people: [quietPerson()],
      lessons: { 'sql-um': lessonPage() },
    });
    renderApp('/licao/sql-um');
    // Every step is open: straight to the practice, without reading.
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    const practice = screen.getByRole('region', { name: 'Praticar' });
    await answer(user, practice, 'Errada');
    await user.click(within(practice).getByRole('button', { name: 'Próximo exercício' }));
    await answer(user, practice, 'Certa');
    await user.click(within(practice).getByRole('button', { name: 'Ver como foi' }));

    await user.click(within(practice).getByRole('button', { name: 'Refazer só os que errei (1)' }));
    expect(within(practice).getByText('Exercício 1 de 1')).toBeTruthy();
    expect(within(practice).getByRole('heading', { name: 'Pergunta sql-um-a' })).toBeTruthy();
    await answer(user, practice, 'Certa');
    await user.click(within(practice).getByRole('button', { name: 'Ver como foi' }));
    expect(within(practice).getByRole('heading', { name: 'Você acertou 2 de 2' })).toBeTruthy();

    await waitFor(() =>
      expect(calls.filter((c) => c.path === '/api/attempts').at(-1)?.body).toMatchObject({
        exerciseId: 'sql-um-a',
        firstTry: false,
      }),
    );
    expect(calls.filter((c) => c.path === '/api/sessions/1/finish')).toHaveLength(1);
  });

  it('goes on from the same exercise on the next visit', async () => {
    const user = userEvent.setup();
    installFakeApi({ people: [quietPerson()], lessons: { 'sql-um': lessonPage() } });
    renderApp('/licao/sql-um');
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    await answer(user, screen.getByRole('region', { name: 'Praticar' }), 'Certa');
    cleanup();

    renderApp('/licao/sql-um');
    const practice = await screen.findByRole('region', { name: 'Praticar' });
    expect(within(practice).getByText('Exercício 2 de 2')).toBeTruthy();
    expect(within(practice).getByRole('heading', { name: 'Pergunta sql-um-b' })).toBeTruthy();
  });
});

/** The PC goes away for the next requests to a path, as many times as asked. */
function failNext(path: string, times: number) {
  const real = globalThis.fetch;
  let left = times;
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (left > 0 && url.endsWith(path)) {
      left--;
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    return real(input, init);
  });
}

describe('lesson with a bad connection', () => {
  it('asks again, on the next visit, the answer that did not arrive', async () => {
    const user = userEvent.setup();
    installFakeApi({ people: [quietPerson()], lessons: { 'sql-um': lessonPage() } });
    renderApp('/licao/sql-um');
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    failNext('/api/attempts', 5);
    await answer(user, screen.getByRole('region', { name: 'Praticar' }), 'Certa');
    await waitFor(() =>
      expect(Object.values({ ...localStorage }).join()).not.toContain('"sql-um-a":true'),
    );
    cleanup();

    renderApp('/licao/sql-um');
    const practice = await screen.findByRole('region', { name: 'Praticar' });
    expect(within(practice).getByText('Exercício 1 de 2')).toBeTruthy();
  });

  it('ends the same session when the end is sent again, with the lost answer', async () => {
    const user = userEvent.setup();
    const { calls } = installFakeApi({
      people: [quietPerson()],
      lessons: { 'sql-um': lessonPage() },
    });
    renderApp('/licao/sql-um');
    await user.click(await screen.findByRole('button', { name: 'Praticar' }));
    failNext('/api/attempts', 1);
    const practice = screen.getByRole('region', { name: 'Praticar' });
    await answer(user, practice, 'Certa');
    await user.click(within(practice).getByRole('button', { name: 'Próximo exercício' }));
    await answer(user, practice, 'Certa');
    failNext('/api/sessions/1/finish', 1);
    await user.click(within(practice).getByRole('button', { name: 'Ver como foi' }));
    await user.click(within(practice).getByRole('button', { name: 'Ver o resumo' }));
    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByRole('heading', { name: 'Lição concluída' })).toBeTruthy();
    expect(calls.filter((c) => c.path === '/api/sessions')).toHaveLength(1);
    expect(
      calls
        .filter((c) => c.path === '/api/attempts')
        .map((c) => (c.body as { exerciseId: string }).exerciseId)
        .sort(),
    ).toEqual(['sql-um-a', 'sql-um-b']);
  });
});

describe('lesson video', () => {
  it('stops when the step is left', async () => {
    const user = userEvent.setup();
    installFakeApi({ people: [quietPerson()], lessons: { 'sql-um': lessonPage() } });
    const { container } = renderApp('/licao/sql-um');
    await user.click(await screen.findByRole('button', { name: 'Assistir aqui: Vídeo de teste' }));
    expect(container.querySelector('iframe')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Resumo' }));
    expect(container.querySelector('iframe')).toBeNull();
  });
});

describe('practice round', () => {
  it('saves the round, points to the lesson to see again and mixes another one', async () => {
    const user = userEvent.setup();
    const { state, calls } = installFakeApi({
      people: [quietPerson()],
      topics: { sql: topicPage() },
      practice: { sql: { topic: 'sql', exercises: [choice('sql-dois-a')] } },
    });
    const { container } = renderApp('/treino/sql');
    await screen.findByRole('heading', { name: 'Pergunta sql-dois-a' });
    await answer(user, container, 'Errada');
    await user.click(screen.getByRole('button', { name: 'Ver como foi' }));

    expect(await screen.findByRole('heading', { name: 'Você acertou 0 de 1' })).toBeTruthy();
    expect((await screen.findByRole('link', { name: 'Lição sql-dois' })).getAttribute('href')).toBe(
      '/licao/sql-dois',
    );
    expect(calls.find((c) => c.path === '/api/sessions')?.body).toEqual({
      activityId: 'treino-sql',
      kind: 'reinforcement',
    });

    state.practice = { sql: { topic: 'sql', exercises: [choice('sql-tres-a')] } };
    const another = screen.getByRole('button', { name: 'Mais uma rodada' });
    await waitFor(() => expect(another).toHaveProperty('disabled', false));
    await user.click(another);
    expect(await screen.findByRole('heading', { name: 'Pergunta sql-tres-a' })).toBeTruthy();
    // The answer was there before the new mix was asked for.
    const order = calls.map((c) => c.path);
    expect(order.lastIndexOf('/api/practice/sql')).toBeGreaterThan(order.indexOf('/api/attempts'));
    expect(calls.find((c) => c.path === '/api/sessions/1/finish')?.body).toMatchObject({
      scenesCompleted: 2,
      completed: true,
    });
  });

  it('keeps its exercises when the server would mix again', async () => {
    const user = userEvent.setup();
    const { state, calls } = installFakeApi({
      people: [quietPerson()],
      topics: { sql: topicPage() },
      practice: { sql: { topic: 'sql', exercises: [choice('sql-dois-a')] } },
    });
    const { container } = renderApp('/treino/sql');
    await screen.findByRole('heading', { name: 'Pergunta sql-dois-a' });
    await answer(user, container, 'Certa');
    state.practice = { sql: { topic: 'sql', exercises: [choice('sql-tres-a')] } };
    // Changing the sound saves the settings and asks the server for everything again.
    await user.click(screen.getAllByRole('button', { name: /os sons$/ })[0]!);
    await waitFor(() =>
      expect(calls.filter((c) => c.path === '/api/practice/sql').length).toBeGreaterThan(1),
    );
    await user.click(screen.getByRole('button', { name: 'Ver como foi' }));
    expect(await screen.findByRole('heading', { name: 'Você acertou 1 de 1' })).toBeTruthy();
  });

  it('invites to a first lesson when there is nothing to mix', async () => {
    installFakeApi({
      people: [quietPerson()],
      practice: { mixed: { topic: 'mixed', exercises: [] } },
      study: { today: TODAY, restDay: false, recommended: null, topics: [] },
    });
    renderApp('/treino/mixed');
    expect(await screen.findByText(/Faça uma lição/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Escolher um tema' })).toBeTruthy();
  });
});
