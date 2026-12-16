/**
 * Provisional Início, laid out like the call sheet of a shoot (docs/adr/0015):
 * today's strip first, then the week, the current season and what comes next.
 * The production report (streaks, week, level) comes from the engine (Phase 2.2).
 * The catalog with "Episódio de hoje" and the rows arrives in Phases 2 and 3.
 */
import { Link } from 'react-router';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { PageHeader, Strip } from '../../components/ui/Strip.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { errorMessage, useActivePerson, usePlan } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isoWeekday } from '../../../../shared/domain/calendar.ts';
import {
  FOCUS_SERIES,
  STUDY_FOCUS_LABELS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import { Boletim } from './Boletim.tsx';
import { MilestoneCard, RhythmWeek, SeasonCard, currentSeason } from '../roteiro/parts.tsx';

export function HomePage() {
  usePageTitle('Início');
  const { t, date, weekday: weekdayName } = useI18n();
  const person = useActivePerson();
  const plan = usePlan();

  if (plan.isPending || !person) return <Spinner />;
  if (plan.isError) {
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
  const dayLine = `${weekdayName(today)}, ${date(today)}`;

  return (
    <div className="space-y-12">
      <PageHeader title={t('Boas-vindas, {name}.', { name: person.name })} lead={dayLine} />

      <section aria-labelledby="hoje" className="space-y-3">
        <h2 id="hoje" className="text-xl">
          {t('Hoje')}
        </h2>
        <Strip
          size="lg"
          drawTab
          tone={FOCUS_SERIES[focus] ?? 'plain'}
          lead={<span className="inline-block w-12">{t(WEEKDAY_LABELS[weekday].short)}</span>}
          title={t(STUDY_FOCUS_LABELS[focus])}
          detail={
            focus === 'rest'
              ? t('Folga planejada: descansar também faz parte do plano.')
              : unplugged
                ? t('Dia da sessão desplugada: sem IA, sem dicas e sem consulta.')
                : t('Um episódio de {n} min no seu ritmo.', { n: settings.episodeMinutes })
          }
        />
        <p className="max-w-[65ch] text-sm text-muted">
          {t(
            'Os episódios chegam nas Fases 2 e 3. Cada um abre quando você conclui o anterior, e o Diretor escolhe o do dia entre os que estão abertos.',
          )}
        </p>
      </section>

      <Boletim />

      <section aria-labelledby="semana" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="semana" className="text-xl">
            {t('Sua semana')}
          </h2>
          <Link to="/configuracoes" className="text-sm font-bold">
            {t('Mudar o ritmo')}
          </Link>
        </div>
        <RhythmWeek rhythm={settings.rhythm} today={weekday} />
      </section>

      {season && (
        <section aria-labelledby="temporada-atual" className="space-y-3">
          <h2 id="temporada-atual" className="text-xl">
            {t('Temporada atual')}
          </h2>
          <SeasonCard season={season} today={today} compact />
        </section>
      )}

      {next.length > 0 && (
        <section aria-labelledby="proximos-marcos" className="space-y-3">
          <div className="flex items-end justify-between gap-3">
            <h2 id="proximos-marcos" className="text-xl">
              {t('Próximos marcos')}
            </h2>
            <Link to="/roteiro" className="inline-flex items-center gap-1 text-sm font-bold">
              {t('Ver o roteiro completo')} <Icon name="arrowRight" size={16} />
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

      <p className="max-w-[65ch] border-l-4 border-line-strong pl-4 text-sm text-muted">
        <strong className="text-text">{t('Lembrete do relatório:')}</strong>{' '}
        {t(
          'a IA é professora particular, não autora. Pergunte “por quê”, tente depurar sozinho antes de pedir ajuda e nunca entregue código que você não sabe explicar.',
        )}
      </p>
    </div>
  );
}
