// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TODAY, emptyProgress, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { OTHER_PROFILE, SAMPLE_PROFILE } from '../../test/sample.ts';
import { lessonSummary, topicPage, topicSummary } from '../study/testLesson.ts';
import { levelFor } from '../../../../shared/domain/xp.ts';
import type { StudyToday } from '../../../../shared/schemas/lesson.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const study = (parts: Partial<StudyToday> = {}): StudyToday => ({
  today: TODAY,
  restDay: false,
  recommended: 'git',
  topics: [
    topicSummary('git', {
      reasons: [
        { code: 'rhythm', weekday: 1 },
        { code: 'priority', place: 1 },
      ],
    }),
    topicSummary('sql'),
    topicSummary('english'),
  ],
  ...parts,
});

describe('what to study today', () => {
  it('suggests a topic with the reason, and any other is one tap away', async () => {
    const user = userEvent.setup();
    installFakeApi({
      people: [fakePerson(1, SAMPLE_PROFILE)],
      study: study(),
      topics: { sql: topicPage() },
    });
    const { router } = renderApp('/');
    const screenOf = await screen.findByRole('region', { name: 'Git e GitHub' });
    expect(within(screenOf).getByText(/Sugestão de hoje. Escolha outro tema/)).toBeTruthy();
    expect(
      within(screenOf).getByText(
        'É o tema de segunda-feira no seu ritmo. É uma das suas prioridades.',
      ),
    ).toBeTruthy();
    expect(
      within(screenOf).getByRole('link', { name: 'Começar a lição' }).getAttribute('href'),
    ).toBe('/licao/git-dois');

    const others = screen.getByRole('region', { name: 'Ou escolha outro tema' });
    const links = within(others).getAllByRole('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual(['/temas/sql', '/ingles']);
    expect(links[0]!.textContent).toContain('2 de 5 lições');
    await user.click(links[0]!);
    expect(router.state.location.pathname).toBe('/temas/sql');
  });

  it('goes on with a lesson already begun, and says a day off is optional', async () => {
    const begun = topicSummary('git', {
      next: lessonSummary('git-dois', { topic: 'git', status: 'in-progress' }),
      reasons: [{ code: 'begun' }],
    });
    installFakeApi({
      people: [fakePerson(1, SAMPLE_PROFILE)],
      study: study({ restDay: true, topics: [begun] }),
    });
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Continuar a lição' })).toBeTruthy();
    expect(screen.getByText('Você começou uma lição daqui.')).toBeTruthy();
    expect(screen.getByText(/folga planejada: estudar é opcional/)).toBeTruthy();
  });

  it('is honest with a theme outside tech, and still offers the topics', async () => {
    installFakeApi({ people: [fakePerson(1, OTHER_PROFILE)], study: study() });
    renderApp('/');
    expect(await screen.findByText(/Ainda não há lições de design de interfaces/)).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Git e GitHub' })).toBeTruthy();
  });

  it('offers the mixed practice only to someone who has studied', async () => {
    installFakeApi({
      people: [fakePerson(1, SAMPLE_PROFILE)],
      study: study({ topics: [topicSummary('git', { done: 0, lastPractice: null })] }),
    });
    renderApp('/');
    const nav = await screen.findByRole('navigation', { name: 'Outras formas de praticar' });
    expect(within(nav).getByRole('link', { name: 'Teste de nível' })).toBeTruthy();
    expect(within(nav).queryByRole('link', { name: 'Treino misturado' })).toBeNull();
  });
});

describe('numbers of the week', () => {
  it('stay closed until asked, then show the streak, the level and each day in words', async () => {
    const user = userEvent.setup();
    const progress = emptyProgress();
    progress.xp = { total: 620, level: levelFor(620) };
    progress.daily = {
      ...progress.daily,
      current: 3,
      best: 5,
      shields: 1,
      recent: [
        { day: '2026-12-12', kind: 'met', minutes: 40 },
        { day: '2026-12-13', kind: 'rest', minutes: 0 },
      ],
    };
    progress.weekly = {
      ...progress.weekly,
      thisWeek: { ...progress.weekly.thisWeek, minutes: 25 },
    };
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)], progress, study: study() });
    renderApp('/');
    expect(
      await screen.findByText(/Nesta semana: 25 de 360 min planejados. 3 dias seguidos./),
    ).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Boletim da semana' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ver os números da semana' }));
    const report = await screen.findByRole('region', { name: 'Boletim da semana' });
    expect(within(report).getByText('Melhor: 5. Protetores guardados: 1.')).toBeTruthy();
    expect(within(report).getByText('Nível 2: Claquete')).toBeTruthy();
    const days = within(report).getByRole('list', { name: 'Últimos 14 dias' });
    expect(
      within(days)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '12 de dezembro de 2026: meta mínima cumprida, 40 min',
      '13 de dezembro de 2026: folga planejada',
    ]);
  });
});
