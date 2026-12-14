// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { installFakeApi, renderApp } from '../test/render.tsx';
import { SAMPLE_PROFILE } from '../test/sample.ts';

afterEach(cleanup);

describe('app shell', () => {
  it('opens the shortcuts with "?" but not while typing in a field', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await screen.findByRole('heading', { level: 1, name: 'Sobre você' });

    await user.click(screen.getByLabelText('Curso'));
    await user.keyboard('?');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(document.body);
    await user.keyboard('?');
    const dialog = await screen.findByRole('dialog', { name: 'Atalhos do teclado' });
    expect(dialog.textContent).toContain('Mostrar esta lista de atalhos');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('starts with a skip link and saves the sound toggle', async () => {
    const { state } = installFakeApi({ profile: SAMPLE_PROFILE });
    const user = userEvent.setup();
    renderApp('/configuracoes');
    await screen.findByRole('heading', { level: 1, name: 'Configurações' });

    await user.tab();
    expect(document.activeElement?.textContent).toBe('Pular para o conteúdo');

    await user.click(screen.getByRole('button', { name: 'Desligar os sons' }));
    expect(await screen.findByRole('button', { name: 'Ligar os sons' })).toBeTruthy();
    expect(state.settings.sound).toBe(false);
  });
});
