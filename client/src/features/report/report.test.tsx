// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TODAY, emptyReport, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import type { DayReport } from '../../../../shared/schemas/report.ts';
import { reportText } from './reportText.ts';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const FULL: DayReport = {
  ...emptyReport(),
  study: {
    minutes: 35,
    xp: 120,
    lessons: [
      {
        id: 'sql-select-where',
        topic: 'sql',
        title: 'Buscar só o que interessa',
        takeaways: ['Valor ausente se procura com `IS NULL`.'],
      },
    ],
    started: [{ id: 'git-desfazer', topic: 'git', title: 'Desfazer sem medo' }],
    exercises: { right: 7, total: 9, byTopic: [{ topic: 'sql', right: 7, total: 9 }] },
    cardsReviewed: 4,
  },
  work: {
    created: [{ id: 2, title: 'Monitor piscando', room: 'Recepção', status: 'new' }],
    resolved: [{ id: 1, title: 'Impressora sem papel', room: 'Sala 12' }],
    updated: [],
    notes: [{ id: 'n1', title: 'Pedir toner' }],
    minutes: 0,
  },
};

const people = () => [fakePerson(1, SAMPLE_PROFILE)];
const section = (name: RegExp) => screen.findByRole('region', { name });

describe('the report of the day', () => {
  it('ends the study home with what was learned', async () => {
    installFakeApi({ people: people(), report: FULL });
    renderApp('/');
    const report = await section(/Seu dia até agora/);
    expect(await within(report).findByText('Buscar só o que interessa')).toBeTruthy();
    expect(within(report).getByText('IS NULL')).toBeTruthy();
    expect(within(report).getByText('7 de 9')).toBeTruthy();
    expect(within(report).getByText('de 9')).toBeTruthy();
    expect(within(report).queryByText('Impressora sem papel')).toBeNull();
  });

  it('ends both tabs of the work mode with what was done', async () => {
    for (const path of ['/trabalho', '/trabalho/anotacoes']) {
      installFakeApi({ people: people(), report: FULL });
      renderApp(path);
      const report = await section(/Seu dia até agora/);
      const ticket = await within(report).findByRole('link', { name: /Impressora sem papel/ });
      expect(ticket.getAttribute('href')).toBe('/trabalho/chamados/1');
      expect(within(report).getByText(/Sala 12/)).toBeTruthy();
      expect(within(report).queryByText('Buscar só o que interessa')).toBeNull();
      cleanup();
    }
  });

  it('goes to the day before and back, never past today', async () => {
    const { calls } = installFakeApi({ people: people(), report: FULL });
    renderApp('/');
    const user = userEvent.setup();
    const report = await section(/Seu dia até agora/);
    const next = within(report).getByRole<HTMLButtonElement>('button', { name: 'Dia seguinte' });
    expect(next.disabled).toBe(true);
    await user.click(within(report).getByRole('button', { name: 'Dia anterior' }));
    await section(/Seu dia ontem/);
    await waitFor(() =>
      expect(calls.some((c) => c.path === '/api/report?day=2026-12-13')).toBe(true),
    );
    await user.click(next);
    await section(/Seu dia até agora/);
    expect(next.disabled).toBe(true);
  });

  it('says kindly that the day is still empty', async () => {
    installFakeApi({ people: people() });
    renderApp('/');
    const report = await section(/Seu dia até agora/);
    expect(await within(report).findByText(/o resumo do dia aparece aqui/)).toBeTruthy();
    expect(within(report).queryByRole('button', { name: 'Copiar' })).toBeNull();
  });

  it('becomes plain text to paste, without the markup', () => {
    const words = {
      t: (key: string, params: Record<string, string | number> = {}) =>
        key.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name])),
      date: (day: string) => day,
    };
    const study = reportText(FULL, 'study', words);
    expect(study).toContain(`Estudo de ${TODAY}`);
    expect(study).toContain('Valor ausente se procura com IS NULL.');
    expect(study).toContain('- 7 de 9 exercícios certos');
    const work = reportText(FULL, 'work', words);
    expect(work).toContain('Chamados resolvidos\n- Impressora sem papel (Sala 12)');
    expect(work).toContain('- Pedir toner');
  });
});

describe('the shell', () => {
  it('puts the mode switch between the logo and the actions, in both modes', async () => {
    installFakeApi({ people: people() });
    renderApp('/');
    const group = await screen.findByRole('group', { name: 'Modo' });
    const bar = group.parentElement!;
    expect(bar.children).toHaveLength(3);
    expect(bar.children[1]).toBe(group);
  });
});
