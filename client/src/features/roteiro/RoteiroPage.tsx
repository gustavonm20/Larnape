/** "Seu roteiro": the seasons with real dates and the milestone timeline. */
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import {
  errorMessage,
  useActivePerson,
  usePatchMilestone,
  usePlan,
  useRecalculateMilestones,
} from '../../lib/api.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { formatDateBR, isAppDate } from '../../../../shared/domain/calendar.ts';
import type { Milestone, MilestonePatch } from '../../../../shared/schemas/api.ts';
import {
  DeadlineSummary,
  MilestoneCard,
  PlanNotes,
  PrioritiesList,
  RhythmWeek,
  SeasonCard,
  StatusLegend,
} from './parts.tsx';

const PRECISION_OPTIONS = [
  { value: 'day', label: 'Dia exato' },
  { value: 'month', label: 'Até o fim do mês' },
  { value: 'quarter', label: 'Até o fim do trimestre' },
];

function EditMilestoneDialog({
  milestone,
  onClose,
}: {
  milestone: Milestone;
  onClose: () => void;
}) {
  const patch = usePatchMilestone();
  const [date, setDate] = useState(milestone.date);
  const [precision, setPrecision] = useState(milestone.precision);
  const [notes, setNotes] = useState(milestone.notes);
  const [done, setDone] = useState(!!milestone.doneAt);
  const [tried, setTried] = useState(false);
  const dateError =
    tried && !isAppDate(date) ? 'Informe uma data válida, com dia, mês e ano.' : undefined;

  function save() {
    setTried(true);
    if (!isAppDate(date)) return;
    const changes: MilestonePatch = {};
    // Only a real change of date marks the milestone as edited (recalculations then leave it alone).
    if (date !== milestone.date) changes.date = date;
    if (precision !== milestone.precision) changes.precision = precision;
    if (notes !== milestone.notes) changes.notes = notes;
    if (done !== !!milestone.doneAt) changes.done = done;
    if (Object.keys(changes).length === 0) return onClose();
    patch.mutate({ id: milestone.id, patch: changes }, { onSuccess: onClose });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Editar marco"
      description={milestone.title}
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="Data"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={dateError}
          />
          <SelectField
            label="Precisão"
            value={precision}
            onChange={(e) => setPrecision(e.target.value as Milestone['precision'])}
            options={PRECISION_OPTIONS}
          />
        </div>
        {milestone.ruleId && (
          <p className="text-sm text-muted">
            Se você mudar a data, ela deixa de ser recalculada quando o perfil mudar.
          </p>
        )}
        <TextAreaField
          label="Notas"
          optional
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
        />
        <Switch label="Marco concluído" checked={done} onCheckedChange={setDone} />
        {patch.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(patch.error)}
          </Callout>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button variant="primary" type="submit" icon="check" disabled={patch.isPending}>
            Salvar
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function RoteiroPage() {
  usePageTitle('Seu roteiro');
  const { data, isPending, isError, error } = usePlan();
  const person = useActivePerson();
  const patch = usePatchMilestone();
  const recalculate = useRecalculateMilestones();
  const [editing, setEditing] = useState<Milestone | null>(null);

  if (isPending) return <Spinner label="Montando seu roteiro…" />;
  if (isError) {
    return (
      <Callout tone="danger" role="alert" title="Não foi possível carregar o roteiro">
        {errorMessage(error)}
      </Callout>
    );
  }

  const { today, planStart, plan, milestones } = data;
  const upcoming = milestones.filter((m) => !m.doneAt && m.date >= today);
  const done = milestones.filter((m) => m.doneAt);
  const past = milestones.filter((m) => !m.doneAt && m.date < today);

  const actionsFor = (milestone: Milestone) => (
    <>
      {/* The hidden part tells screen readers which of the many "Editar" buttons this is. */}
      <Button size="sm" icon="edit" onClick={() => setEditing(milestone)}>
        Editar<span className="sr-only">: {milestone.title}</span>
      </Button>
      <Button
        size="sm"
        variant="ghost"
        icon={milestone.doneAt ? 'refresh' : 'check'}
        disabled={patch.isPending}
        onClick={() => patch.mutate({ id: milestone.id, patch: { done: !milestone.doneAt } })}
      >
        {milestone.doneAt ? 'Desmarcar' : 'Marcar como feito'}
        <span className="sr-only">: {milestone.title}</span>
      </Button>
    </>
  );

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="font-mono text-sm text-accent-text">
          INT. SEU ROTEIRO — ATÉ {formatDateBR(plan.deadline.date, 'month').toUpperCase()}
        </p>
        <h1 className="text-3xl font-bold">Seu roteiro</h1>
        <p className="text-muted">
          Plano por temporada até o seu prazo, feito a partir das suas respostas. Hoje é{' '}
          <strong className="text-text">{formatDateBR(today)}</strong>; o plano foi gerado a partir
          de {formatDateBR(planStart)}.
        </p>
        <DeadlineSummary deadline={plan.deadline} />
        <PlanNotes notes={plan.notes} />
      </header>

      {plan.priorities.length > 0 && (
        <section aria-labelledby="foco" className="space-y-4">
          <div>
            <h2 id="foco" className="text-xl font-bold">
              Seu foco
            </h2>
            <p className="text-sm text-muted">
              Os fundamentos em ordem: o que mais importa para os seus interesses e você conhece
              menos vem primeiro. É uma sugestão do app; mude seu nível em Configurações e a ordem
              se ajusta.
            </p>
          </div>
          <PrioritiesList priorities={plan.priorities} />
        </section>
      )}

      {person && (
        <section aria-labelledby="semana" className="space-y-4">
          <h2 id="semana" className="text-xl font-bold">
            Sua semana
          </h2>
          <RhythmWeek rhythm={person.settings.rhythm} />
        </section>
      )}

      <section aria-labelledby="temporadas" className="space-y-4">
        <h2 id="temporadas" className="text-xl font-bold">
          Temporadas
        </h2>
        <ol className="grid gap-4">
          {plan.seasons.map((season) => (
            <li key={season.id}>
              <SeasonCard season={season} today={today} />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="marcos" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="marcos" className="text-xl font-bold">
              Marcos
            </h2>
            <p className="text-sm text-muted">
              Datas editáveis, cada uma com fonte e status (dados de dez/2026).
            </p>
          </div>
          <Button
            size="sm"
            icon="refresh"
            disabled={recalculate.isPending}
            onClick={() => recalculate.mutate()}
          >
            Recalcular a partir do perfil
          </Button>
        </div>
        {recalculate.isSuccess && (
          <Callout tone="success" role="status">
            Marcos recalculados. Os que você editou ficaram como estavam.
          </Callout>
        )}
        {(patch.isError || recalculate.isError) && (
          <Callout tone="danger" role="alert">
            {errorMessage(patch.error ?? recalculate.error)}
          </Callout>
        )}

        <h3 className="font-mono text-sm font-bold text-muted uppercase">
          Próximos ({upcoming.length})
        </h3>
        <ol className="grid gap-3">
          {upcoming.map((milestone) => (
            <li key={milestone.id}>
              <MilestoneCard milestone={milestone} today={today} actions={actionsFor(milestone)} />
            </li>
          ))}
        </ol>

        {done.length > 0 && (
          <details className="rounded-md border border-line p-4">
            <summary className="cursor-pointer font-bold">Concluídos ({done.length})</summary>
            <ol className="mt-3 grid gap-3">
              {done.map((milestone) => (
                <li key={milestone.id}>
                  <MilestoneCard
                    milestone={milestone}
                    today={today}
                    actions={actionsFor(milestone)}
                  />
                </li>
              ))}
            </ol>
          </details>
        )}

        {past.length > 0 && (
          <details className="rounded-md border border-line p-4">
            <summary className="cursor-pointer font-bold">Já passaram ({past.length})</summary>
            <ol className="mt-3 grid gap-3">
              {past.map((milestone) => (
                <li key={milestone.id}>
                  <MilestoneCard
                    milestone={milestone}
                    today={today}
                    actions={actionsFor(milestone)}
                  />
                </li>
              ))}
            </ol>
          </details>
        )}
      </section>

      <section aria-labelledby="legenda" className="space-y-3">
        <h2 id="legenda" className="text-lg font-bold">
          O que significam os selos
        </h2>
        <StatusLegend />
      </section>

      {editing && <EditMilestoneDialog milestone={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
