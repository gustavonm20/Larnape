/**
 * Onboarding of a new person: six short steps, then "Seu roteiro" is generated
 * with real dates. It is the same for everyone and adapts to the answers: each
 * step only asks what applies, the settings follow the "Do seu jeito" answers,
 * and the plan follows the situation, goal, interests and level.
 *
 * Each step is a form, so Enter moves on. The answers are kept as a draft on this
 * device, so a closed tab or a server that went down does not lose them.
 */
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import {
  INITIAL_PROFILE,
  INITIAL_SETTINGS,
  STEPS,
  clearDraft,
  loadDraft,
  saveDraft,
  type StepId,
} from './steps.ts';
import { Clapper, Wordmark } from '../../components/brand/Brand.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, ProgressBar, Spinner } from '../../components/ui/Card.tsx';
import { api, errorMessage, useAppState } from '../../lib/api.ts';
import { switchPerson } from '../../lib/person.ts';
import { applyAppearance } from '../../lib/preferences.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { ErrorSummary } from '../profile/ErrorSummary.tsx';
import {
  DirectionFields,
  IdentityFields,
  StartingPointFields,
  StudySettingsFields,
  StudyTimeFields,
  WayFields,
} from '../profile/ProfileFields.tsx';
import { validateProfile, validateSettings, type FieldErrors } from '../profile/validation.ts';
import {
  DeadlineSummary,
  MilestoneCard,
  PlanNotes,
  PrioritiesList,
  RhythmWeek,
  SeasonCard,
} from '../roteiro/parts.tsx';
import { adaptSettings, suggestRhythm } from '../../../../shared/domain/personalize.ts';
import type { Profile, Settings } from '../../../../shared/schemas/profile.ts';

