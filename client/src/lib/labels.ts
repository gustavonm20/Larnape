/**
 * Labels for values that travel between client and server in English. The
 * labels are Portuguese keys (msg), shown with t() in the person's language.
 */
import type { I18n } from '../i18n/index.tsx';
import { msg } from '../i18n/index.tsx';
import type { ReportStatus } from '../../../shared/schemas/common.ts';
import type { MilestoneKind } from '../../../shared/schemas/content.ts';
import type { Series } from '../../../shared/domain/catalog.ts';
import { daysBetween, type IsoDate } from '../../../shared/domain/calendar.ts';
import type { Milestone } from '../../../shared/schemas/api.ts';

export const REPORT_STATUS_LABELS: Record<ReportStatus, { label: string; hint: string }> = {
  verified: {
    label: msg('Verificado pelo relatório'),
    hint: msg('O relatório de carreira marca esta informação como verificada (dados de dez/2026).'),
  },
  cited: {
    label: msg('Citado no relatório'),
    hint: msg('O relatório cita a fonte, sem marcar se foi verificada.'),
  },
  unverified: {
    label: msg('Não verificado'),
    hint: msg('O relatório marca esta informação como não verificada.'),
  },
  uncertain: {
    label: msg('Incerto'),
    hint: msg('Informação incerta ou a confirmar.'),
  },
  profile: {
    label: msg('Do seu perfil'),
    hint: msg('Uma data que você informou no onboarding.'),
  },
  suggestion: {
    label: msg('Sugestão do app'),
    hint: msg('Uma sugestão do Larnape, não um dado do relatório. Ajuste à sua realidade.'),
  },
};

export const MILESTONE_KIND_LABELS: Record<MilestoneKind, { label: string; series: Series }> = {
  conversion: { label: msg('Efetivação'), series: 'career' },
  internship: { label: msg('Estágio'), series: 'systems' },
  course: { label: msg('Curso'), series: 'code' },
  career: { label: msg('Carreira'), series: 'career' },
  credential: { label: msg('Credencial'), series: 'security' },
  event: { label: msg('Evento'), series: 'languages' },
  graduation: { label: msg('Formatura'), series: 'cloud' },
};

export function formatMilestoneDate(
  milestone: Pick<Milestone, 'date' | 'precision'>,
  { t, date }: Pick<I18n, 't' | 'date'>,
): string {
  if (milestone.precision === 'day') return date(milestone.date);
  if (milestone.precision === 'month') {
    return t('até {date}', { date: date(milestone.date, 'month') });
  }
  return t('até o {date}', { date: date(milestone.date, 'quarter') });
}

/** "hoje", "amanhã", "em 12 dias", "há 3 dias". */
export function countdown(today: IsoDate, date: IsoDate, t: I18n['t']): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('hoje');
  if (days === 1) return t('amanhã');
  if (days === -1) return t('ontem');
  if (days > 0) return t('em {n} dias', { n: days });
  return t('há {n} dias', { n: -days });
}

/**
 * A milestone repeated by the plan (the semiannual reports) has the occurrence
 * in its id: "relatorio-semestral-2" is the 2nd one.
 */
export function milestoneTitle(
  milestone: Pick<Milestone, 'id' | 'title'> & { ruleId: string | null },
  t: I18n['t'],
): string {
  const title = t(milestone.title);
  const suffix = milestone.ruleId ? milestone.id.slice(milestone.ruleId.length) : '';
  const occurrence = /^-(\d+)$/.exec(suffix)?.[1];
  return occurrence ? t('{title} ({n}º)', { title, n: occurrence }) : title;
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
