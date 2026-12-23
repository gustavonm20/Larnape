// @vitest-environment jsdom
/** The two simple pages of the Trabalho (docs/adr/0023): Criar chamado and Anotações. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fakeNote, fakePerson, installFakeApi, renderApp } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';
import type { TicketView } from '../../../../shared/schemas/work.ts';
import { queuedNotes } from './queue.ts';

beforeEach(() => {
  localStorage.setItem('larnape:person', '1');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
});

const people = () => [fakePerson(1, SAMPLE_PROFILE)];
const A = '11111111-1111-4111-8111-111111111111';

function ticket(parts: Partial<TicketView> & { id: number }): TicketView {
  return {
    title: 'Impressora não imprime',
    type: 'service',
    category: '',
    room: '',
    status: 'new',
    priority: 3,
    createdAt: '2026-12-14T15:00:00.000Z',
    updatedAt: '2026-12-14T15:00:00.000Z',
    description: '',
    requester: '',
    impact: 2,
    urgency: 2,
    steps: '',
    tried: '',
    solution: '',
    cause: '',
    minutes: null,
    resolvedAt: null,
    events: [],
    links: [],
    ...parts,
  };
}

type Calls = ReturnType<typeof installFakeApi>['calls'];
const created = (calls: Calls) =>
  calls.filter((c) => c.method === 'POST' && c.path === '/api/work/tickets');

const room = () => screen.findByLabelText<HTMLInputElement>('Sala');
const description = () => screen.getByLabelText<HTMLTextAreaElement>('O que aconteceu?');
const noteField = () => screen.findByLabelText<HTMLTextAreaElement>('Escreva sua anotação');
const press = (name: string) => screen.getByRole('button', { name });
const tab = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Abas do Trabalho' })).getByRole('link', { name });

/** A phone: jsdom answers as a computer with a mouse. */
function stubTouchScreen() {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
}

