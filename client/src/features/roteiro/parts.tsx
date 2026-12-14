/** Pieces of "Seu roteiro", shared by the Roteiro page, the Início and the onboarding preview. */
import type { ReactNode } from 'react';
import { Badge, Callout, ProgressBar } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { cn } from '../../lib/cn.ts';
import {
  MILESTONE_KIND_LABELS,
  REPORT_STATUS_LABELS,
  SERIES_TEXT_CLASS,
  countdown,
  formatMilestoneDate,
} from '../../lib/labels.ts';
import { daysBetween, formatDateBR, type IsoDate } from '../../../../shared/domain/calendar.ts';
import {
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
  report: 'Do relatório de carreira',
  briefing: 'Do briefing do app',
  'app-suggestion': 'Sugestão do app, não do relatório',
};

export function seasonName(season: Pick<PlannedSeason, 'number' | 'title'>): string {
  return season.number === null ? season.title : `Temporada ${season.number} · ${season.title}`;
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
      ? 'a formatura vem antes do limite de 2 anos de estágio'
      : 'a data da sua formatura',
  'internship-limit': (d) =>
    d.graduationDate
      ? 'o limite de 2 anos de estágio vem antes da formatura'
      : 'o limite de 2 anos de estágio',
  target: () => 'a data que você escolheu',
  default: () => '12 meses a partir do começo, porque não há outra data; revise perto do fim',
};

export function DeadlineSummary({ deadline }: { deadline: Deadline }) {
  return (
    <p className="text-muted">
      Prazo do seu roteiro: <strong className="text-text">{formatDateBR(deadline.date)}</strong> (
      {DEADLINE_REASONS[deadline.reason](deadline)}).
    </p>
  );
}

const PRIORITY_LABELS: Record<
  Priority['priority'],
  { label: string; tone: 'accent' | 'info' | 'success' }
> = {
  high: { label: 'prioridade alta', tone: 'accent' },
  medium: { label: 'prioridade média', tone: 'info' },
  keep: { label: 'só revisão', tone: 'success' },
};

/** The fundamentals in the order the plan works on them, each with its reasons. */
export function PrioritiesList({
  priorities,
  limit,
}: {
  priorities: readonly Priority[];
  limit?: number;
}) {
  const shown = limit ? priorities.slice(0, limit) : priorities;
  return (
    <ol className="grid gap-2">
      {shown.map((p, index) => {
        const fundamental = fundamentalById(p.id);
        const label = PRIORITY_LABELS[p.priority];
        return (
          <li
            key={p.id}
            className="flex flex-wrap items-start justify-between gap-2 rounded-md border border-line bg-surface px-4 py-3"
          >
            <div className="min-w-0">
              <p className="font-bold">
                <span className="font-mono text-muted">{index + 1}. </span>
                <span className={SERIES_TEXT_CLASS[fundamental.series]}>{p.label}</span>
              </p>
              <p className="text-sm text-muted">{p.reasons.join(' · ')}</p>
            </div>
            <Badge tone={label.tone}>{label.label}</Badge>
          </li>
        );
      })}
    </ol>
  );
}

