/**
 * "Seu roteiro": the plan of the active person. Dates are the suggested pace;
 * episodes open when the ones before them are done (docs/adr/0013).
 */
import { useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Dialog, Switch } from '../../components/ui/Dialog.tsx';
import { SelectField, TextAreaField, TextField } from '../../components/ui/Field.tsx';
import { PageHeader } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import {
  errorMessage,
  useActivePerson,
  usePatchMilestone,
  usePlan,
  useRecalculateMilestones,
} from '../../lib/api.ts';
import { milestoneTitle } from '../../lib/labels.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isAppDate, isoWeekday } from '../../../../shared/domain/calendar.ts';
import type { Milestone, MilestonePatch } from '../../../../shared/schemas/api.ts';
import {
  DeadlineSummary,
  MilestoneCard,
  PlanNotes,
  PrioritiesList,
  RhythmWeek,
  SeasonCard,
  SeasonTimeline,
  seasonTone,
  StatusLegend,
} from './parts.tsx';

const PRECISION_OPTIONS = [
  { value: 'day', label: msg('Dia exato') },
  { value: 'month', label: msg('Até o fim do mês') },
  { value: 'quarter', label: msg('Até o fim do trimestre') },
];

function EditMilestoneDialog({
  milestone,
  onClose,
}: {
  milestone: Milestone;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const patch = usePatchMilestone();
  const [date, setDate] = useState(milestone.date);
  const [precision, setPrecision] = useState(milestone.precision);
  const [notes, setNotes] = useState(milestone.notes);
  const [done, setDone] = useState(!!milestone.doneAt);
  const [tried, setTried] = useState(false);
  const dateError =
    tried && !isAppDate(date) ? msg('Informe uma data válida, com dia, mês e ano.') : undefined;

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
      title={t('Editar marco')}
      description={milestoneTitle(milestone, t)}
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
            label={t('Data')}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={dateError}
          />
          <SelectField
            label={t('Precisão')}
            value={precision}
            onChange={(e) => setPrecision(e.target.value as Milestone['precision'])}
            options={PRECISION_OPTIONS.map((o) => ({ ...o, label: t(o.label) }))}
          />
        </div>
        {milestone.ruleId && (
          <p className="text-sm text-muted">
            {t('Se você mudar a data, ela deixa de ser recalculada quando o perfil mudar.')}
          </p>
        )}
        <TextAreaField
          label={t('Notas')}
          optional
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={2000}
        />
        <Switch label={t('Marco concluído')} checked={done} onCheckedChange={setDone} />
        {patch.isError && (
          <Callout tone="danger" role="alert">
            {errorMessage(patch.error, t)}
          </Callout>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('Cancelar')}
          </Button>
          <Button variant="primary" type="submit" icon="check" disabled={patch.isPending}>
            {t('Salvar')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function RoteiroPage() {
  usePageTitle('Seu roteiro');
  const { t, date } = useI18n();
  const { data, isPending, isLoadingError, error } = usePlan();
  const person = useActivePerson();
  const patch = usePatchMilestone();
  const recalculate = useRecalculateMilestones();
  const [editing, setEditing] = useState<Milestone | null>(null);

  if (isPending) return <Spinner label={t('Montando seu roteiro…')} />;
  if (isLoadingError) {
    return (
      <Callout tone="danger" role="alert" title={t('Não foi possível carregar o roteiro')}>
        {errorMessage(error, t)}
      </Callout>
    );
  }

  const { today, planStart, plan, milestones } = data;
  const upcoming = milestones.filter((m) => !m.doneAt && m.date >= today);
  const done = milestones.filter((m) => m.doneAt);
  const past = milestones.filter((m) => !m.doneAt && m.date < today);

  const actionsFor = (milestone: Milestone) => {
    const title = milestoneTitle(milestone, t);
    return (
      <>
        {/* The hidden part tells screen readers which of the many "Editar" buttons this is. */}
        <Button size="sm" icon="edit" onClick={() => setEditing(milestone)}>
          {t('Editar')}
          <span className="sr-only">: {title}</span>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          icon={milestone.doneAt ? 'refresh' : 'check'}
          disabled={patch.isPending}
          onClick={() => patch.mutate({ id: milestone.id, patch: { done: !milestone.doneAt } })}
        >
          {milestone.doneAt ? t('Desmarcar') : t('Marcar como feito')}
          <span className="sr-only">: {title}</span>
        </Button>
      </>
    );
  };

  const milestoneList = (list: Milestone[]) => (
    <ol className="grid gap-3">
      {list.map((milestone) => (
        <li key={milestone.id}>
          <MilestoneCard milestone={milestone} today={today} actions={actionsFor(milestone)} />
        </li>
      ))}
    </ol>
  );

  return (
    <div className="space-y-12">
      <PageHeader
        title={t('Seu roteiro')}
        lead={t(
          'O plano até {date}, feito a partir das suas respostas e gerado em {start}. As datas são um ritmo sugerido: cada episódio abre quando você conclui os anteriores.',
          { date: date(plan.deadline.date, 'month'), start: date(planStart) },
        )}
      >
        <DeadlineSummary deadline={plan.deadline} />
        <PlanNotes notes={plan.notes} />
      </PageHeader>

      <SeasonTimeline seasons={plan.seasons} today={today} />

      {plan.priorities.length > 0 && (
        <section aria-labelledby="foco" className="space-y-4">
          <div className="space-y-1">
            <h2 id="foco" className="text-xl">
              {t('Seu foco')}
            </h2>
            <p className="max-w-[65ch] text-sm text-muted">
              {t(
                'Os fundamentos em ordem: o que mais importa para os seus interesses e você conhece menos vem primeiro. É uma sugestão do app; mude seu nível em Configurações e a ordem se ajusta.',
              )}
            </p>
          </div>
          <PrioritiesList priorities={plan.priorities} />
        </section>
      )}

      {person && (
        <section aria-labelledby="semana" className="space-y-4">
          <h2 id="semana" className="text-xl">
            {t('Sua semana')}
          </h2>
          <RhythmWeek rhythm={person.settings.rhythm} today={isoWeekday(today)} />
        </section>
      )}

      <section aria-labelledby="temporadas" className="space-y-6">
        <h2 id="temporadas" className="text-xl">
          {t('Temporadas')}
        </h2>
        <ol className="grid gap-4">
          {plan.seasons.map((season, index) => (
            <li key={season.id}>
              <SeasonCard season={season} today={today} tone={seasonTone(index)} />
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="marcos" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="marcos" className="text-xl">
              {t('Marcos')}
            </h2>
            <p className="text-sm text-muted">
              {t('Datas editáveis, cada uma com fonte e status (dados de dez/2026).')}
            </p>
          </div>
          <Button
            size="sm"
            icon="refresh"
            disabled={recalculate.isPending}
            onClick={() => recalculate.mutate()}
          >
            {t('Recalcular a partir do perfil')}
          </Button>
        </div>
        {recalculate.isSuccess && (
          <Callout tone="success" role="status">
            {t('Marcos recalculados. Os que você editou ficaram como estavam.')}
          </Callout>
        )}
        {(patch.isError || recalculate.isError) && (
          <Callout tone="danger" role="alert">
            {errorMessage(patch.error ?? recalculate.error, t)}
          </Callout>
        )}

        <h3 className="text-base text-muted">{t('Próximos ({n})', { n: upcoming.length })}</h3>
        {milestoneList(upcoming)}

        {done.length > 0 && (
          <details className="rounded-[var(--radius-row)] border border-line p-4">
            <summary className="min-h-11 cursor-pointer py-2.5 font-bold">
              {t('Concluídos ({n})', { n: done.length })}
            </summary>
            <div className="mt-3">{milestoneList(done)}</div>
          </details>
        )}

        {past.length > 0 && (
          <details className="rounded-[var(--radius-row)] border border-line p-4">
            <summary className="min-h-11 cursor-pointer py-2.5 font-bold">
              {t('Já passaram ({n})', { n: past.length })}
            </summary>
            <div className="mt-3">{milestoneList(past)}</div>
          </details>
        )}
      </section>

      <section aria-labelledby="legenda" className="space-y-3">
        <h2 id="legenda" className="text-lg">
          {t('O que significam os selos')}
        </h2>
        <StatusLegend />
      </section>

      {editing && <EditMilestoneDialog milestone={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
