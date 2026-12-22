/**
 * Início, laid out like the evening on a TV channel (docs/adr/0017):
 * - "No ar hoje": a big screen in the color of today's series. The one bold
 *   element of the page.
 * - Sua grade: the week as color bars.
 * - The report of the week, the current season and what comes next.
 * The screen opens today's episode: the first unfinished one on today's topic
 *   (sample episodes for now; the catalog with its rows arrives in Phase 3).
 */
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { BAR_FILL, PageHeader } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys, useActivePerson, usePlan } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isoWeekday } from '../../../../shared/domain/calendar.ts';
import {
  FOCUS_SERIES,
  STUDY_FOCUS_LABELS,
  type StudyFocus,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import { FOCUS_TOPICS } from '../../../../shared/domain/director.ts';
import type { EpisodeSummary } from '../../../../shared/schemas/episode.ts';
import { MilestoneCard, SeasonCard, currentSeason, seasonTone } from '../roteiro/parts.tsx';
import { Boletim } from './Boletim.tsx';
import { WeekGrade } from './WeekGrade.tsx';

/** Today's episode: the first unfinished one on today's topic, or else the first unfinished one. */
export function todaysEpisode(
  episodes: readonly EpisodeSummary[],
  focus: StudyFocus,
): EpisodeSummary | null {
  const open = episodes.filter((e) => e.status === 'not-started' || e.status === 'in-progress');
  const topics: readonly string[] = FOCUS_TOPICS[focus];
  return open.find((e) => topics.includes(e.topic)) ?? open[0] ?? null;
}

const ACTION =
  'inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-bold no-underline transition-colors duration-150';

/** Today's screen: what is on, in the color of its series, with what you can do now. */
function OnAir({
  today,
  focus,
  unplugged,
  focusLabel,
  detail,
  tone,
}: {
  today: string;
  focus: StudyFocus;
  focusLabel: string;
  detail: string;
  tone: keyof typeof BAR_FILL;
  /** The weekly unplugged day: the desplugada comes first (plan §6). */
  unplugged: boolean;
}) {
  const { t, weekday } = useI18n();
  const review = useQuery({ queryKey: queryKeys.review, queryFn: api.review });
  const episodes = useQuery({ queryKey: queryKeys.episodes, queryFn: api.episodes });
  const toReview = review.data ? review.data.counts.due + review.data.counts.newToday : 0;
  const episode = !unplugged && episodes.data ? todaysEpisode(episodes.data, focus) : null;
  const filled = `${ACTION} bg-ink text-white hover:bg-[#2f3a55]`;
  const outlined = `${ACTION} border-2 border-ink text-ink hover:bg-ink/10`;

  return (
    <section
      aria-labelledby="no-ar"
      className={`scanlines relative overflow-hidden rounded-[var(--radius-screen)] px-6 py-8 text-ink sm:px-10 sm:py-12 ${BAR_FILL[tone]}`}
    >
      <p className="flex items-center gap-2.5 text-sm font-bold">
        <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-ink" />
        {t('No ar hoje, {weekday}', { weekday: weekday(today) })}
      </p>
      <h2
        id="no-ar"
        className="mt-4 max-w-[16ch] text-[clamp(2.1rem,1.2rem+3.6vw,4rem)] leading-[1.02] font-bold tracking-[-0.03em]"
      >
        {focusLabel}
      </h2>
      <p className="mt-4 max-w-[44ch] text-lg text-ink-muted">{detail}</p>
      {episode && (
        <p className="mt-6 max-w-[44ch] text-lg">
          <span className="text-ink-muted">{t('Episódio:')}</span> <strong>{episode.title}</strong>
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {unplugged && (
          <Link to="/desplugada" className={filled}>
            <Icon name="target" />
            {t('Começar a desplugada')}
          </Link>
        )}
        {episode && (
          <Link to={`/episodio/${episode.id}`} className={filled}>
            <Icon name="play" />
            {/* The player starts at the first scene, so it never promises to resume. */}
            {t('Assistir o episódio')}
          </Link>
        )}
        {toReview > 0 ? (
          <Link to="/ensaios" className={episode || unplugged ? outlined : filled}>
            <Icon name="cards" />
            {toReview === 1
              ? t('Revisar 1 card nos Ensaios')
              : t('Revisar {n} cards nos Ensaios', { n: toReview })}
          </Link>
        ) : (
          <Link to="/roteiro" className={episode || unplugged ? outlined : filled}>
            <Icon name="map" />
            {t('Abrir o roteiro')}
          </Link>
        )}
        {!episode && !unplugged && (
          <Link to="/ensaios/baralhos" className={outlined}>
            {t('Baralhos e cards')}
          </Link>
        )}
      </div>
    </section>
  );
}

/** The other ways to practice: the placement test and the takes to redo. */
function PracticeLinks() {
  const { t } = useI18n();
  const room = useQuery({ queryKey: queryKeys.editRoom, queryFn: api.editRoom });
  const takes = room.data?.pending.length ?? 0;
  const link = 'inline-flex min-h-11 items-center gap-2 font-bold';
  return (
    <nav aria-label={t('Outras práticas')} className="flex flex-wrap gap-x-6 px-1">
      <Link to="/sala-de-edicao" className={link}>
        <Icon name="scissors" />
        {takes === 0
          ? t('Sala de edição')
          : takes === 1
            ? t('Sala de edição: 1 tomada para refazer')
            : t('Sala de edição: {n} tomadas para refazer', { n: takes })}
      </Link>
      <Link to="/nivelamento" className={link}>
        <Icon name="target" />
        {t('Nivelamento')}
      </Link>
      <Link to="/desplugada" className={link}>
        <Icon name="flag" />
        {t('Sessão desplugada')}
      </Link>
    </nav>
  );
}

export function HomePage() {
  usePageTitle('Início');
  const { t, date } = useI18n();
  const person = useActivePerson();
  const plan = usePlan();

  if (plan.isPending || !person) return <Spinner />;
  if (plan.isLoadingError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(plan.error, t)}
      </Callout>
    );
  }

  const { today, plan: roteiro, milestones } = plan.data;
  const { settings } = person;
  const weekday = isoWeekday(today);
  const focus = settings.rhythm[String(weekday) as WeekdayKey];
  const season = currentSeason(roteiro.seasons, today) ?? roteiro.seasons[0];
  const next = milestones.filter((m) => !m.doneAt && m.date >= today).slice(0, 3);
  const unplugged = weekday === settings.unpluggedWeekday;

  return (
    <div className="space-y-14">
      <PageHeader title={t('Boas-vindas, {name}.', { name: person.name })} lead={date(today)} />

      <div className="space-y-3">
        <OnAir
          today={today}
          focus={focus}
          unplugged={unplugged && focus !== 'rest'}
          tone={FOCUS_SERIES[focus] ?? 'plain'}
          focusLabel={t(STUDY_FOCUS_LABELS[focus])}
          detail={
            focus === 'rest'
              ? t('Folga planejada: descansar também faz parte do plano.')
              : unplugged
                ? t('Dia da sessão desplugada: sem IA, sem dicas e sem consulta.')
                : t('Um episódio de {n} min no seu ritmo.', { n: settings.episodeMinutes })
          }
        />
        <p className="max-w-[65ch] px-1 text-sm text-muted">
          {t(
            'Por enquanto, os episódios são de amostra; os de verdade chegam na Fase 3. Cada um abre quando você conclui o anterior, e o Diretor vai escolher o do dia entre os que estão abertos.',
          )}
        </p>
        <PracticeLinks />
      </div>

      <WeekGrade rhythm={settings.rhythm} today={today} />

      <Boletim />

      {season && (
        <section aria-labelledby="temporada-atual" className="space-y-4">
          <h2 id="temporada-atual" className="text-xl">
            {t('Temporada atual')}
          </h2>
          <SeasonCard
            season={season}
            today={today}
            compact
            tone={seasonTone(roteiro.seasons.indexOf(season))}
          />
        </section>
      )}

      {next.length > 0 && (
        <section aria-labelledby="proximos-marcos" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="proximos-marcos" className="text-xl">
              {t('Próximos marcos')}
            </h2>
            <Link to="/roteiro" className="inline-flex min-h-11 items-center text-sm font-bold">
              {t('Ver o roteiro completo')}
            </Link>
          </div>
          <ol className="grid gap-2">
            {next.map((milestone) => (
              <li key={milestone.id}>
                <MilestoneCard milestone={milestone} today={today} compact />
              </li>
            ))}
          </ol>
        </section>
      )}

      <aside className="rounded-[var(--radius-card)] border border-line p-5 text-sm text-muted sm:p-6">
        <strong className="text-text">{t('Lembrete do relatório:')}</strong>{' '}
        {t(
          'a IA é professora particular, não autora. Pergunte “por quê”, tente depurar sozinho antes de pedir ajuda e nunca entregue código que você não sabe explicar.',
        )}
      </aside>
    </div>
  );
}
