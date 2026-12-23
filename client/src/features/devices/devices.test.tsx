// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import { isAwayFromPc } from '../../lib/pwa.ts';
import { flushQueue, queuedNotes } from '../work/queue.ts';

vi.mock('../../lib/pwa.ts', () => ({
  isAwayFromPc: vi.fn(() => false),
  registerServiceWorker: vi.fn(),
}));

beforeEach(() => {
  localStorage.setItem('larnape:person', '1');
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.mocked(isAwayFromPc).mockReturnValue(false);
});

const people = () => [fakePerson(1, SAMPLE_PROFILE)];
const posts = (calls: Array<{ method: string; path: string }>) =>
  calls.filter((c) => c.method === 'POST' && c.path === '/api/work/notes');

/** Opens the quick note: its button on the screen without the PC, the `n` key elsewhere. */
async function openNote(user: ReturnType<typeof userEvent.setup>) {
  const button = screen.queryByRole('button', { name: 'Nota rápida' });
  if (button) {
    await user.click(button);
    return;
  }
  // Outside the fields, which may have the focus.
  fireEvent.keyDown(document.body, { key: 'n' });
}

async function writeNote(user: ReturnType<typeof userEvent.setup>, text: string) {
  await openNote(user);
  await user.type(await screen.findByLabelText('Anotação'), text);
  await user.click(screen.getByRole('button', { name: 'Guardar na caixa de entrada' }));
}

