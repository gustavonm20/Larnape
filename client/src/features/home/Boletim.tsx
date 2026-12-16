/**
 * The production report of the week (Phase 2.2): the daily streak, the weekly
 * goal, the level and the last 14 days, all derived on the server from the
 * study history. No pressure: a missed day is shown as it is, without blame,
 * and the only comparison is with yourself.
 */
import { Callout } from '../../components/ui/Card.tsx';
import { Strip } from '../../components/ui/Strip.tsx';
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
  met: 'bg-tab-data border-tab-data',
  missed: 'border-line-strong bg-transparent',
  shielded: 'bg-accent border-text rounded-full',
  rest: 'border-dashed border-line-strong bg-transparent',
  pending: 'border-dotted border-text bg-transparent',
};

function RecentDays({ recent }: { recent: ProgressSummary['daily']['recent'] }) {
  const { t, date } = useI18n();
  return (
    <div className="space-y-2">
      <ol className="flex flex-wrap gap-1.5" aria-label={t('Últimos 14 dias')}>
        {recent.map((d) => (
          <li
            key={d.day}
            className={cn('h-5 w-5 shrink-0 rounded-[3px] border-2', DAY_STYLES[d.kind])}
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
            <span className={cn('inline-block h-3 w-3 rounded-[2px] border-2', DAY_STYLES[kind])} />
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
  if (progress.isError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(progress.error, t)}
      </Callout>
    );
  }

  const { daily, weekly, xp, league } = progress.data;
  const { level } = xp;
  const week = weekly.thisWeek;

  return (
    <section aria-labelledby="boletim" className="space-y-3">
      <h2 id="boletim" className="text-xl">
        {t('Boletim da semana')}
      </h2>
      <div className="grid gap-2">
        <Strip
          quiet
          tone="data"
          lead={<span className="inline-block w-12 text-2xl">{daily.current}</span>}
          title={t('Ofensiva (dias seguidos de estudo)')}
          detail={[
            t('Melhor: {n}.', { n: daily.best }),
            daily.shields > 0
              ? t('Protetores guardados: {n}.', { n: daily.shields })
              : t('Mais {n} dias seguidos e você ganha um protetor.', {
                  n: daily.daysToNextShield,
                }),
          ].join(' ')}
        />
        <Strip
          quiet
          tone="code"
          lead={<span className="inline-block w-12 text-2xl">{weekly.current}</span>}
          title={t('Ofensiva semanal (semanas com a meta cumprida)')}
          detail={
            week.target > 0
              ? t('Nesta semana: {minutes} de {target} min planejados.', {
                  minutes: week.minutes,
                  target: week.target,
                })
              : t('Nada planejado nesta semana.')
          }
        />
        <Strip
          quiet
          tone="career"
          lead={<span className="inline-block w-12 text-2xl">{level.number}</span>}
          title={t('Nível {n}: {name}', { n: level.number, name: t(level.name) })}
          detail={
            level.next === null
              ? t('{xp} XP (pontos de experiência). Último nível.', { xp: xp.total })
              : t('{xp} XP (pontos de experiência). Faltam {left} XP para o próximo nível.', {
                  xp: xp.total,
                  left: level.next - xp.total,
                })
          }
        />
      </div>
      <RecentDays recent={daily.recent} />
      <p className="max-w-[65ch] text-sm text-muted">
        {league.average === null
          ? t('Esta é a sua primeira semana. A comparação é só com você mesmo e começa na próxima.')
          : t('Nesta semana: {now} min. Sua média nas últimas {weeks} semanas: {average} min.', {
              now: league.thisWeek,
              weeks: league.weeksCompared,
              average: league.average,
            })}
      </p>
    </section>
  );
}