describe('Criar chamado', () => {
  it('creates a ticket from the room and what happened, and is ready for the next', async () => {
    const { calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await room(), 'Sala 12');
    await user.type(description(), 'Impressora não puxa papel.{Enter}Já troquei a bandeja.');
    await user.type(screen.getByLabelText(/^Quem pediu/), 'Ana');
    await user.click(screen.getByRole('switch', { name: /É urgente/ }));
    await user.click(press('Criar chamado'));

    const done = (await screen.findByText('Chamado criado')).closest('[role="status"]')!;
    expect(done.textContent).toContain('Sala 12 · Impressora não puxa papel');
    expect(created(calls).map((c) => c.body)).toEqual([
      {
        title: 'Impressora não puxa papel',
        description: 'Impressora não puxa papel.\nJá troquei a bandeja.',
        room: 'Sala 12',
        requester: 'Ana',
        type: 'service',
        category: '',
        impact: 2,
        urgency: 1,
        steps: '',
        tried: '',
        solution: '',
        cause: '',
        minutes: null,
        clientId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);
    expect((await room()).value).toBe('');
    expect(description().value).toBe('');
    expect(screen.getByRole('switch', { name: /É urgente/ }).getAttribute('aria-checked')).toBe(
      'false',
    );
    expect(sessionStorage).toHaveLength(0);
    // It is in the list right away.
    const row = (await screen.findByRole('link', { name: 'Impressora não puxa papel' })).closest(
      'li',
    )!;
    expect(row.textContent).toContain('Sala 12 · Novo · Prioridade alta');

    await user.click(press('Copiar texto'));
    expect(await screen.findByText('Copiado')).toBeTruthy();
    expect(await navigator.clipboard.readText()).toContain('Sala ou local: Sala 12');
    expect(screen.getByRole('link', { name: 'Abrir' }).getAttribute('href')).toBe(
      '/trabalho/chamados/1',
    );
  });

  it('takes only the room, and Enter in it goes on to the text', async () => {
    const { calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await room(), 'Recepção{Enter}');
    expect(document.activeElement).toBe(description());
    expect(created(calls)).toHaveLength(0);
    await user.keyboard('{Control>}{Enter}{/Control}');
    await screen.findByText('Chamado criado');
    expect(created(calls)[0]?.body).toMatchObject({
      title: 'Chamado: Recepção',
      room: 'Recepção',
      description: '',
      impact: 2,
      urgency: 2,
    });
  });

  it('asks for the room or the text when both are empty', async () => {
    const { calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    const field = await room();
    await user.click(press('Criar chamado'));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(field);
    const error = document.getElementById(field.getAttribute('aria-describedby')!);
    expect(error?.textContent).toBe('Escreva a sala ou o que aconteceu. Um dos dois já basta.');
    expect(created(calls)).toHaveLength(0);

    await user.type(description(), 'Sem rede');
    expect(field.getAttribute('aria-invalid')).toBeNull();
    await user.click(press('Criar chamado'));
    await screen.findByText('Chamado criado');
  });

  it('opens the complete ticket after creating it', async () => {
    const { calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    const { router } = renderApp('/trabalho');
    await user.type(await room(), 'Sala 4');
    await user.type(description(), 'Servidor lento');
    await user.click(press('Criar chamado completo'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Servidor lento' })).toBeTruthy();
    expect(router.state.location.pathname).toBe('/trabalho/chamados/1');
    expect(screen.getByLabelText<HTMLInputElement>(/^Sala ou local/).value).toBe('Sala 4');
    expect(screen.getByLabelText('Impacto')).toBeTruthy();
    expect(created(calls)).toHaveLength(1);
    expect(sessionStorage).toHaveLength(0);
  });

  it('keeps the text when the PC does not answer, then sends it once', async () => {
    const { state, calls } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await room(), 'Sala 7');
    await user.type(description(), 'Monitor piscando');
    state.down = true;
    await user.click(press('Criar chamado'));
    expect(
      (await screen.findByText('O chamado não foi criado')).closest('[role="alert"]'),
    ).toBeTruthy();
    expect((await room()).value).toBe('Sala 7');
    expect(description().value).toBe('Monitor piscando');

    state.down = false;
    state.delay = 50;
    await user.dblClick(press('Criar chamado'));
    await screen.findByText('Chamado criado');
    expect(screen.queryByText('O chamado não foi criado')).toBeNull();
    expect(state.tickets).toHaveLength(1);
    expect(created(calls).length).toBeGreaterThan(0);
  });

  it('keeps an unsent draft across the other tab and a reload', async () => {
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await room(), 'Sala 9');
    await user.type(description(), 'Pela metade');
    await user.click(tab('Anotações'));
    await user.type(await noteField(), 'Outra coisa');
    await user.click(tab('Criar chamado'));
    expect((await room()).value).toBe('Sala 9');
    expect(description().value).toBe('Pela metade');

    cleanup();
    renderApp('/trabalho/anotacoes');
    expect((await noteField()).value).toBe('Outra coisa');
    await user.click(tab('Criar chamado'));
    expect((await room()).value).toBe('Sala 9');
  });

  it('forgets the draft of a ticket created while the page was being left', async () => {
    const { state } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    await user.type(await room(), 'Sala 5');
    state.delay = 60;
    await user.click(press('Criar chamado'));
    await user.click(tab('Anotações'));
    await noteField();
    await waitFor(() => expect(sessionStorage).toHaveLength(0));
    await user.click(tab('Criar chamado'));
    expect((await room()).value).toBe('');
  });

  it('suggests the rooms used before, the most recent first', async () => {
    installFakeApi({
      people: people(),
      tickets: [
        ticket({ id: 1, room: 'Sala 1', createdAt: '2026-12-10T10:00:00.000Z' }),
        ticket({ id: 2, room: 'Recepção', createdAt: '2026-12-12T10:00:00.000Z' }),
        ticket({ id: 3, room: 'sala 1', createdAt: '2026-12-09T10:00:00.000Z' }),
      ],
    });
    renderApp('/trabalho');
    const list = () =>
      [...document.querySelectorAll<HTMLOptionElement>('#salas-usadas option')].map((o) => o.value);
    const field = await room();
    expect(field.getAttribute('list')).toBe('salas-usadas');
    await waitFor(() => expect(list()).toEqual(['Recepção', 'Sala 1']));
  });

  it('starts and goes back to the room field with a mouse', async () => {
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    const field = await room();
    await waitFor(() => expect(document.activeElement).toBe(field));
    await user.type(description(), 'Sem som');
    await user.click(press('Criar chamado'));
    await screen.findByText('Chamado criado');
    expect(document.activeElement).toBe(field);
  });

  it('never opens the keyboard of a phone by itself', async () => {
    stubTouchScreen();
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho');
    const field = await room();
    await act(() => new Promise((done) => setTimeout(done, 60)));
    expect(document.activeElement).not.toBe(field);
    await user.type(description(), 'Sem som');
    await user.click(press('Criar chamado'));
    await screen.findByText('Chamado criado');
    expect(document.activeElement).not.toBe(field);
    expect(document.activeElement).not.toBe(description());
  });

  it('resolves in one tap and undoes it, back to the status it had', async () => {
    const { state } = installFakeApi({
      people: people(),
      tickets: [
        ticket({ id: 1, title: 'Sem rede', room: 'Sala 2', status: 'waiting-user' }),
        ticket({ id: 2, title: 'Trocar toner', room: 'Sala 3' }),
        ticket({ id: 3, title: 'Já feito', status: 'closed' }),
      ],
    });
    const user = userEvent.setup();
    renderApp('/trabalho');
    const row = (await screen.findByRole('link', { name: 'Sem rede' })).closest('li')!;
    expect(row.textContent).toContain('Sala 2 · Aguardando usuário');
    expect(screen.queryByRole('link', { name: 'Já feito' })).toBeNull();

    await user.click(press('Resolver: Sem rede'));
    const undo = await screen.findByRole('button', { name: 'Desfazer: Sem rede' });
    expect(state.tickets![0]!.status).toBe('resolved');
    expect(row.textContent).toContain('Resolvido');
    expect(screen.getByText('Chamado resolvido: Sem rede')).toBeTruthy();
    expect(document.activeElement).toBe(undo);

    await user.click(undo);
    await screen.findByRole('button', { name: 'Resolver: Sem rede' });
    expect(state.tickets![0]!.status).toBe('waiting-user');
    expect(row.textContent).toContain('Aguardando usuário');
  });

  it('takes a resolved ticket off the list after a few seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    installFakeApi({ people: people(), tickets: [ticket({ id: 1, title: 'Sem rede' })] });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderApp('/trabalho');
    await user.click(await screen.findByRole('button', { name: 'Resolver: Sem rede' }));
    await screen.findByRole('button', { name: 'Desfazer: Sem rede' });
    act(() => void vi.advanceTimersByTime(8_100));
    expect(await screen.findByText('Nenhum chamado aberto.')).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Chamados abertos' }));
  });

  it('says so when a ticket could not be resolved', async () => {
    const { state } = installFakeApi({
      people: people(),
      tickets: [ticket({ id: 1, title: 'Sem rede' })],
    });
    const user = userEvent.setup();
    renderApp('/trabalho');
    const button = await screen.findByRole('button', { name: 'Resolver: Sem rede' });
    state.down = true;
    await user.click(button);
    expect(await screen.findByText('O status não mudou')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Resolver: Sem rede' })).toBeTruthy();
  });
});

describe('Anotações', () => {
  it('keeps a note and shows it at the top of the list', async () => {
    const { calls } = installFakeApi({
      people: people(),
      workNotes: [
        fakeNote({ id: A, title: 'Antiga', createdAt: '2026-12-01T12:00:00.000Z' }),
        fakeNote({
          id: '22222222-2222-4222-8222-222222222222',
          title: 'No lixo',
          deletedAt: '2026-12-13T12:00:00.000Z',
        }),
      ],
    });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes');
    expect(await screen.findByRole('heading', { level: 1, name: 'Anotações' })).toBeTruthy();
    expect(tab('Anotações').getAttribute('aria-current')).toBe('page');
    expect(tab('Criar chamado').getAttribute('aria-current')).toBeNull();

    await user.click(press('Guardar'));
    expect(screen.getByText('Escreva alguma coisa antes de guardar.')).toBeTruthy();
    await user.type(await noteField(), 'Senha do wifi mudou{Enter}avisar a recepção');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByText('Anotação guardada.')).toBeTruthy();
    expect((await noteField()).value).toBe('');
    expect(calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      title: 'Senha do wifi mudou',
      body: 'avisar a recepção',
      inbox: true,
      parentId: null,
    });

    const list = screen.getByRole('region', { name: 'Últimas anotações' });
    await within(list).findByRole('link', { name: 'Senha do wifi mudou' });
    const links = within(list)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(links).toEqual(['Senha do wifi mudou', 'Antiga', 'Organizar em pastas']);
    expect(within(list).getByText('avisar a recepção')).toBeTruthy();
    expect(within(list).getByText('01/12')).toBeTruthy();
    expect(within(list).getByText('1 nota na caixa de entrada.')).toBeTruthy();
    // A few notes need no search.
    expect(within(list).queryByRole('searchbox')).toBeNull();
  });

  it('keeps the note on this device when the PC is away, and sends it later', async () => {
    const { state } = installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes');
    await user.type(await noteField(), 'Sala 3 sem rede');
    state.down = true;
    await user.click(press('Guardar'));
    expect(await screen.findByText(/^Nota guardada neste aparelho/)).toBeTruthy();
    expect(await screen.findByText('1 nota aguardando envio')).toBeTruthy();
    expect(queuedNotes()[0]?.note).toMatchObject({ title: 'Sala 3 sem rede', inbox: true });
    expect((await noteField()).value).toBe('');

    state.down = false;
    await user.click(press('Enviar agora'));
    expect(await screen.findByRole('link', { name: 'Sala 3 sem rede' })).toBeTruthy();
    expect(queuedNotes()).toHaveLength(0);
  });

  it('keeps the text when the device refuses to store it', async () => {
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes');
    await user.type(await noteField(), 'Importante');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await user.click(press('Guardar'));
    expect((await screen.findByRole('alert')).textContent).toContain('O texto continua aqui');
    expect((await noteField()).value).toBe('Importante');
  });

  it('searches when there are many, and shows a few at a time', async () => {
    const workNotes = Array.from({ length: 10 }, (_, i) =>
      fakeNote({
        id: `${A.slice(0, -2)}${String(i).padStart(2, '0')}`,
        title: `Nota ${i}`,
        body: i === 3 ? 'configuração do switch' : '',
        createdAt: `2026-12-0${i === 0 ? 1 : i}T12:00:0${i}.000Z`,
      }),
    );
    installFakeApi({ people: people(), workNotes });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes');
    const list = await screen.findByRole('region', { name: 'Últimas anotações' });
    await within(list).findByRole('link', { name: 'Nota 9' });
    expect(within(list).queryByRole('link', { name: 'Nota 0' })).toBeNull();
    await user.click(press('Mostrar mais'));
    expect(within(list).getByRole('link', { name: 'Nota 0' })).toBeTruthy();

    await user.type(within(list).getByRole('searchbox'), 'configuracao');
    expect(within(list).getByRole('link', { name: 'Nota 3' })).toBeTruthy();
    expect(within(list).queryByRole('link', { name: 'Nota 9' })).toBeNull();
    expect(within(list).getByText('1 resultado')).toBeTruthy();
  });

  it('turns a note into a ticket with its room', async () => {
    const { calls } = installFakeApi({
      people: people(),
      workNotes: [
        fakeNote({ id: A, title: 'Projetor sem imagem', body: 'cabo HDMI', inbox: true }),
      ],
    });
    const user = userEvent.setup();
    const { router } = renderApp('/trabalho/anotacoes');
    await user.click(
      await screen.findByRole('button', { name: 'Virar chamado: Projetor sem imagem' }),
    );
    const dialog = await screen.findByRole('dialog', { name: 'Novo chamado' });
    await user.type(within(dialog).getByLabelText(/^Sala ou local/), 'Auditório');
    await user.click(within(dialog).getByRole('button', { name: 'Criar chamado' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/trabalho/chamados/1'));
    expect(created(calls)[0]?.body).toMatchObject({
      title: 'Projetor sem imagem',
      description: 'cabo HDMI',
      room: 'Auditório',
      source: { kind: 'note', id: A },
    });
  });

  it('writes with "n" in the open field here, and in the dialog elsewhere', async () => {
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    const { router } = renderApp('/trabalho/anotacoes');
    const field = await noteField();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard('n');
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe('');
    expect(screen.queryByRole('dialog')).toBeNull();

    await act(() => router.navigate('/trabalho'));
    await room();
    await user.keyboard('n');
    expect(await screen.findByRole('dialog', { name: 'Nota rápida' })).toBeTruthy();
  });

  it('goes to the folders and back', async () => {
    installFakeApi({ people: people() });
    const user = userEvent.setup();
    renderApp('/trabalho/anotacoes');
    await user.click(await screen.findByRole('link', { name: 'Organizar em pastas' }));
    await screen.findByRole('heading', { level: 1, name: 'Organizar anotações' });
    await user.click(within(screen.getByRole('main')).getByRole('link', { name: 'Anotações' }));
    expect(await noteField()).toBeTruthy();
  });
});
