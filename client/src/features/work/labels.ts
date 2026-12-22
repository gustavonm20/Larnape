/**
 * Words of the Modo Trabalho: ticket types, statuses, priorities and the note
 * templates. Portuguese keys (msg), shown with t() in the person's language.
 */
import { msg, type I18n } from '../../i18n/index.tsx';
import type { StripTone } from '../../components/ui/Strip.tsx';
import type { ImpactLevel, TicketStatus, TicketType } from '../../../../shared/schemas/work.ts';

type T = I18n['t'];

export const TYPE_LABELS: Record<TicketType, string> = {
  service: msg('Atendimento'),
  task: msg('Tarefa sua'),
  improvement: msg('Melhoria'),
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  new: msg('Novo'),
  'in-progress': msg('Em andamento'),
  'waiting-user': msg('Aguardando usuário'),
  'waiting-third': msg('Aguardando terceiro'),
  resolved: msg('Resolvido'),
  closed: msg('Fechado'),
};

export const IMPACT_LABELS: Record<ImpactLevel, string> = {
  1: msg('Alto: muita gente ou um serviço importante parado'),
  2: msg('Médio: algumas pessoas ou um serviço lento'),
  3: msg('Baixo: uma pessoa, com um jeito de contornar'),
};

export const URGENCY_LABELS: Record<ImpactLevel, string> = {
  1: msg('Alta: precisa de solução agora'),
  2: msg('Média: pode esperar algumas horas'),
  3: msg('Baixa: pode esperar alguns dias'),
};

/** 1 (critical) to 5 (planned), from impact × urgency. */
const PRIORITY_WORDS: Record<number, string> = {
  1: msg('crítica'),
  2: msg('alta'),
  3: msg('média'),
  4: msg('baixa'),
  5: msg('planejada'),
};

export function priorityWord(priority: number, t: T): string {
  return t(PRIORITY_WORDS[priority] ?? PRIORITY_WORDS[3]!);
}

/**
 * The chip color says the priority, in series colors (never the brand blue or
 * amber), and the text next to it always says it too.
 */
export function priorityTone(priority: number): StripTone {
  if (priority <= 2) return 'security';
  if (priority === 3) return 'languages';
  return 'plain';
}

// The suggested categories (shared/domain/work.ts) are Portuguese keys too:
// their English entries are in en.ts, next to the other words of this file.

export type TemplateId = 'shift' | 'procedure' | 'meeting';

export const TEMPLATES: ReadonlyArray<{ id: TemplateId; name: string; headings: string[] }> = [
  {
    id: 'shift',
    name: msg('Diário do turno'),
    headings: [
      msg('O que chegou'),
      msg('O que resolvi'),
      msg('O que ficou pendente'),
      msg('O que aprendi'),
    ],
  },
  {
    id: 'procedure',
    name: msg('Procedimento'),
    headings: [msg('Objetivo'), msg('Passo a passo'), msg('Como conferir')],
  },
  {
    id: 'meeting',
    name: msg('Reunião'),
    headings: [msg('Pauta'), msg('Decisões'), msg('Próximos passos')],
  },
];

/** The body a template writes: one Markdown heading per part, with room below. */
export function templateBody(id: TemplateId, t: T): string {
  const template = TEMPLATES.find((item) => item.id === id)!;
  return template.headings.map((heading) => `## ${t(heading)}\n\n`).join('');
}

export const SENSITIVE_LABELS = {
  password: msg('Parece uma senha: considere mascarar (por exemplo, "senha: ****").'),
  cpf: msg('Parece um CPF: considere mascarar (por exemplo, "***.***.***-12").'),
  card: msg(
    'Parece um número de cartão: considere mascarar (por exemplo, só os 4 últimos dígitos).',
  ),
} as const;
