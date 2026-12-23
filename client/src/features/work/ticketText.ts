/**
 * The plain text of a ticket, to paste into the company's system (idea §5).
 * Larnape never connects to that system: the person copies and pastes.
 */
import type { I18n } from '../../i18n/index.tsx';
import type { TicketView } from '../../../../shared/schemas/work.ts';
import { STATUS_LABELS, TYPE_LABELS, priorityWord } from './labels.ts';

export function ticketText(ticket: TicketView, t: I18n['t']): string {
  const lines = [
    ticket.title,
    '',
    `${t('Tipo')}: ${t(TYPE_LABELS[ticket.type])}`,
    `${t('Categoria')}: ${ticket.category ? t(ticket.category) : t('Sem categoria')}`,
    `${t('Prioridade')}: ${ticket.priority} (${priorityWord(ticket.priority, t)})`,
    `${t('Status')}: ${t(STATUS_LABELS[ticket.status])}`,
  ];
  if (ticket.room.trim()) lines.push(`${t('Sala ou local')}: ${ticket.room.trim()}`);
  if (ticket.requester.trim()) lines.push(`${t('Solicitante')}: ${ticket.requester.trim()}`);
  if (ticket.minutes !== null)
    lines.push(`${t('Tempo gasto')}: ${t('{n} min', { n: ticket.minutes })}`);
  const sections: Array<[string, string]> = [
    [t('Descrição'), ticket.description],
    [t('Passos para reproduzir'), ticket.steps],
    [t('O que já foi tentado'), ticket.tried],
    [t('Solução'), ticket.solution],
    [t('Causa'), ticket.cause],
  ];
  for (const [label, text] of sections) {
    if (text.trim() === '') continue;
    lines.push('', `${label}:`, text.trim());
  }
  return lines.join('\n');
}