function PreviewStep({ profile, settings }: { profile: Profile; settings: Settings }) {
  const preview = useQuery({
    queryKey: ['plan-preview', profile],
    queryFn: () => api.previewPlan(profile),
  });

  if (preview.isPending) return <Spinner label="Gerando seu roteiro…" />;
  if (preview.isError) {
    return (
      <div className="space-y-3">
        <Callout tone="danger" role="alert" title="Não foi possível gerar a prévia">
          {errorMessage(preview.error)} Suas respostas estão guardadas neste aparelho.
        </Callout>
        <Button icon="refresh" disabled={preview.isFetching} onClick={() => void preview.refetch()}>
          {preview.isFetching ? 'Tentando…' : 'Tentar de novo'}
        </Button>
      </div>
    );
  }

  const { today, plan, milestones } = preview.data;
  const next = milestones.filter((m) => m.date >= today).slice(0, 4);
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <DeadlineSummary deadline={plan.deadline} />
        <PlanNotes notes={plan.notes} />
      </div>
      {plan.priorities.length > 0 && (
        <section aria-labelledby="previa-foco" className="space-y-3">
          <h2 id="previa-foco" className="text-lg font-bold">
            Seu foco, em ordem
          </h2>
          <PrioritiesList priorities={plan.priorities} limit={5} />
        </section>
      )}
      <section aria-labelledby="previa-ritmo" className="space-y-3">
        <h2 id="previa-ritmo" className="text-lg font-bold">
          Sua semana
        </h2>
        <RhythmWeek rhythm={settings.rhythm} />
        <p className="text-sm text-muted">Dá para mudar qualquer dia depois, em Configurações.</p>
      </section>
      <section aria-labelledby="previa-temporadas" className="space-y-3">
        <h2 id="previa-temporadas" className="text-lg font-bold">
          Temporadas
        </h2>
        <ol className="grid gap-3">
          {plan.seasons.map((season) => (
            <li key={season.id}>
              <SeasonCard season={season} today={today} compact />
            </li>
          ))}
        </ol>
      </section>
      {milestones.length > 0 && (
        <section aria-labelledby="previa-marcos" className="space-y-3">
          <h2 id="previa-marcos" className="text-lg font-bold">
            Próximos marcos ({milestones.length} no total, todos editáveis depois)
          </h2>
          <ol className="grid gap-3">
            {next.map((milestone) => (
              <li key={milestone.id}>
                <MilestoneCard milestone={milestone} today={today} compact />
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export function OnboardingPage() {
  usePageTitle('Boas-vindas');
  const state = useAppState();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [resumed] = useState(() => loadDraft());
  const [stepIndex, setStepIndex] = useState(resumed?.stepIndex ?? 0);
  const [profile, setProfile] = useState<Profile>(resumed?.profile ?? INITIAL_PROFILE);
  const [settings, setSettings] = useState<Settings>(resumed?.settings ?? INITIAL_SETTINGS);
  const [adapted, setAdapted] = useState(resumed?.adapted ?? false);
  const [showResumed, setShowResumed] = useState(resumed !== null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const step = STEPS[stepIndex]!;
  const isLast = stepIndex === STEPS.length - 1;
  const addingPerson = (state.data?.people.length ?? 0) > 0;

  // Moving between steps puts focus on the new heading, so keyboard and screen
  // reader users start at the top of the step.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [stepIndex]);

  useEffect(() => {
    if (Object.keys(errors).length > 0) summaryRef.current?.focus();
  }, [errors]);

  // Every answer is kept on this device until the person is created.
  useEffect(() => {
    if (!submitting) saveDraft({ profile, settings, stepIndex, adapted });
  }, [profile, settings, stepIndex, adapted, submitting]);

  const updateProfile = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));
  const updateSettings = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));

  /** "Do seu jeito" changes the settings right away, so the person sees the effect. */
  function updateWay(patch: Partial<Profile>) {
    const next = { ...profile, ...patch };
    const nextSettings = adaptSettings(next, settings);
    setProfile(next);
    setSettings(nextSettings);
    setAdapted(true);
    applyAppearance(nextSettings);
  }

  function stepErrors(id: StepId): FieldErrors {
    const found = validateProfile(profile, STEPS.find((s) => s.id === id)!.sections);
    if (id === 'tempo') Object.assign(found, validateSettings(settings));
    return found;
  }

  async function finish() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { id } = await api.createPerson({ profile, settings });
      clearDraft();
      await switchPerson(client, id);
      await navigate('/roteiro', { replace: true });
    } catch (error) {
      setSubmitError(`${errorMessage(error)} Suas respostas continuam guardadas neste aparelho.`);
      setSubmitting(false);
    }
  }

  function next() {
    const found = stepErrors(step.id);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (isLast) {
      void finish();
      return;
    }
    if (step.id === 'jeito' && !adapted) {
      // Nobody touched the answers: the defaults still follow the profile.
      const nextSettings = adaptSettings(profile, settings);
      setSettings(nextSettings);
      setAdapted(true);
    }
    if (STEPS[stepIndex + 1]?.id === 'roteiro') {
      // The week is built from the priorities and the days chosen.
      setSettings((s) => ({ ...s, rhythm: suggestRhythm(profile, s) }));
    }
    setShowResumed(false);
    setStepIndex((i) => i + 1);
  }

  function back() {
    setErrors({});
    setStepIndex((i) => Math.max(0, i - 1));
  }

  function startOver() {
    clearDraft();
    setProfile(INITIAL_PROFILE);
    setSettings(INITIAL_SETTINGS);
    setAdapted(false);
    setStepIndex(0);
    setErrors({});
    setShowResumed(false);
    applyAppearance(INITIAL_SETTINGS);
  }

  const fieldProps = { profile, onChange: updateProfile, errors };

  return (
    <div className="spotlight min-h-dvh">
      <a
        href="#passo"
        className="sr-only z-50 rounded-md bg-accent px-4 py-2 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Pular para o conteúdo
      </a>
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 pt-6">
        <Wordmark />
        <div className="flex items-center gap-3">
          <span className="font-mono text-sm text-muted">
            Passo {stepIndex + 1} de {STEPS.length}
          </span>
          {addingPerson && (
            <Link to="/pessoas" className="text-sm font-bold">
              Cancelar
            </Link>
          )}
        </div>
      </header>

      <main id="passo" className="mx-auto max-w-3xl px-4 pt-6 pb-16">
        {stepIndex === 0 && (
          <div className="mb-8 flex items-center gap-5">
            <Clapper size={88} mood="cheer" />
            <div>
              <p className="text-2xl font-bold">
                {addingPerson ? 'Uma nova pessoa no elenco.' : 'Sua carreira é uma série.'}
              </p>
              <p className="text-muted">
                Aprenda para subir, um episódio por vez. Este começo leva uns 5 minutos, e o plano
                se ajusta às suas respostas.
              </p>
            </div>
          </div>
        )}

        {showResumed && (
          <Callout tone="info" title="Continuando de onde você parou" className="mb-6">
            <p>As respostas que você já tinha dado estavam guardadas neste aparelho.</p>
            <Button size="sm" variant="ghost" icon="refresh" className="mt-2" onClick={startOver}>
              Começar do zero
            </Button>
          </Callout>
        )}

        <ProgressBar
          value={stepIndex + 1}
          max={STEPS.length}
          label={`Onboarding: passo ${stepIndex + 1} de ${STEPS.length}`}
        />

        <form
          noValidate
          className="mt-6 space-y-6 rounded-lg border border-line bg-surface p-4 shadow-card sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            next();
          }}
        >
          <div className="space-y-1">
            <p className="font-mono text-sm text-accent-text">{step.slug}</p>
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold outline-none">
              {step.title}
            </h1>
            <p className="text-muted">{step.intro}</p>
          </div>

          <ErrorSummary ref={summaryRef} errors={errors} />

          {step.id === 'sobre' && <IdentityFields {...fieldProps} />}
          {step.id === 'rumo' && <DirectionFields {...fieldProps} />}
          {step.id === 'partida' && <StartingPointFields {...fieldProps} />}
          {step.id === 'jeito' && <WayFields {...fieldProps} onChange={updateWay} />}
          {step.id === 'tempo' && (
            <div className="space-y-8">
              <StudyTimeFields {...fieldProps} />
              <StudySettingsFields settings={settings} onChange={updateSettings} errors={errors} />
            </div>
          )}
          {step.id === 'roteiro' && <PreviewStep profile={profile} settings={settings} />}

          {submitError && (
            <Callout tone="danger" role="alert" title="Não foi possível salvar">
              {submitError}
            </Callout>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="ghost" icon="arrowLeft" onClick={back} disabled={stepIndex === 0}>
              Voltar
            </Button>
            <Button
              type="submit"
              variant="primary"
              iconAfter={isLast ? 'play' : 'arrowRight'}
              disabled={submitting}
            >
              {isLast ? (submitting ? 'Salvando…' : 'Confirmar e começar') : 'Continuar'}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
