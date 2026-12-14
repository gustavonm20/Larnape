/**
 * Provisional Início. The catalog with "Episódio de hoje" and the rows arrives
 * in Phase 3; for now it shows where you are in the plan and what comes next.
 */
import { Link } from 'react-router';
import { Clapper } from '../../components/brand/Brand.tsx';
import { Callout, Card, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { errorMessage, useAppState, usePlan } from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { formatDateBR, isoWeekday } from '../../../../shared/domain/calendar.ts';
import {
  STUDY_FOCUS_LABELS,
  WEEKDAY_LABELS,
  type WeekdayKey,
} from '../../../../shared/domain/catalog.ts';
import { MilestoneCard, SeasonCard, currentSeason } from '../roteiro/parts.tsx';

export function HomePage() {
  usePageTitle('Início');
  const state = useAppState();
  const plan = usePlan();

  if (plan.isPending || !state.data) return <Spinner />;
  if (plan.isError) {
    return (
      <Callout tone="danger" role="alert">
        {errorMessage(plan.error)}
      </Callout>
    );
  }

  const { today, plan: roteiro, milestones } = plan.data;
  const { profile, settings } = state.data;
  const weekday = isoWeekday(today);
  const focus = settings.rhythm[String(weekday) as WeekdayKey];
  const season = currentSeason(roteiro.seasons, today) ?? roteiro.seasons[0];
  const next = milestones.filter((m) => !m.doneAt && m.date >= today).slice(0, 3);
  const name = profile?.displayName ? `, ${profile.displayName}` : '';

  return (
    <div className="space-y-10">
      <section className="spotlight flex flex-wrap items-center gap-6 rounded-lg border border-line bg-surface p-6 shadow-card">
        <Clapper size={96} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-mono text-sm text-accent-text">
            {WEEKDAY_LABELS[weekday].long.toUpperCase()} · {formatDateBR(today).toUpperCase()}
          </p>
          <h1 className="text-3xl font-bold">Boas-vindas{name}.</h1>
          <p className="text-muted">
            No seu ritmo semanal, hoje é dia de{' '}
            <strong className="text-text">{STUDY_FOCUS_LABELS[focus]}</strong>.
            {weekday === settings.unpluggedWeekday && ' Hoje também é dia da sessão desplugada.'}
          </p>
        </div>
      </section>

      <Callout tone="accent" title="O catálogo de episódios ainda está em produção">
        O episódio do dia, as fileiras e o botão “Ação!” chegam nas Fases 2 e 3. Enquanto isso,
        confira o <Link to="/roteiro">seu roteiro</Link> e ajuste o ritmo em{' '}
        <Link to="/configuracoes">Configurações</Link>.
      </Callout>

      {season && (
        <section aria-labelledby="temporada-atual" className="space-y-3">
          <h2 id="temporada-atual" className="text-xl font-bold">
            Temporada atual
          </h2>
          <SeasonCard season={season} today={today} />
        </section>
      )}

      <section aria-labelledby="proximos-marcos" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <h2 id="proximos-marcos" className="text-xl font-bold">
            Próximos marcos
          </h2>
          <Link to="/roteiro" className="inline-flex items-center gap-1 text-sm font-bold">
            Ver o roteiro completo <Icon name="arrowRight" size={16} />
          </Link>
        </div>
        <ol className="grid gap-3 md:grid-cols-3">
          {next.map((milestone) => (
            <li key={milestone.id}>
              <MilestoneCard milestone={milestone} today={today} compact />
            </li>
          ))}
        </ol>
      </section>

      <Card className="text-sm text-muted">
        <p>
          <strong className="text-text">Lembrete do relatório:</strong> a IA é professora
          particular, não autora. Pergunte “por quê”, tente depurar sozinho antes de pedir ajuda e
          nunca entregue código que você não sabe explicar.
        </p>
      </Card>
    </div>
  );
}
