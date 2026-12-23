/**
 * Estudar: "what do you want to study today?" (docs/adr/0023).
 * - The suggestion of the day on the one big color screen, with the reason.
 * - Every other topic right below, one tap away: the person chooses.
 * - Short ways to review, and the week. Seasons and milestones live in the plan page.
 */
import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon, type IconName } from '../../components/ui/Icon.tsx';
import { BAR_FILL, DayBreak, PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys, useActivePerson, useProgress } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isoWeekday } from '../../../../shared/domain/calendar.ts';
import type { StudyToday, TopicSummary } from '../../../../shared/schemas/lesson.ts';
import { hasTechInterest } from '../../../../shared/schemas/profile.ts';
import { RichText } from '../study/RichText.tsx';
import { reasonText, topicPath } from '../study/topics.ts';
import { LINK, SCREEN } from '../study/ui.ts';
import { Boletim } from './Boletim.tsx';
import { WeekGrade } from './WeekGrade.tsx';

export function HomePage() {
  usePageTitle('Estudar');
  const { t } = useI18n();
  const person = useActivePerson();
  const query = useQuery({ queryKey: queryKeys.study, queryFn: api.study });

  if (query.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(query.error, t)}
      </Callout>
    );
  }
  if (query.isPending || !person) return <Spinner />;

  const study = query.data;
  const { settings, profile } = person;
  const suggested = study.topics.find((s) => s.topic === study.recommended) ?? null;
  const others = study.topics.filter((s) => s !== suggested);
  const theme = profile.otherTheme.trim();

  return (
    <div className="space-y-12">
      <PageHeader
        title={t('O que você quer estudar hoje?')}
        lead={study.restDay ? t('Hoje é sua folga planejada: estudar é opcional.') : undefined}
      />

      {!hasTechInterest(profile) && (
        <Callout>
          {theme
            ? t(
                'Ainda não há lições de {theme}. As de tecnologia e de inglês abaixo estão abertas para você.',
                { theme },
              )
            : t(
                'Ainda não há lições do seu tema. As de tecnologia e de inglês abaixo estão abertas para você.',
              )}
        </Callout>
      )}

      {suggested && <Suggestion study={study} summary={suggested} />}

      {others.length > 0 && (
        <section aria-labelledby="outros-temas" className="space-y-4">
          <DayBreak as="h2" id="outros-temas">
            {t('Ou escolha outro tema')}
          </DayBreak>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((summary) => (
              <TopicChoice key={summary.topic} summary={summary} />
            ))}
          </ul>
        </section>
      )}

      <QuickActions
        studied={study.topics.some((s) => s.lastPractice !== null || s.done > 0)}
        unpluggedToday={isoWeekday(study.today) === settings.unpluggedWeekday}
      />

      <WeekGrade rhythm={settings.rhythm} today={study.today} />
      <WeekNumbers />
    </div>
  );
}

function Suggestion({ study, summary }: { study: StudyToday; summary: TopicSummary }) {
  const i18n = useI18n();
  const { t } = i18n;
  const { topic, next, reasons } = summary;
  const begun = next?.status === 'in-progress';
  return (
    <section aria-labelledby="sugestao" className={cn(SCREEN, BAR_FILL[topicSeries(topic)])}>
      <p className="font-bold text-ink-muted">
        {t('Sugestão de hoje. Escolha outro tema se preferir.')}
      </p>
      <h2
        id="sugestao"
        className="mt-3 max-w-[18ch] text-[clamp(2rem,1.2rem+3.4vw,3.8rem)] leading-[1.03] tracking-[-0.03em]"
      >
        {t(topicLabel(topic))}
      </h2>
      {reasons.length > 0 && (
        // Two reasons are enough to understand why.
        <p className="mt-3 max-w-[48ch] text-lg text-ink-muted">
          {reasons
            .slice(0, 2)
            .map((reason) => reasonText(reason, study.today, i18n))
            .join(' ')}
        </p>
      )}
      <p className="mt-5 max-w-[48ch] text-lg">
        {next ? (
          <>
            <strong>
              <RichText text={next.title} />
            </strong>
            {', '}
            {t('{n} min', { n: next.minutes })}
          </>
        ) : (
          t('Você concluiu todas as lições deste tema.')
        )}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {next && (
          <Link to={`/licao/${next.id}`} className={LINK.onScreen}>
            <Icon name="play" />
            {begun ? t('Continuar a lição') : t('Começar a lição')}
          </Link>
        )}
        <Link to={`/treino/${topic}`} className={next ? LINK.onScreenQuiet : LINK.onScreen}>
          {t('Treinar exercícios')}
        </Link>
        <Link to={topicPath(topic)} className={cn(LINK.plain, 'px-3 text-ink')}>
          {t('Ver todas as lições')}
        </Link>
      </div>
    </section>
  );
}

