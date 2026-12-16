// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/react';
import { emptyProgress, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import { levelFor } from '../../../../shared/domain/xp.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('production report', () => {
  it('starts calm for someone who has not studied yet', async () => {
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    renderApp('/');
    const report = await screen.findByRole('region', { name: 'Boletim da semana' });
    expect(within(report).getByText('Ofensiva (dias seguidos de estudo)')).toBeTruthy();
    expect(within(report).getByText(/Mais 7 dias seguidos/)).toBeTruthy();
    expect(within(report).getByText('Nível 1: Figuração')).toBeTruthy();
    expect(within(report).getByText(/primeira semana/)).toBeTruthy();
  });

  it('shows the streak, the week, the level and each recent day in words', async () => {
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
        { day: '2026-12-14', kind: 'met', minutes: 25 },
      ],
    };
    progress.weekly = {
      ...progress.weekly,
      current: 2,
      thisWeek: { ...progress.weekly.thisWeek, minutes: 25 },
    };
    progress.league = { thisWeek: 25, average: 180, weeksCompared: 4, difference: -155 };
    installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)], progress });
    renderApp('/');

    const report = await screen.findByRole('region', { name: 'Boletim da semana' });
    expect(within(report).getByText('Melhor: 5. Protetores guardados: 1.')).toBeTruthy();
    expect(within(report).getByText('Nesta semana: 25 de 360 min planejados.')).toBeTruthy();
    expect(within(report).getByText('Nível 2: Claquete')).toBeTruthy();
    expect(within(report).getByText(/Faltam 680 XP para o próximo nível/)).toBeTruthy();
    const days = within(report).getByRole('list', { name: 'Últimos 14 dias' });
    expect(
      within(days)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      '12 de dezembro de 2026: meta mínima cumprida, 40 min',
      '13 de dezembro de 2026: folga planejada',
      '14 de dezembro de 2026: meta mínima cumprida, 25 min',
    ]);
    expect(within(report).getByText(/Sua média nas últimas 4 semanas: 180 min/)).toBeTruthy();
  });
});
