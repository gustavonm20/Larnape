/**
 * The quick ticket (docs/adr/0023): a room and what happened, typed in a hurry.
 * These functions turn that into a complete ticket, with a title made from the
 * text and the defaults of a common request.
 */
import type { I18n } from '../../i18n/index.tsx';
import type { TicketCreate, TicketSummary } from '../../../../shared/schemas/work.ts';
import { firstLine } from './hooks.ts';

export interface QuickTicket {
  room: string;
  description: string;
  requester: string;
  urgent: boolean;
}

export const EMPTY_TICKET: QuickTicket = {
  room: '',
  description: '',
  requester: '',
  urgent: false,
};

/** At least the room or what happened: without both there is nothing to register. */
export function isBlank(form: QuickTicket): boolean {
  return form.room.trim() === '' && form.description.trim() === '';
}

const TITLE_MAX = 80;
/** A "sentence" shorter than this is more likely an abbreviation ("da Sra."). */
const SENTENCE_MIN = 25;
/** Little words that say nothing at the end of a cut title ("depois da atualização de…"). */
const DANGLING =
  /(\s+(a|o|as|os|um|uma|de|da|do|das|dos|e|em|na|no|nas|nos|com|para|por|que|the|an|and|of|to|in|on|for))+$/i;

/**
 * A title from the text: its first line. A long one stops at the end of a sentence
 * when there is one in reach, or at a word, with "…". Empty when there is no text.
 */
export function titleFromText(text: string, max = TITLE_MAX): string {
  const line = firstLine(text) || text.trim().slice(0, max);
  if (line.length <= max) return line.replace(/(?<!\.)\.$/, '');
  const ends = [...line.matchAll(/[.!?](?=\s)/g)].map((match) => match.index);
  const end = ends.filter((index) => index >= SENTENCE_MIN && index < max).at(-1);
  if (end !== undefined) return line.slice(0, line[end] === '.' ? end : end + 1);
  const cut = line.slice(0, max);
  const space = cut.lastIndexOf(' ');
  const words = (space > max / 2 ? cut.slice(0, space) : cut).replace(DANGLING, '');
  return `${words.replace(/[\s,;:.-]+$/, '')}…`;
}

/** The complete ticket. Urgent asks for a solution now; the rest is what most requests are. */
export function ticketFromForm(form: QuickTicket, t: I18n['t']): TicketCreate {
  const room = form.room.trim();
  const description = form.description.trim();
  return {
    title: titleFromText(description) || t('Chamado: {room}', { room }),
    description,
    type: 'service',
    requester: form.requester.trim(),
    room,
    category: '',
    impact: 2,
    urgency: form.urgent ? 1 : 2,
    steps: '',
    tried: '',
    solution: '',
    cause: '',
    minutes: null,
  };
}

const ROOMS_MAX = 20;

/** The rooms of the tickets, the most recent first, each one once whatever its case. */
export function recentRooms(tickets: ReadonlyArray<Pick<TicketSummary, 'room' | 'createdAt'>>) {
  const rooms = new Map<string, string>();
  for (const ticket of [...tickets].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const room = ticket.room.trim();
    const key = room.toLocaleLowerCase('pt-BR');
    if (room !== '' && !rooms.has(key)) rooms.set(key, room);
  }
  return [...rooms.values()].slice(0, ROOMS_MAX);
}