describe('pairing', () => {
  it('asks for the code before showing anything, and opens the app once paired', async () => {
    installFakeApi({ people: people(), phone: { paired: false } });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await screen.findByRole('heading', { level: 1, name: 'Parear este aparelho' });

    await user.click(screen.getByRole('button', { name: 'Parear' }));
    expect(screen.getByText('O código tem 6 números.')).toBeTruthy();
    expect(screen.getByText('Dê um nome a este aparelho.')).toBeTruthy();

    await user.type(screen.getByLabelText('Nome deste aparelho'), 'Celular');
    await user.type(screen.getByLabelText('Código de 6 números'), '000 000');
    await user.click(screen.getByRole('button', { name: 'Parear' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Código inválido');

    await user.type(screen.getByLabelText('Código de 6 números'), '123456');
    await user.click(screen.getByRole('button', { name: 'Parear' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Criar chamado' })).toBeTruthy();
  });

  it('goes back to the pairing screen when the PC unpairs an open phone', async () => {
    const { state } = installFakeApi({ people: people(), phone: { paired: true } });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await screen.findByRole('heading', { level: 1, name: 'Criar chamado' });
    state.phone = { paired: false };
    await writeNote(user, 'Antes de saber');
    expect(await screen.findByRole('heading', { name: 'Parear este aparelho' })).toBeTruthy();
    expect(queuedNotes()).toHaveLength(1);
  });

  it('makes a code on the PC, shows the phone that used it and unpairs it', async () => {
    const { state, calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    const { client } = renderApp('/configuracoes');
    await screen.findByText('Nenhum celular pareado.');
    await user.click(screen.getByRole('button', { name: 'Gerar código de pareamento' }));
    expect(await screen.findByText('123456')).toBeTruthy();

    const at = '2026-12-14T15:01:00.000Z';
    state.devices = [{ id: 7, name: 'Meu celular', createdAt: at, lastSeenAt: at }];
    await client.invalidateQueries({ queryKey: ['devices'] });
    expect(await screen.findByText('Meu celular foi pareado.')).toBeTruthy();
    expect(screen.queryByText('123456')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Desparear' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Desparear' }));
    expect(await screen.findByText('Nenhum celular pareado.')).toBeTruthy();
    expect(calls.some((c) => c.method === 'DELETE' && c.path === '/api/devices/7')).toBe(true);
  });

  it('keeps pairing and backups off the phone', async () => {
    installFakeApi({ people: people(), phone: { paired: true } });
    renderApp('/configuracoes');
    expect(await screen.findByText(/Este aparelho está pareado como “Celular”/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Gerar código de pareamento' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Exportar backup' })).toBeNull();
  });
});

describe('quick notes without the PC', () => {
  it('waits on this device and is sent once, for whoever wrote it', async () => {
    const { state, calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await screen.findByRole('heading', { level: 1, name: 'Criar chamado' });
    state.down = true;
    await writeNote(user, 'Sala 3 sem rede');
    expect(await screen.findByText('1 nota aguardando envio')).toBeTruthy();
    expect(screen.getByText(/Nota guardada neste aparelho/)).toBeTruthy();
    const id = queuedNotes()[0]!.note.id;

    // Still away: the note stays.
    await flushQueue();
    expect(queuedNotes()).toHaveLength(1);

    state.down = false;
    localStorage.setItem('larnape:person', '2');
    await user.click(screen.getByRole('button', { name: 'Enviar agora' }));
    await waitFor(() => expect(queuedNotes()).toHaveLength(0));
    expect(state.workNotes?.map((n) => n.id)).toEqual([id]);
    expect(posts(calls).at(-1)).toMatchObject({ person: '1' });
  });

  it('opens on a phone without the PC and still takes a note', async () => {
    vi.mocked(isAwayFromPc).mockReturnValue(true);
    const { state } = installFakeApi({ people: people(), down: true });
    const user = userEvent.setup();
    renderApp('/');
    await screen.findByRole('heading', { level: 1, name: 'O computador não respondeu' });
    await writeNote(user, 'Trocar o cabo');
    expect(await screen.findByText('1 nota aguardando envio')).toBeTruthy();

    state.down = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(screen.queryByText('O computador não respondeu')).toBeNull());
    // It goes by itself as soon as the PC answers.
    await waitFor(() => expect(queuedNotes()).toHaveLength(0));
    expect(state.workNotes?.[0]?.title).toBe('Trocar o cabo');
  });

  it('keeps a note being written when the PC comes back', async () => {
    vi.mocked(isAwayFromPc).mockReturnValue(true);
    const { state } = installFakeApi({ people: people(), down: true });
    const user = userEvent.setup();
    const { client } = renderApp('/trabalho');
    await user.click(await screen.findByRole('button', { name: 'Nota rápida' }));
    await user.type(await screen.findByLabelText('Anotação'), 'Pela metade');
    state.down = false;
    await client.refetchQueries({ queryKey: ['health'] });
    await screen.findByText('Chamados abertos');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Anotação').value).toBe('Pela metade');
  });

  it('does not lose a note sent while another is opened or the screen changes', async () => {
    const { state } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    const { router } = renderApp('/trabalho');
    await screen.findByText('Chamados abertos');
    state.delay = 150;
    state.down = true;
    await writeNote(user, 'Primeira');
    await openNote(user);
    await user.keyboard('{Escape}');
    await router.navigate('/pessoas');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(queuedNotes().map((q) => q.note.title)).toEqual(['Primeira']);
  });

  it('keeps the pairing form while a waiting note tries to go', async () => {
    const note = { id: 'x', parentId: null, title: 'Espera', body: '', tags: [], inbox: true };
    localStorage.setItem('larnape:note-queue', JSON.stringify([{ personId: 1, note }]));
    const { state } = installFakeApi({ people: people(), phone: { paired: false } });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await screen.findByLabelText('Nome deste aparelho'), 'Meu celular');
    state.delay = 50;
    await flushQueue();
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.getByLabelText<HTMLInputElement>('Nome deste aparelho').value).toBe(
      'Meu celular',
    );
    expect(queuedNotes()).toHaveLength(1);
  });

  it('stays with the same person when switching fails', async () => {
    const other = { ...fakePerson(2, SAMPLE_PROFILE), name: 'Outra' };
    const { state } = installFakeApi({ people: [...people(), other] });
    const user = userEvent.setup();
    renderApp('/pessoas');
    await screen.findByText('Outra');
    state.down = true;
    await user.click(screen.getByRole('button', { name: /Outra/ }));
    await screen.findByRole('alert');
    expect(localStorage.getItem('larnape:person')).toBe('1');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Outra/ }).disabled).toBe(false);
  });

  it('keeps a refused note with the reason until it is discarded', async () => {
    const note = { id: 'x', parentId: null, title: 'Recusada', body: '', tags: [], inbox: true };
    localStorage.setItem(
      'larnape:note-queue',
      JSON.stringify([{ personId: 1, note, refused: 'Anotação não encontrada.' }]),
    );
    const { calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    expect(await screen.findByText(/não aceitou esta nota/)).toBeTruthy();
    expect(posts(calls)).toHaveLength(0);
    await user.click(screen.getByRole('button', { name: 'Descartar esta nota' }));
    expect(screen.queryByText('Recusada')).toBeNull();
    expect(queuedNotes()).toHaveLength(0);
  });
});
