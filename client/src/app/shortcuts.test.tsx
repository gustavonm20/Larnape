// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakePerson, installFakeApi, renderApp } from '../test/render.tsx';
import { SAMPLE_PROFILE } from '../test/sample.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('app shell', () => {
  it('opens the shortcuts with "?" but not while typing in a field', async () => {
    installFakeApi();
    const user = userEvent.setup();
    renderApp('/onboarding');
    await screen.findByRole('heading', { level: 1, name: 'Quem é você' });

    await user.click(screen.getByLabelText('Como você quer ser chamado'));
    await user.keyboard('?');
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(document.body);
    await user.keyboard('?');
    const dialog = await screen.findByRole('dialog', { name: 'Atalhos do teclado' });
    expect(dialog.textContent).toContain('Mostrar esta lista de atalhos');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('starts with a skip link, shows who is studying and saves the sound toggle', async () => {
    const { state } = installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    const user = userEvent.setup();
    renderApp('/configuracoes');
    await screen.findByRole('heading', { level: 1, name: 'Configurações' });

    await user.tab();
    expect(document.activeElement?.textContent).toBe('Pular para o conteúdo');
    expect(screen.getByRole('link', { name: /Gus: trocar de pessoa/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Desligar os sons' }));
    expect(await screen.findByRole('button', { name: 'Ligar os sons' })).toBeTruthy();
    expect(state.people[0]!.settings.sound).toBe(false);
  });

  it('warns when the server stops answering and recovers when it is back', async () => {
    const api = installFakeApi({ people: [fakePerson(1, SAMPLE_PROFILE)] });
    const user = userEvent.setup();
    const { client } = renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'O que você quer estudar hoje?' });

    api.state.down = true;
    await client.refetchQueries({ queryKey: ['health'] });
    const banner = await screen.findByText('O servidor local parou de responder.');
    expect(banner).toBeTruthy();

    api.state.down = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'O que você quer estudar hoje?' }),
    ).toBeTruthy();
    expect(screen.queryByText('O servidor local parou de responder.')).toBeNull();
  });
});