/** The weekly rhythm as seven labeled days. */
export function RhythmWeek({ rhythm }: { rhythm: Rhythm }) {
  return (
    <ul
      className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
      aria-label="Ritmo da semana"
    >
      {WEEKDAYS.map((day) => {
        const focus = rhythm[String(day) as WeekdayKey];
        return (
          <li
            key={day}
            className={cn(
              'rounded-md border px-3 py-2 text-sm',
              focus === 'rest' ? 'border-line text-subtle' : 'border-line-strong bg-surface',
            )}
          >
            <span className="block font-mono text-xs text-muted uppercase">
              {WEEKDAY_LABELS[day].short}
            </span>
            <span className="block font-bold">{STUDY_FOCUS_LABELS[focus]}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function PlanNotes({ notes }: { notes: readonly PlanNote[] }) {
  if (notes.length === 0) return null;
  return (
    <div className="space-y-2">
      {notes.map((note) => (
        <Callout key={note.code} tone={note.code === 'deadline-passed' ? 'danger' : 'info'}>
          {note.message}
        </Callout>
      ))}
    </div>
  );
}

interface SeasonCardProps {
  season: PlannedSeason;
  today: IsoDate;
  compact?: boolean;
}

export function SeasonCard({ season, today, compact }: SeasonCardProps) {
  const isCurrent = season.start <= today && today <= season.end;
  const isPast = season.end < today;
  const elapsed = Math.min(
    daysBetween(season.start, today) + 1,
    daysBetween(season.start, season.end) + 1,
  );
  const total = daysBetween(season.start, season.end) + 1;

  return (
    <article
      aria-label={seasonName(season)}
      className={cn(
        'rounded-md border bg-surface p-5 shadow-card',
        isCurrent ? 'spotlight border-accent-border' : 'border-line',
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold uppercase">{seasonName(season)}</h3>
          <p className="font-mono text-sm text-muted">
            {formatDateBR(season.start, 'short')} → {formatDateBR(season.end, 'short')} ·{' '}
            {weeks(season.start, season.end)} semanas
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {isCurrent && (
            <Badge tone="accent" icon="play">
              em andamento
            </Badge>
          )}
          {isPast && (
            <Badge tone="neutral" icon="check">
              encerrada
            </Badge>
          )}
          {season.origin === 'app-suggestion' && <Badge tone="info">sugestão do app</Badge>}
        </div>
      </header>

      {isCurrent && (
        <ProgressBar
          className="mt-3"
          value={elapsed}
          max={total}
          label={`Tempo decorrido da ${seasonName(season)}`}
        />
      )}

      {season.personalFocus.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" aria-label="Para você nesta temporada">
          {season.personalFocus.map((item) => (
            <li key={item} className="flex gap-2">
              <Icon name="target" size={16} className="mt-0.5 shrink-0 text-accent-text" />
              <span className="text-text">{item}</span>
            </li>
          ))}
        </ul>
      )}

      {!compact && (season.technicalFocus.length > 0 || season.careerFocus.length > 0) && (
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {season.technicalFocus.length > 0 && (
            <div>
              <dt className="font-bold text-text">Foco técnico</dt>
              <dd className="text-muted">
                <ul className="mt-1 list-disc pl-5">
                  {season.technicalFocus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {season.careerFocus.length > 0 && (
            <div>
              <dt className="font-bold text-text">Carreira</dt>
              <dd className="text-muted">
                <ul className="mt-1 list-disc pl-5">
                  {season.careerFocus.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      )}

      <p className="mt-4 text-sm">
        <span className="font-mono font-bold text-accent-text">SEASON FINALE · </span>
        <span className="text-muted">{season.finale}</span>
      </p>
      {!compact && <p className="mt-2 text-xs text-subtle">{ORIGIN_LABELS[season.origin]}</p>}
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
> &
  Partial<Pick<Milestone, 'edited' | 'doneAt' | 'notes' | 'linkVerified'>>;

interface MilestoneCardProps {
  milestone: MilestoneLike | MilestoneDraft;
  today: IsoDate;
  actions?: ReactNode;
  compact?: boolean;
}

export function MilestoneCard({ milestone, today, actions, compact }: MilestoneCardProps) {
  const kind = MILESTONE_KIND_LABELS[milestone.kind];
  const status = REPORT_STATUS_LABELS[milestone.reportStatus];
  const full = milestone as MilestoneLike;
  const done = !!full.doneAt;

  return (
    <article
      aria-label={milestone.title}
      className={cn('rounded-md border border-line bg-surface p-4', done && 'opacity-80')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Icon
            name={done ? 'check' : 'flag'}
            className={cn('mt-1 shrink-0', SERIES_TEXT_CLASS[kind.series])}
          />
          <div className="min-w-0">
            <h3 className={cn('font-sans text-base font-bold', done && 'line-through')}>
              {milestone.title}
            </h3>
            <p className="text-sm text-muted">
              <span className="font-mono">{formatMilestoneDate(milestone)}</span>
              {' · '}
              <span className={SERIES_TEXT_CLASS[kind.series]}>{kind.label}</span>
            </p>
          </div>
        </div>
        {!done && (
          <Badge tone={milestone.date < today ? 'neutral' : 'accent'} icon="clock">
            {countdown(today, milestone.date)}
          </Badge>
        )}
      </div>

      {!compact && <p className="mt-2 text-sm text-muted">{milestone.description}</p>}

      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-subtle">Fonte: {milestone.source}</span>
        <Badge
          tone={milestone.reportStatus === 'verified' ? 'success' : 'neutral'}
          title={status.hint}
        >
          {status.label}
        </Badge>
        {milestone.isEstimate && <Badge tone="info">estimativa</Badge>}
        {full.linkVerified === false && <Badge tone="neutral">link não verificado</Badge>}
        {full.edited && (
          <Badge tone="neutral" icon="edit">
            data editada por você
          </Badge>
        )}
        {done && (
          <Badge tone="success" icon="check">
            feito
          </Badge>
        )}
      </div>

      {milestone.caveat && (
        <p className="mt-2 text-sm text-muted">
          <strong className="text-text">Ressalva:</strong> {milestone.caveat}
        </p>
      )}
      {full.notes && (
        <p className="mt-2 rounded-sm bg-sunken px-3 py-2 text-sm text-muted">
          <strong className="text-text">Suas notas:</strong> {full.notes}
        </p>
      )}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}

/** Explains the status badges, so color is never the only signal. */
export function StatusLegend() {
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-2">
      {Object.values(REPORT_STATUS_LABELS).map((status) => (
        <div key={status.label}>
          <dt className="font-bold text-text">{status.label}</dt>
          <dd className="text-muted">{status.hint}</dd>
        </div>
      ))}
      <div>
        <dt className="font-bold text-text">Link não verificado</dt>
        <dd className="text-muted">
          O relatório traz as fontes só pelo nome. O app ainda não abriu nenhum link para conferir
          (ver as pendências de verificação).
        </dd>
      </div>
      <div>
        <dt className="font-bold text-text">Estimativa</dt>
        <dd className="text-muted">Data calculada por uma regra do relatório, não por um dado.</dd>
      </div>
    </dl>
  );
}
