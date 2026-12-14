/** Portuguese labels for values that travel between client and server in English. */
import type { ReportStatus } from '../../../shared/schemas/common.ts';
import type { MilestoneKind } from '../../../shared/schemas/content.ts';
import type { Series } from '../../../shared/domain/catalog.ts';
import { daysBetween, formatDateBR, type IsoDate } from '../../../shared/domain/calendar.ts';
import type { Milestone } from '../../../shared/schemas/api.ts';

export const REPORT_STATUS_LABELS: Record<ReportStatus, { label: string; hint: string }> = {
  verified: {
    label: 'Verificado pelo relatório',
    hint: 'O relatório de carreira marca esta informação como verificada (dados de dez/2026).',
  },
  cited: {
    label: 'Citado no relatório',
    hint: 'O relatório cita a fonte, sem marcar se foi verificada.',
  },
  unverified: {
    label: 'Não verificado',
    hint: 'O relatório marca esta informação como não verificada.',
  },
  uncertain: {
    label: 'Incerto',
    hint: 'Informação incerta ou a confirmar.',
  },
  profile: {
    label: 'Do seu perfil',
    hint: 'Uma data que você informou no onboarding.',
  },
  suggestion: {
    label: 'Sugestão do app',
    hint: 'Uma sugestão do Larnape, não um dado do relatório. Ajuste à sua realidade.',
  },
};

export const MILESTONE_KIND_LABELS: Record<MilestoneKind, { label: string; series: Series }> = {
  conversion: { label: 'Efetivação', series: 'career' },
  internship: { label: 'Estágio', series: 'systems' },
  course: { label: 'Curso', series: 'code' },
  career: { label: 'Carreira', series: 'career' },
  credential: { label: 'Credencial', series: 'security' },
  event: { label: 'Evento', series: 'languages' },
  graduation: { label: 'Formatura', series: 'cloud' },
};

export function formatMilestoneDate(milestone: Pick<Milestone, 'date' | 'precision'>): string {
  if (milestone.precision === 'day') return formatDateBR(milestone.date);
  if (milestone.precision === 'month') return `até ${formatDateBR(milestone.date, 'month')}`;
  return `até o ${formatDateBR(milestone.date, 'quarter')}`;
}

/** "hoje", "amanhã", "em 12 dias", "há 3 dias". */
export function countdown(today: IsoDate, date: IsoDate): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'hoje';
  if (days === 1) return 'amanhã';
  if (days === -1) return 'ontem';
  if (days > 0) return `em ${days} dias`;
  return `há ${-days} dias`;
}

export const SERIES_TEXT_CLASS: Record<Series, string> = {
  data: 'text-series-data',
  code: 'text-series-code',
  tools: 'text-series-tools',
  systems: 'text-series-systems',
  cloud: 'text-series-cloud',
  security: 'text-series-security',
  languages: 'text-series-languages',
  career: 'text-series-career',
};
