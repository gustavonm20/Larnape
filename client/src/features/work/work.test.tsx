// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeNote, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import type { TicketView } from '../../../../shared/schemas/work.ts';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const person = () => fakePerson(1, SAMPLE_PROFILE);
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

function ticket(parts: Partial<TicketView> = {}): TicketView {
  return {
    id: 1,
    title: 'Impressora não imprime',
    type: 'service',
    category: 'Impressora',
    room: '',
    status: 'new',
    priority: 2,
    createdAt: '2026-12-14T15:00:00.000Z',
    updatedAt: '2026-12-14T15:00:00.000Z',
    description: 'A impressora do 2º andar não responde.',
    requester: 'Financeiro',
    impact: 2,
    urgency: 1,
    steps: '',
    tried: 'Reiniciar a impressora.',
    solution: '',
    cause: '',
    minutes: null,
    resolvedAt: null,
    events: [
      { id: 1, kind: 'created', from: null, to: null, text: '', at: '2026-12-14T15:00:00.000Z' },
    ],
    links: [],
    ...parts,
  };
}

describe('modo Trabalho', () => {
  it('switches mode from the header and remembers it on this device', async () => {
    installFakeApi({ people: [person()] });
    const user = userEvent.setup();
    renderApp('/');
    const modes = await screen.findByRole('group', { name: 'Modo' });
    expect(within(modes).getByRole('button', { name: 'Estudo' }).getAttribute('aria-pressed')).toBe(
      'true',
    );
    await user.click(within(modes).getByRole('button', { name: 'Trabalho' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Criar chamado' })).toBeTruthy();
    expect(localStorage.getItem('larnape:mode')).toBe('work');
    await waitFor(() => expect(document.title).toBe('Chamados'));
    // The work menu, with common names only, and no sound toggle.
    expect(screen.getAllByRole('link', { name: /Anotações/ }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Revisão/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /sons/ })).toBeNull();

    // Opening the app again on this device goes straight to the Trabalho.
    cleanup();
    renderApp('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Criar chamado' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Estudo' }));
    await waitFor(() => expect(localStorage.getItem('larnape:mode')).toBe('study'));
    expect(screen.queryByRole('heading', { level: 1, name: 'Criar chamado' })).toBeNull();
  });

  it('saves a quick note in the inbox with "n" and organizes it into the tree', async () => {
    const { calls, state } = installFakeApi({
      people: [person()],
      workNotes: [fakeNote({ id: A, title: 'Procedimentos' })],
    });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes/organizar');
    await screen.findByRole('heading', { level: 1, name: 'Organizar anotações' });

    await user.keyboard('n');
    const dialog = await screen.findByRole('dialog', { name: 'Nota rápida' });
    await user.type(
      within(dialog).getByLabelText('Anotação'),
      'Impressora do 2º andar{Enter}sem toner',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Guardar na caixa de entrada' }));
    expect(await screen.findByText('Nota guardada na caixa de entrada.')).toBeTruthy();

    const created = calls.find((c) => c.method === 'POST' && c.path === '/api/work/notes');
    expect(created?.body).toMatchObject({
      title: 'Impressora do 2º andar',
      body: 'sem toner',
      inbox: true,
      parentId: null,
    });
    expect((created?.body as { id: string }).id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText('Caixa de entrada (1)')).toBeTruthy();

    await user.click(
      screen.getByRole('button', { name: 'Organizar “Impressora do 2º andar” na árvore' }),
    );
    const move = await screen.findByRole('dialog', { name: 'Mover para…' });
    await user.click(within(move).getByRole('button', { name: 'Dentro de “Procedimentos”' }));

    expect(await screen.findByText('Caixa de entrada (0)')).toBeTruthy();
    const patch = calls.find((c) => c.method === 'PATCH');
    expect(patch?.body).toEqual({ inbox: false, parentId: A, position: 0 });
    const inside = screen.getByRole('list', { name: 'Dentro de “Procedimentos”' });
    expect(within(inside).getByRole('link', { name: 'Impressora do 2º andar' })).toBeTruthy();
    expect(state.workNotes!.find((n) => n.title === 'Impressora do 2º andar')?.inbox).toBe(false);
  });

  it('nests a note under the one above and takes it out again', async () => {
    const { calls, state } = installFakeApi({
      people: [person()],
      workNotes: [
        fakeNote({ id: A, title: 'Equipamentos', position: 0 }),
        fakeNote({ id: B, title: 'Notebook 42', position: 1 }),
      ],
    });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes/organizar');
    await screen.findByRole('heading', { level: 1, name: 'Organizar anotações' });

    await user.click(screen.getByRole('button', { name: 'Organizar “Notebook 42”' }));
    expect(
      (screen.getByRole('button', { name: 'Sair um nível' }) as HTMLButtonElement).disabled,
    ).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Entrar no item de cima' }));
    const inside = await screen.findByRole('list', { name: 'Dentro de “Equipamentos”' });
    expect(within(inside).getByRole('link', { name: 'Notebook 42' })).toBeTruthy();
    expect(calls.filter((c) => c.method === 'PATCH').at(-1)?.body).toEqual({
      parentId: A,
      position: 0,
    });

    await user.click(screen.getByRole('button', { name: 'Sair um nível' }));
    await waitFor(() =>
      expect(screen.queryByRole('list', { name: 'Dentro de “Equipamentos”' })).toBeNull(),
    );
    expect(calls.filter((c) => c.method === 'PATCH').at(-1)?.body).toEqual({
      parentId: null,
      position: 1,
    });
    expect(state.workNotes!.find((n) => n.id === B)).toMatchObject({ parentId: null, position: 1 });
  });

  it('asks before sending a branch to the trash, then restores it', async () => {
    const { calls } = installFakeApi({
      people: [person()],
      workNotes: [
        fakeNote({ id: A, title: 'Reuniões' }),
        fakeNote({ id: C, title: 'Pauta de segunda', parentId: A }),
      ],
    });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes/organizar');
    await screen.findByRole('heading', { level: 1, name: 'Organizar anotações' });

    await user.click(screen.getByRole('button', { name: 'Organizar “Reuniões”' }));
    await user.click(screen.getByRole('button', { name: 'Mandar para a lixeira' }));
    const confirm = await screen.findByRole('dialog', { name: 'Mandar para a lixeira?' });
    expect(confirm.textContent).toContain('1 anotação dentro dela');
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);

    await user.click(within(confirm).getByRole('button', { name: 'Mandar para a lixeira' }));
    expect(await screen.findByText('Lixeira (2)')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'DELETE').map((c) => c.path)).toEqual([
      `/api/work/notes/${A}`,
    ]);
    expect(screen.getByText(/Depois disso, somem de vez/)).toBeTruthy();

    await user.click(screen.getByText('Lixeira (2)'));
    await user.click(screen.getByRole('button', { name: 'Restaurar “Reuniões”' }));
    expect(await screen.findByText('Lixeira (0)')).toBeTruthy();
    expect(calls.some((c) => c.method === 'POST' && c.path.endsWith('/restore'))).toBe(true);
  });

  it('creates a ticket from a selected excerpt, then a status change shows in the history', async () => {
    const body = 'Turno da manhã\nUsuário sem acesso à pasta Compras\nVer com o gestor';
    const { calls } = installFakeApi({
      people: [person()],
      workNotes: [fakeNote({ id: A, title: 'Diário', body })],
    });
    const user = userEvent.setup();
    renderApp(`/trabalho/anotacoes/${A}`);
    await screen.findByRole('heading', { level: 1, name: 'Diário' });

    const fromSelection = screen.getByRole('button', {
      name: 'Criar chamado do trecho selecionado',
    }) as HTMLButtonElement;
    expect(fromSelection.disabled).toBe(true);
    const text = screen.getByLabelText('Texto') as HTMLTextAreaElement;
    const start = body.indexOf('Usuário');
    text.setSelectionRange(start, start + 'Usuário sem acesso à pasta Compras'.length);
    fireEvent.select(text);
    expect(fromSelection.disabled).toBe(false);
    await user.click(fromSelection);

    const dialog = await screen.findByRole('dialog', { name: 'Novo chamado' });
    expect((within(dialog).getByLabelText('Título') as HTMLInputElement).value).toBe(
      'Usuário sem acesso à pasta Compras',
    );
    await user.selectOptions(within(dialog).getByLabelText('Urgência'), '1');
    expect(within(dialog).getByText('Prioridade alta')).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Criar chamado' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Usuário sem acesso à pasta Compras' }),
    ).toBeTruthy();
    const created = calls.find((c) => c.method === 'POST' && c.path === '/api/work/tickets');
    expect(created?.body).toMatchObject({
      title: 'Usuário sem acesso à pasta Compras',
      description: 'Usuário sem acesso à pasta Compras',
      urgency: 1,
      source: { kind: 'note', id: A, excerpt: 'Usuário sem acesso à pasta Compras' },
    });
    expect(screen.getByRole('link', { name: /Anotação: Diário/ })).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Status do chamado'), 'in-progress');
    expect(await screen.findByText('Status: Novo → Em andamento')).toBeTruthy();
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ status: 'in-progress' });
  });

  it('edits the room in the complete ticket, and shows it when another device changed it', async () => {
    const { state, calls } = installFakeApi({
      people: [person()],
      tickets: [ticket({ room: 'Sala 1' })],
    });
    const user = userEvent.setup();
    const { client } = renderApp('/trabalho/chamados/1');
    const room = await screen.findByLabelText<HTMLInputElement>(/^Sala ou local/);
    expect(room.value).toBe('Sala 1');
    await user.clear(room);
    await user.type(room, 'Sala 12');
    await user.click(screen.getByRole('button', { name: 'Salvar o chamado' }));
    await screen.findByText('Chamado salvo.');
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      room: 'Sala 12',
      base: { room: 'Sala 1' },
    });
    expect(screen.getByText(/^Campos alterados: sala ou local/)).toBeTruthy();

    await user.type(room, ' B');
    state.tickets![0] = { ...state.tickets![0]!, room: 'Recepção' };
    await client.invalidateQueries({ queryKey: ['work'] });
    await user.click(
      await screen.findByRole('button', { name: 'Usar esta versão: Sala ou local' }),
    );
    expect(room.value).toBe('Recepção');
  });

  it('copies a clean text of the ticket, with a manual way when the clipboard is refused', async () => {
    installFakeApi({ people: [person()], tickets: [ticket({ room: '2º andar' })] });
    const user = userEvent.setup();
    renderApp('/trabalho/chamados/1');
    await screen.findByRole('heading', { level: 1, name: 'Impressora não imprime' });
    expect(screen.getByText(/não se conecta ao sistema de chamados da empresa/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Copiar texto do chamado' }));
    expect(await screen.findByText('Copiado')).toBeTruthy();
    const copied = await navigator.clipboard.readText();
    expect(copied).toBe(
      [
        'Impressora não imprime',
        '',
        'Tipo: Atendimento',
        'Categoria: Impressora',
        'Prioridade: 2 (alta)',
        'Status: Novo',
        'Sala ou local: 2º andar',
        'Solicitante: Financeiro',
        '',
        'Descrição:',
        'A impressora do 2º andar não responde.',
        '',
        'O que já foi tentado:',
        'Reiniciar a impressora.',
      ].join('\n'),
    );

    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copiar texto do chamado' }));
    const manual = (await screen.findByLabelText('Texto do chamado')) as HTMLTextAreaElement;
    expect(manual.value).toBe(copied);
  });

  it('sends only what changed, and shows what another device changed', async () => {
    const { state, calls } = installFakeApi({
      people: [person()],
      workNotes: [fakeNote({ id: A, title: 'Título', body: 'v1' })],
    });
    const user = userEvent.setup();
    const { client } = renderApp(`/trabalho/anotacoes/${A}`);
    const title = await screen.findByLabelText<HTMLInputElement>('Título');
    await user.type(title, ' novo');
    await user.click(screen.getByRole('button', { name: 'Salvar a anotação' }));
    await screen.findByText('Anotação salva.');
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
      title: 'Título novo',
      base: { title: 'Título' },
    });

    const body = screen.getByLabelText<HTMLTextAreaElement>('Texto');
    await user.type(body, ' meu');
    state.workNotes![0] = { ...state.workNotes![0]!, body: 'v2 do computador' };
    await client.invalidateQueries({ queryKey: ['work'] });
    expect(await screen.findByText('v2 do computador')).toBeTruthy();
    expect(body.value).toBe('v1 meu');
    await user.click(screen.getByRole('button', { name: 'Usar esta versão: Texto' }));
    expect(body.value).toBe('v2 do computador');
  });

  it('keeps the editor when the list cannot be read again, and asks before leaving', async () => {
    const { state } = installFakeApi({
      people: [person()],
      workNotes: [fakeNote({ id: A, title: 'Título', body: 'v1' })],
    });
    const user = userEvent.setup();
    const { client, router } = renderApp(`/trabalho/anotacoes/${A}`);
    const body = await screen.findByLabelText<HTMLTextAreaElement>('Texto');
    await user.type(body, ' sem salvar');
    state.down = true;
    await client.invalidateQueries();
    await waitFor(() => expect(client.getQueryState(['work', 'notes'])?.status).toBe('error'));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Texto').value).toBe('v1 sem salvar');

    void router.navigate('/trabalho');
    await screen.findByRole('dialog', { name: 'Sair sem salvar?' });
    await user.click(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(router.state.location.pathname).toBe(`/trabalho/anotacoes/${A}`);
    void router.navigate('/trabalho');
    await user.click(await screen.findByRole('button', { name: 'Sair sem salvar' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/trabalho'));
  });

  it('keeps what is typed in a ticket while it is being saved', async () => {
    const { state } = installFakeApi({ people: [person()], tickets: [ticket()] });
    const user = userEvent.setup();
    renderApp('/trabalho/chamados/1');
    await user.type(await screen.findByLabelText('Título'), ' mais');
    state.delay = 200;
    await user.click(screen.getByRole('button', { name: 'Salvar o chamado' }));
    await user.type(screen.getByLabelText(/^Solução/), 'Cabo');
    await screen.findByText('Chamado salvo.');
    expect(screen.getByLabelText<HTMLTextAreaElement>(/^Solução/).value).toBe('Cabo');
  });

  it('makes no request outside the app while using the work screens', async () => {
    const { calls } = installFakeApi({
      people: [person()],
      workNotes: [fakeNote({ id: A, title: 'Procedimentos', body: 'senha: 1234' })],
      tickets: [
        ticket({
          links: [{ fromKind: 'note', fromId: A, toKind: 'ticket', toId: '1', excerpt: '' }],
        }),
      ],
    });
    const user = userEvent.setup();
    const { router } = renderApp('/trabalho');
    expect(await screen.findByRole('link', { name: 'Impressora não imprime' })).toBeTruthy();
    await user.type(screen.getByLabelText('Sala'), 'Sala 3');
    await user.click(screen.getByRole('button', { name: 'Criar chamado' }));
    await screen.findByText('Chamado criado');

    await user.click(
      within(screen.getByRole('navigation', { name: 'Abas do Trabalho' })).getByRole('link', {
        name: 'Anotações',
      }),
    );
    await user.type(await screen.findByLabelText('Escreva sua anotação'), 'Trocar o cabo');
    await user.click(screen.getByRole('button', { name: 'Guardar' }));
    await screen.findByText('Anotação guardada.');

    await router.navigate(`/trabalho/anotacoes/${A}`);
    expect(await screen.findByText(/Parece uma senha/)).toBeTruthy();
    await router.navigate('/trabalho/chamados');
    await screen.findByRole('heading', { level: 1, name: 'Chamados' });
    await router.navigate('/trabalho/chamados/1');
    await screen.findByRole('link', { name: /Anotação: Procedimentos/ });

    expect(calls.length).toBeGreaterThan(5);
    const urls = vi.mocked(fetch).mock.calls.map(([input]) => String(input));
    expect(urls.filter((url) => !url.startsWith('/api/'))).toEqual([]);
    expect(calls.filter((c) => !c.path.startsWith('/api/'))).toEqual([]);
  });
});
