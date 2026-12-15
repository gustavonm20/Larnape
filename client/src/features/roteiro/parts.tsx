/**
 * Pieces of "Seu roteiro", shared by the Roteiro page, the Início and the
 * onboarding preview. On the stripboard (docs/adr/0015), seasons are day breaks
 * and everything with a date or an order (milestones, priorities, days of the
 * week) is a strip.
 */
import type { ReactNode } from 'react';
import { Badge, Callout, ProgressBar } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak, Strip } from '../../components/ui/Strip.tsx';
import { msg, useI18n, type I18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import {
  MILESTONE_KIND_LABELS,
  REPORT_STATUS_LABELS,
  countdown,
  formatMilestoneDate,
  milestoneTitle,
} from '../../lib/labels.ts';
import { daysBetween, type IsoDate, type Weekday } from '../../../../shared/domain/calendar.ts';
import {
  FOCUS_SERIES,
  STUDY_FOCUS_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  fundamentalById,
  type Rhythm,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import type { Priority } from '../../../../shared/domain/personalize.ts';
import type {
  Deadline,
  MilestoneDraft,
  PlanNote,
  PlannedSeason,
} from '../../../../shared/domain/plan.ts';
import type { Milestone } from '../../../../shared/schemas/api.ts';

const ORIGIN_LABELS: Record<PlannedSeason['origin'], string> = {
  report: msg('Do relatório de carreira'),
  briefing: msg('Do briefing do app'),
  'app-suggestion': msg('Sugestão do app, não do relatório'),
};

export function seasonName(season: Pick<PlannedSeason, 'number' | 'title'>, t: I18n['t']): string {
  return season.number === null
    ? t(season.title)
    : t('Temporada {n}: {title}', { n: season.number, title: t(season.title) });
}

export function currentSeason(seasons: readonly PlannedSeason[], today: IsoDate) {
  return seasons.find((s) => s.start <= today && today <= s.end) ?? null;
}

function weeks(start: IsoDate, end: IsoDate): number {
  return Math.max(1, Math.round((daysBetween(start, end) + 1) / 7));
}

const DEADLINE_REASONS: Record<Deadline['reason'], (d: Deadline) => string> = {
  graduation: (d) =>
    d.internshipLimit
      ? msg('a formatura vem antes do limite de 2 anos de estágio')
      : msg('a data da sua formatura'),
  'internship-limit': (d) =>
    d.graduationDate
      ? msg('o limite de 2 anos de estágio vem antes da formatura')
      : msg('o limite de 2 anos de estágio'),
  target: () => msg('a data que você escolheu'),
  default: () => msg('12 meses a partir do começo, porque não há outra data; revise perto do fim'),
};

export function DeadlineSummary({ deadline }: { deadline: Deadline }) {
  const { t, date } = useI18n();
  return (
    <p className="text-muted">
      {t('Prazo do seu roteiro:')} <strong className="text-text">{date(deadline.date)}</strong> (
      {t(DEADLINE_REASONS[deadline.reason](deadline))}).
    </p>
  );
}

export function PlanNotes({ notes }: { notes: readonly PlanNote[] }) {
  const { tx } = useI18n();
  if (notes.length === 0) return null;
  return (
    <div className="space-y-2">
      {notes.map((note) => (
        <Callout key={note.code} tone={note.code === 'deadline-passed' ? 'danger' : 'info'}>
          {tx(note.text)}
        </Callout>
      ))}
    </div>
  );
}

interface SeasonProps {
  season: PlannedSeason;
  today: IsoDate;
  compact?: boolean;
}

/** A season: a day break with its dates, then what it holds for this person. */
export function SeasonCard({ season, today, compact }: SeasonProps) {
  const { t, tx, date } = useI18n();
  const isCurrent = season.start <= today && today <= season.end;
  const isPast = season.end < today;
  const total = daysBetween(season.start, season.end) + 1;
  const elapsed = Math.min(daysBetween(season.start, today) + 1, total);
  const name = seasonName(season, t);

  return (
    <article aria-label={name} className="space-y-3">
      <DayBreak>
        <span className="min-w-0 truncate">{name}</span>
        <span className="figures shrink-0 font-normal">
          {date(season.start, 'short')} – {date(season.end, 'short')}
        </span>
      </DayBreak>

      <div className="space-y-3 px-1">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>{t('{n} semanas', { n: weeks(season.start, season.end) })}</span>
          {isCurrent && (
            <Badge tone="accent" icon="play">
              {t('em andamento')}
            </Badge>
          )}
          {isPast && (
            <Badge tone="neutral" icon="check">
              {t('encerrada')}
            </Badge>
          )}
          {season.origin === 'app-suggestion' && <Badge tone="info">{t('sugestão do app')}</Badge>}
        </p>

        {isCurrent && (
          <ProgressBar
            value={elapsed}
            max={total}
            label={t('Tempo decorrido da {season}', { season: name })}
          />
        )}

        {season.personalFocus.length > 0 && (
          <ul className="space-y-1" aria-label={t('Para você nesta temporada')}>
            {season.personalFocus.map((line) => (
              <li key={line.key + JSON.stringify(line.params ?? {})} className="flex gap-2">
                <Icon name="target" size={18} className="mt-0.5 shrink-0 text-accent-text" />
                <span>{tx(line)}</span>
              </li>
            ))}
          </ul>
        )}

        {!compact && (season.technicalFocus.length > 0 || season.careerFocus.length > 0) && (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {season.technicalFocus.length > 0 && (
              <div>
                <dt className="font-bold text-text">{t('Foco técnico')}</dt>
                <dd className="text-muted">
                  <ul className="mt-1 list-disc pl-5">
                    {season.technicalFocus.map((item) => (
                      <li key={item}>{t(item)}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            {season.careerFocus.length > 0 && (
              <div>
                <dt className="font-bold text-text">{t('Carreira')}</dt>
                <dd className="text-muted">
                  <ul className="mt-1 list-disc pl-5">
                    {season.careerFocus.map((item) => (
                      <li key={item}>{t(item)}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        )}

        <p className="text-sm">
          <span className="font-bold text-text">{t('Season finale:')} </span>
          <span className="text-muted">{t(season.finale)}</span>
        </p>
        {!compact && <p className="text-xs text-subtle">{t(ORIGIN_LABELS[season.origin])}</p>}
      </div>
    </article>
  );
}

type MilestoneLike = Pick<
  Milestone,
  | 'id'
  | 'title'
  | 'description'
  | 'kind'
  | 'date'
  | 'precision'
  | 'source'
  | 'reportStatus'
  | 'isEstimate'
  | 'caveat'
> & { ruleId: string | null } & Partial<
    Pick<Milestone, 'edited' | 'doneAt' | 'notes' | 'linkVerified'>
  >;

interface MilestoneCardProps {
  milestone: MilestoneLike | MilestoneDraft;
  today: IsoDate;
  actions?: ReactNode;
  compact?: boolean;
}

/** The short date in the left column of a strip: day/month, month/year or the quarter. */
function leadDate(milestone: Pick<Milestone, 'date' | 'precision'>, language: string): string {
  const [y, m, d] = milestone.date.split('-');
  if (milestone.precision === 'day') return `${d}/${m}`;
  if (milestone.precision === 'month') return `${m}/${y!.slice(2)}`;
  const quarter = Math.ceil(Number(m) / 3);
  return language === 'en' ? `Q${quarter}` : `${quarter}ºT`;
}

/** A milestone: a strip with the date, then its source, status and your notes. */
export function MilestoneCard({ milestone, today, actions, compact }: MilestoneCardProps) {
  const i18n = useI18n();
  const { t, language } = i18n;
  const kind = MILESTONE_KIND_LABELS[milestone.kind];
  const status = REPORT_STATUS_LABELS[milestone.reportStatus];
  const full = milestone as MilestoneLike;
  const done = !!full.doneAt;
  const title = milestoneTitle(full, t);

  return (
    <article
      aria-label={title}
      className={cn(
        'overflow-hidden rounded-[3px] border border-line bg-surface',
        done && 'opacity-90',
      )}
    >
      <Strip
        tone={kind.series}
        lead={leadDate(milestone, language)}
        title={<span className={cn(done && 'line-through')}>{title}</span>}
        detail={`${formatMilestoneDate(milestone, i18n)}, ${t(kind.label)}`}
        aside={
          done ? (
            <span className="inline-flex items-center gap-1 text-sm font-bold">
              <Icon name="check" size={16} /> {t('feito')}
            </span>
          ) : (
            <span className="figures text-sm font-bold whitespace-nowrap">
              {countdown(today, milestone.date, t)}
            </span>
          )
        }
        className="rounded-none border-0"
      />

      {!compact && (
        <div className="space-y-2 px-4 py-3 text-sm">
          <p className="text-muted">{t(milestone.description)}</p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-subtle">
              {t('Fonte:')} {t(milestone.source)}
            </span>
            <Badge
              tone={milestone.reportStatus === 'verified' ? 'success' : 'neutral'}
              title={t(status.hint)}
            >
              {t(status.label)}
            </Badge>
            {milestone.isEstimate && <Badge tone="info">{t('estimativa')}</Badge>}
            {full.linkVerified === false && (
              <Badge tone="neutral">{t('link não verificado')}</Badge>
            )}
            {full.edited && (
              <Badge tone="neutral" icon="edit">
                {t('data editada por você')}
              </Badge>
            )}
          </div>
          {milestone.caveat && (
            <p className="text-muted">
              <strong className="text-text">{t('Ressalva:')}</strong> {t(milestone.caveat)}
            </p>
          )}
          {full.notes && (
            <p className="rounded-[3px] bg-sunken px-3 py-2 text-muted">
              <strong className="text-text">{t('Suas notas:')}</strong> {full.notes}
            </p>
          )}
          {actions && <div className="flex flex-wrap gap-2 pt-1">{actions}</div>}
        </div>
      )}
    </article>
  );
}

/** Explains the status badges, so color is never the only signal. */
export function StatusLegend() {
  const { t } = useI18n();
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {Object.values(REPORT_STATUS_LABELS).map((status) => (
        <div key={status.label}>
          <dt className="font-bold text-text">{t(status.label)}</dt>
          <dd className="text-muted">{t(status.hint)}</dd>
        </div>
      ))}
      <div>
        <dt className="font-bold text-text">{t('Link não verificado')}</dt>
        <dd className="text-muted">
          {t(
            'O relatório traz as fontes só pelo nome. O app ainda não abriu nenhum link para conferir (ver as pendências de verificação).',
          )}
        </dd>
      </div>
      <div>
        <dt className="font-bold text-text">{t('Estimativa')}</dt>
        <dd className="text-muted">
          {t('Data calculada por uma regra do relatório, não por um dado.')}
        </dd>
      </div>
    </dl>
  );
}

const PRIORITY_LABELS: Record<Priority['priority'], string> = {
  high: msg('prioridade alta'),
  medium: msg('prioridade média'),
  keep: msg('só revisão'),
};

/** The fundamentals in the order the plan works on them, each with its reasons. */
export function PrioritiesList({
  priorities,
  limit,
}: {
  priorities: readonly Priority[];
  limit?: number;
}) {
  const { t, tx } = useI18n();
  const shown = limit ? priorities.slice(0, limit) : priorities;
  return (
    <ol className="grid gap-2">
      {shown.map((p, index) => (
        <Strip
          as="li"
          key={p.id}
          tone={fundamentalById(p.id).series}
          // Only high priorities get the full color: the color says "start here".
          quiet={p.priority !== 'high'}
          lead={index + 1}
          title={t(p.label)}
          detail={p.reasons.map(tx).join('; ')}
          aside={
            <span className="rounded-full border border-black/30 px-2 py-0.5 text-xs font-bold whitespace-nowrap">
              {t(PRIORITY_LABELS[p.priority])}
            </span>
          }
        />
      ))}
    </ol>
  );
}

/** The weekly rhythm as seven strips, today marked. */
export function RhythmWeek({ rhythm, today }: { rhythm: Rhythm; today?: Weekday }) {
  const { t } = useI18n();
  return (
    <ol className="grid gap-1.5" aria-label={t('Ritmo da semana')}>
      {WEEKDAYS.map((day) => {
        const focus = rhythm[String(day) as WeekdayKey];
        const isToday = day === today;
        return (
          <Strip
            as="li"
            key={day}
            size="sm"
            tone={FOCUS_SERIES[focus] ?? 'plain'}
            lead={<span className="inline-block w-9">{t(WEEKDAY_LABELS[day].short)}</span>}
            title={t(STUDY_FOCUS_LABELS[focus])}
            aside={isToday ? <span className="text-xs font-bold">{t('hoje')}</span> : undefined}
            aria-current={isToday ? 'date' : undefined}
            className={cn(isToday && 'outline-2 outline-offset-2 outline-accent-border')}
          />
        );
      })}
    </ol>
  );
}
