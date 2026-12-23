import { describe, expect, it } from 'vitest';
import {
  EMPTY_TICKET,
  isBlank,
  recentRooms,
  ticketFromForm,
  titleFromText,
} from './quickTicket.ts';

const t = (key: string, params: Record<string, string | number> = {}) =>
  key.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name]));

describe('titleFromText', () => {
  it('takes the first line with text, without the final dot', () => {
    expect(titleFromText('Impressora não imprime.\nJá reiniciei.')).toBe('Impressora não imprime');
    expect(titleFromText('\n  \n- Sem rede na sala\nver o cabo')).toBe('Sem rede na sala');
    expect(titleFromText('Tela azul, reinicia sozinho...')).toBe('Tela azul, reinicia sozinho...');
    expect(titleFromText('Já trocaram o cabo?')).toBe('Já trocaram o cabo?');
  });

  it('stops a long line at the end of a sentence', () => {
    expect(
      titleFromText(
        'O computador da Sra. Ana não liga desde ontem. Ela já testou outra tomada e o monitor acende normalmente.',
      ),
    ).toBe('O computador da Sra. Ana não liga desde ontem');
  });

  it('cuts a long line without sentences at a word', () => {
    const title = titleFromText(
      'O computador da Sra. Ana não abre o sistema de notas depois da atualização de ontem e ela precisa dele hoje',
    );
    expect(title).toBe(
      'O computador da Sra. Ana não abre o sistema de notas depois da atualização…',
    );
    expect(title.length).toBeLessThanOrEqual(81);
    expect(titleFromText('x'.repeat(300))).toBe(`${'x'.repeat(80)}…`);
  });

  it('is empty only when there is no text', () => {
    expect(titleFromText(' \n ')).toBe('');
    expect(titleFromText('-')).toBe('-');
  });
});

describe('ticketFromForm', () => {
  it('keeps the whole text in the description and fills in the defaults', () => {
    const description = 'Sem rede.\nO cabo parece solto.';
    expect(
      ticketFromForm({ room: ' Sala 12 ', description, requester: ' Ana ', urgent: false }, t),
    ).toEqual({
      title: 'Sem rede',
      description,
      type: 'service',
      requester: 'Ana',
      room: 'Sala 12',
      category: '',
      impact: 2,
      urgency: 2,
      steps: '',
      tried: '',
      solution: '',
      cause: '',
      minutes: null,
    });
  });

  it('raises the urgency, and names the ticket after the room when that is all there is', () => {
    expect(ticketFromForm({ ...EMPTY_TICKET, room: 'Recepção', urgent: true }, t)).toMatchObject({
      title: 'Chamado: Recepção',
      description: '',
      impact: 2,
      urgency: 1,
    });
  });

  it('is blank without a room and without a text', () => {
    expect(isBlank({ ...EMPTY_TICKET, room: '  ', requester: 'Ana' })).toBe(true);
    expect(isBlank({ ...EMPTY_TICKET, description: 'x' })).toBe(false);
  });
});

describe('recentRooms', () => {
  it('lists each room once, the most recent first', () => {
    expect(
      recentRooms([
        { room: 'Sala 1', createdAt: '2026-12-10T10:00:00.000Z' },
        { room: 'sala 2', createdAt: '2026-12-12T10:00:00.000Z' },
        { room: '', createdAt: '2026-12-13T10:00:00.000Z' },
        { room: 'Sala 2', createdAt: '2026-12-11T10:00:00.000Z' },
        { room: 'Recepção', createdAt: '2026-12-14T10:00:00.000Z' },
      ]),
    ).toEqual(['Recepção', 'sala 2', 'Sala 1']);
  });
});
