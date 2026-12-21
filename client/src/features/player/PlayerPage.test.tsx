// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import { DEFAULT_SETTINGS } from '../../../../shared/schemas/profile.ts';
import type { PlayableEpisode } from '../../../../shared/schemas/episode.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const EPISODE: PlayableEpisode = {
  minutes: 40,
  examMode: false,
  scenes: { previously: 3, rehearsal: 6, content: 13, practice: 15, finalCut: 3 },
  episode: {
    id: 'amostra-git',
    topic: 'git',
    sample: true,
    level: 1,
    title: 'Os primeiros commits',
    objectives: ['Executar o fluxo add e commit'],
    previously: 'O Git guarda o histórico em commits.',
    content: [
      { text: 'Uma mudança passa por três lugares.' },
      { code: 'git status', lang: 'bash' },
    ],
    finalCut: ['git add prepara, git commit grava.'],
    rehearsal: [
      {
        id: 'git-status-mostra',
        type: 'multiple-choice',
        topic: 'git',
        difficulty: 1,
        tags: [],
        prompt: 'O que o git status mostra?',
        explanation: 'O git status é o "onde estou agora".',
        options: [
          { id: 'estado', text: 'O estado dos arquivos', correct: true },
          {
            id: 'historico',
            text: 'A lista dos commits',
            correct: false,
            feedback: 'O histórico aparece com git log.',
          },
        ],
      },
    ],
    practice: [
      {
        id: 'git-add-arquivo',
        type: 'type-command',
        topic: 'git',
        difficulty: 1,
        tags: [],
        shell: 'bash',
        prompt: 'Prepare o arquivo notas.md.',
        explanation: 'git add notas.md prepara o arquivo.',
        accept: ['git add notas.md'],
        near: [
          { answer: 'git commit notas.md', feedback: 'Primeiro o arquivo precisa ser preparado.' },
        ],
        wrongFeedback: 'O comando é git add.',
      },
    ],
  },
};

function setup(settings = { ...DEFAULT_SETTINGS, autoplayNext: false, sound: false }) {
  return installFakeApi({
    people: [fakePerson(1, SAMPLE_PROFILE, settings)],
    playable: { 'amostra-git': EPISODE },
  });
}

describe('player', () => {
  it('plays the five scenes, records each answer and shows the summary', async () => {
    const user = userEvent.setup();
    const { calls } = setup();
    renderApp('/episodio/amostra-git');

    // 1. Anteriormente em…
    expect(await screen.findByRole('heading', { name: 'Anteriormente em…' })).toBeTruthy();
    expect(screen.getByText('Executar o fluxo add e commit')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Começar' }));
    expect(calls.some((c) => c.method === 'POST' && c.path === '/api/sessions')).toBe(true);

    // Between scenes: autoplay is off, so it waits for a click.
    expect(screen.getByText('Próxima cena: Ensaio.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ir agora' }));

    // 2. Ensaio: a choice, picked with a number key, checked with Enter. Options are
    // shuffled (never in the written order), so the right one of two is shown second.
    expect(await screen.findByRole('heading', { name: 'O que o git status mostra?' })).toBeTruthy();
    await user.keyboard('2');
    await user.keyboard('{Enter}');
    expect((await screen.findAllByText('Certo!')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Fechar a cena' }));
    await user.click(screen.getByRole('button', { name: 'Ir agora' }));

    // 3. Conteúdo
    expect(screen.getByText('Uma mudança passa por três lugares.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Terminei de ler' }));
    await user.click(screen.getByRole('button', { name: 'Ir agora' }));

    // 4. Prática: a near miss gets its own note, the right answer and the reason.
    await user.type(screen.getByRole('textbox', { name: 'Comando' }), 'git commit notas.md');
    await user.click(screen.getByRole('button', { name: 'Conferir' }));
    expect(await screen.findByText('Primeiro o arquivo precisa ser preparado.')).toBeTruthy();
    expect(screen.getAllByText('Ainda não. Vale rever o porquê.').length).toBeGreaterThan(0);
    expect(screen.getByText('git add notas.md prepara o arquivo.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Fechar a cena' }));
    await user.click(screen.getByRole('button', { name: 'Ir agora' }));

    // 5. Corte final
    expect(screen.getByText('git add prepara, git commit grava.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Terminar o episódio' }));

    expect(await screen.findByRole('heading', { name: 'Episódio concluído' })).toBeTruthy();
    expect(screen.getByText('1 de 2')).toBeTruthy();

    const attempts = calls.filter((c) => c.path === '/api/attempts').map((c) => c.body);
    expect(attempts).toEqual([
      expect.objectContaining({
        exerciseId: 'git-status-mostra',
        activityId: 'amostra-git',
        sessionId: 1,
        correct: true,
        score: 1,
        confidence: null,
        aiUse: 'none',
        exerciseType: 'multiple-choice',
      }),
      expect.objectContaining({ exerciseId: 'git-add-arquivo', correct: false }),
    ]);
    const finish = calls.find((c) => c.path === '/api/sessions/1/finish');
    expect(finish?.body).toMatchObject({ scenesCompleted: 5, completed: true });
  });

  it('records the confidence and the use of AI', async () => {
    const user = userEvent.setup();
    const { calls } = setup();
    renderApp('/episodio/amostra-git');
    await user.click(await screen.findByRole('button', { name: 'Começar' }));
    await user.click(screen.getByRole('button', { name: 'Ir agora' }));
    await user.click(screen.getByText('A lista dos commits'));
    await user.click(screen.getByRole('radio', { name: /4 de 5/ }));
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Usou IA nesta resposta?' }),
      'hint',
    );
    await user.click(screen.getByRole('button', { name: 'Conferir' }));
    expect(await screen.findByText('O histórico aparece com git log.')).toBeTruthy();
    const attempt = calls.find((c) => c.path === '/api/attempts');
    expect(attempt?.body).toMatchObject({ correct: false, confidence: 4, aiUse: 'hint' });
  });

  it('leaving half-way shows a summary and closes the session as not completed', async () => {
    const user = userEvent.setup();
    const { calls } = setup();
    renderApp('/episodio/amostra-git');
    await user.click(await screen.findByRole('button', { name: 'Começar' }));
    await user.click(screen.getByRole('button', { name: 'Sair do episódio' }));
    expect(await screen.findByRole('heading', { name: 'Até a próxima' })).toBeTruthy();
    const finish = calls.find((c) => c.path === '/api/sessions/1/finish');
    expect(finish?.body).toMatchObject({ scenesCompleted: 1, completed: false });
  });

  it('says so when the episode does not exist', async () => {
    setup();
    renderApp('/episodio/nada');
    expect(await screen.findByText('Episódio não encontrado.')).toBeTruthy();
  });
});
