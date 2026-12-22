/**
 * The report of the week (Phase 2.2): the daily streak, the weekly
 * goal, the level and the last 14 days, all derived on the server from the
 * study history. No pressure: a missed day is shown as it is, without blame,
 * and the only comparison is with yourself.
 */
import type { ReactNode } from 'react';
import { Callout, ProgressBar } from '../../components/ui/Card.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { errorMessage, useProgress } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import type { DayKind } from '../../../../shared/domain/streak.ts';
import type { ProgressSummary } from '../../../../shared/schemas/engine.ts';

const DAY_LABELS: Record<DayKind, string> = {
  met: msg('meta mínima cumprida'),
  missed: msg('sem estudo'),
  shielded: msg('protegido por um protetor'),
  rest: msg('folga planejada'),
  pending: msg('hoje, ainda em aberto'),
};

// Each kind has its own shape, so the row never depends on color alone.
const DAY_STYLES: Record<DayKind, string> = {
  met: 'rounded-full bg-text border-text',
  missed: 'rounded-full border-line-strong bg-transparent',
  shielded: 'rounded-[3px] rotate-45 scale-75 bg-bar-code border-text',
  rest: 'rounded-full border-dashed border-line-strong bg-transparent',
  pending: 'rounded-full border-dotted border-text bg-transparent',
};

function RecentDays({ recent }: { recent: ProgressSummary['daily']['recent'] }) {
  const { t, date } = useI18n();
  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap gap-1.5" aria-label={t('Últimos 14 dias')}>
        {recent.map((d) => (
          <li
            key={d.day}
            className={cn('h-5 w-5 shrink-0 border-2', DAY_STYLES[d.kind])}
            title={`${date(d.day)}: ${t(DAY_LABELS[d.kind])}`}
          >
            <span className="sr-only">
              {date(d.day)}: {t(DAY_LABELS[d.kind])}
              {d.minutes > 0 ? `, ${t('{n} min', { n: d.minutes })}` : ''}
            </span>
          </li>
        ))}
      </ol>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden>
        {(['met', 'shielded', 'rest', 'missed'] as const).map((kind) => (
          <li key={kind} className="inline-flex items-center gap-1.5">
            <span className={cn('inline-block h-3 w-3 border-2', DAY_STYLES[kind])} />
            {t(DAY_LABELS[kind])}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Boletim() {
  const { t } = useI18n();
  const progress = useProgress();

  if (progress.isPending) return null;
  if (progress.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(progress.error, t)}
      </Callout>
    );
  }

  const { daily, weekly, xp, league } = progress.data;
  const { level } = xp;
  const week = weekly.thisWeek;

  const weekDetail =
    week.target > 0
      ? t('Nesta semana: {minutes} de {target} min planejados.', {
          minutes: week.minutes,
          target: week.target,
        })
      : t('Nada planejado nesta semana.');

  return (
    <section aria-labelledby="boletim" className="space-y-4">
      <h2 id="boletim" className="text-xl">
        {t('Boletim da semana')}
      </h2>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface">
        <dl className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <Figure
            label={t('Ofensiva (dias seguidos de estudo)')}
            value={daily.current}
            detail={[
              t('Melhor: {n}.', { n: daily.best }),
              daily.shields > 0
                ? t('Protetores guardados: {n}.', { n: daily.shields })
                : t('Mais {n} dias seguidos e você ganha um protetor.', {
                    n: daily.daysToNextShield,
                  }),
            ].join(' ')}
          />
          <Figure
            label={t('Ofensiva semanal (semanas com a meta cumprida)')}
            value={weekly.current}
            detail={weekDetail}
          >
            {week.target > 0 && (
              <ProgressBar value={week.minutes} max={week.target} label={weekDetail} />
            )}
          </Figure>
          <Figure
            label={t('Nível {n}: {name}', { n: level.number, name: t(level.name) })}
            value={level.number}
            detail={
              level.next === null
                ? t('{xp} XP (pontos de experiência). Último nível.', { xp: xp.total })
                : t('{xp} XP (pontos de experiência). Faltam {left} XP para o próximo nível.', {
                    xp: xp.total,
                    left: level.next - xp.total,
                  })
            }
          >
            <ProgressBar
              value={Math.round(level.progress * 100)}
              max={100}
              label={t('Caminho até o próximo nível')}
            />
          </Figure>
        </dl>
        <div className="space-y-4 border-t border-line p-5 sm:p-6">
          <RecentDays recent={daily.recent} />
          <p className="max-w-[65ch] text-sm text-muted">
            {league.average === null
              ? t(
                  'Esta é a sua primeira semana. A comparação é só com você mesmo e começa na próxima.',
                )
              : t(
                  'Nesta semana: {now} min. Sua média nas últimas {weeks} semanas: {average} min.',
                  {
                    now: league.thisWeek,
                    weeks: league.weeksCompared,
                    average: league.average,
                  },
                )}
          </p>
        </div>
      </div>
    </section>
  );
}

/** One figure of the report: what it counts, the number, and what it means. */
function Figure({
  label,
  value,
  detail,
  children,
}: {
  label: string;
  value: number;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 p-5 sm:p-6">
      <dt className="text-sm font-bold text-muted">{label}</dt>
      <dd className="figures font-display text-5xl leading-none font-semibold tracking-[-0.04em]">
        {value}
      </dd>
      <dd className="text-sm text-muted">{detail}</dd>
      {children && <dd className="mt-auto pt-1">{children}</dd>}
    </div>
  );
}