function TopicChoice({ summary }: { summary: TopicSummary }) {
  const { t } = useI18n();
  const { topic, next, done, lessons } = summary;
  return (
    <li>
      <Link
        to={topicPath(topic)}
        className="flex h-full gap-3 rounded-[var(--radius-row)] border border-line bg-surface p-3 text-text no-underline transition-colors duration-150 hover:border-text"
      >
        <span aria-hidden className={cn('w-2 rounded-full', BAR_FILL[topicSeries(topic)])} />
        <span className="min-w-0 flex-1 py-1">
          <strong className="block text-lg leading-snug">{t(topicLabel(topic))}</strong>
          <span className="block text-sm text-muted">
            {t('{n} de {total} lições', { n: done, total: lessons })}
          </span>
          <span className="mt-1.5 block text-sm">
            {next ? <RichText text={next.title} /> : t('Tudo concluído')}
          </span>
        </span>
      </Link>
    </li>
  );
}

function QuickActions({
  studied,
  unpluggedToday,
}: {
  /** The mixed round only has something to mix after the first lesson. */
  studied: boolean;
  unpluggedToday: boolean;
}) {
  const { t } = useI18n();
  const review = useQuery({ queryKey: queryKeys.review, queryFn: api.review });
  const room = useQuery({ queryKey: queryKeys.editRoom, queryFn: api.editRoom });
  const cards = review.data ? review.data.counts.due + review.data.counts.newToday : 0;
  const wrong = room.data?.pending.length ?? 0;

  const actions: Array<{ to: string; icon: IconName; label: string }> = [
    {
      to: '/ensaios',
      icon: 'cards',
      label: cards > 0 ? t('Revisar cards ({n})', { n: cards }) : t('Revisão'),
    },
    ...(studied
      ? [{ to: '/treino/mixed', icon: 'refresh' as const, label: t('Treino misturado') }]
      : []),
    ...(wrong > 0
      ? [
          {
            to: '/sala-de-edicao',
            icon: 'scissors' as const,
            label: t('Refazer erros ({n})', { n: wrong }),
          },
        ]
      : []),
    { to: '/nivelamento', icon: 'target', label: t('Teste de nível') },
    {
      to: '/desplugada',
      icon: 'flag',
      label: unpluggedToday ? t('Sessão desplugada (é hoje)') : t('Sessão desplugada'),
    },
  ];
  return (
    <nav aria-label={t('Outras formas de praticar')} className="flex flex-wrap gap-2">
      {actions.map(({ to, icon, label }) => (
        <Link
          key={to}
          to={to}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-bold text-text no-underline hover:border-text hover:bg-raised"
        >
          <Icon name={icon} size={18} />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** The week in one line; the whole report is one tap behind. */
function WeekNumbers() {
  const { t } = useI18n();
  const progress = useProgress();
  const [open, setOpen] = useState(false);
  if (!progress.data) return null;
  const { daily, weekly } = progress.data;
  const { minutes, target } = weekly.thisWeek;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p>
          {target > 0
            ? t('Nesta semana: {minutes} de {target} min planejados.', { minutes, target })
            : t('Nesta semana: {minutes} min.', { minutes })}{' '}
          {daily.current > 1 && t('{n} dias seguidos.', { n: daily.current })}
        </p>
        <Button size="sm" variant="ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('Esconder os números') : t('Ver os números da semana')}
        </Button>
      </div>
      {open && <Boletim />}
    </div>
  );
}
