// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFakeApi, renderApp } from '../../test/render.tsx';
import type { OnboardingInput } from '../../../../shared/schemas/profile.ts';

afterEach(cleanup);

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('onboarding', () => {
  it('sends you to the onboarding while it is not done', async () => {
    installFakeApi();
    const { router } = renderApp('/roteiro');
    await heading('Sobre você');
    expect(router.state.location.pathname).toBe('/onboarding');
  });

  it('does not move on while a step has errors, and says what to fix', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Sobre você');

    await user.clear(screen.getByLabelText('Curso'));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    const summary = screen.getByRole('alert');
    expect(summary.textContent).toContain('Informe o curso.');
    expect(document.activeElement).toBe(summary);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sobre você');
  });

  it('can be completed with the keyboard and generates the plan', async () => {
    const { calls } = installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await heading('Sobre você');

    // Step 1 is already filled with the Phase 0 answers: Enter moves on.
    await user.click(screen.getByLabelText(/Como quer ser chamado/));
    await user.keyboard('Gus{Enter}');
    await heading('Seu estágio');

    // Focus is on the step heading; Tab reaches the first field. The start date is required.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText('Início do estágio'));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('alert').textContent).toContain('Início do estágio');
    // While the year is being typed, the browser sends dates like "0204-08-03": no crash.
    fireEvent.change(screen.getByLabelText('Início do estágio'), {
      target: { value: '0204-08-03' },
    });
    expect(screen.queryByText(/Seu prazo para a efetivação/)).toBeNull();
    fireEvent.change(screen.getByLabelText('Início do estágio'), {
      target: { value: '2026-08-03' },
    });
    // The deadline rule appears with your own dates.
    expect(screen.getByText(/Seu prazo para a efetivação/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));

    for (const next of ['Tempo de estudo', 'Inglês', 'Objetivos', 'Nivelamento']) {
      await heading(next);
      await user.click(screen.getByRole('button', { name: 'Continuar' }));
    }

    await heading('Seu roteiro');
    expect(await screen.findByText('Temporada 1 · Teste s1')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Confirmar e começar' }));

    // After saving, the app opens the generated roteiro.
    expect(await screen.findByText(/Plano por temporada até a efetivação/)).toBeTruthy();
    const saved = calls.find((c) => c.method === 'POST' && c.path === '/api/onboarding');
    const body = saved?.body as OnboardingInput;
    expect(body.profile).toMatchObject({
      displayName: 'Gus',
      classGroup: '4/MA',
      internshipStart: '2026-08-03',
      internshipArea: 'helpdesk',
    });
    expect(body.settings.episodeMinutes).toBe(40);
  });
});
