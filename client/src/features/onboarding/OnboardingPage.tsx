/**
 * Onboarding wizard: seven short steps, then "Seu roteiro" is generated with
 * real dates. Each step is a form, so Enter moves on and the browser handles
 * the keyboard. Everything can be edited later in Configurações.
 */
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useNavigate } from 'react-router';
import { INITIAL_PROFILE, INITIAL_SETTINGS, STEPS } from './steps.ts';
import { Clapper, Wordmark } from '../../components/brand/Brand.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Badge, Callout, ProgressBar, Spinner } from '../../components/ui/Card.tsx';
import { api, errorMessage, queryKeys, useAppState } from '../../lib/api.ts';
import { SERIES_TEXT_CLASS } from '../../lib/labels.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { ErrorSummary } from '../profile/ErrorSummary.tsx';
import {
  AboutFields,
  EnglishFields,
  GoalsFields,
  InternshipFields,
  StudySettingsFields,
  StudyTimeFields,
} from '../profile/ProfileFields.tsx';
import { validateProfile, validateSettings, type FieldErrors } from '../profile/validation.ts';
import { DeadlineSummary, MilestoneCard, PlanNotes, SeasonCard } from '../roteiro/parts.tsx';
import { FUNDAMENTALS } from '../../../../shared/domain/catalog.ts';
import type { Profile, Settings } from '../../../../shared/schemas/profile.ts';

function PlacementStep() {
  return (
    <div className="space-y-5">
      <Callout tone="accent" title="O nivelamento chega na Fase 2">
        Ele vem junto com o motor de exercícios: de 5 a 8 questões por fundamento, com ajuste
        simples de dificuldade. O resultado vai mostrar os episódios que você pode pular. Por
        enquanto, o plano começa do início e você faz o nivelamento depois, na Temporada 0.
      </Callout>
      <div>
        <p className="mb-2 font-bold">Os 10 fundamentos que ele vai medir</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {FUNDAMENTALS.map((fundamental) => (
            <li
              key={fundamental.id}
              className="flex items-center justify-between gap-2 rounded-md border border-line bg-sunken px-3 py-2 text-sm"
            >
              <span className={SERIES_TEXT_CLASS[fundamental.series]}>{fundamental.label}</span>
              {fundamental.awaitingPreviousReport && (
                <Badge tone="neutral">aguardando relatório anterior</Badge>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PreviewStep({ profile }: { profile: Profile }) {
  const preview = useQuery({
    queryKey: ['plan-preview', profile],
    queryFn: () => api.previewPlan(profile),
  });

  if (preview.isPending) return <Spinner label="Gerando seu roteiro…" />;
  if (preview.isError) {
    return (
      <Callout tone="danger" role="alert" title="Não foi possível gerar a prévia">
        {errorMessage(preview.error)}
      </Callout>
    );
  }

  const { today, plan, milestones } = preview.data;
  const next = milestones.filter((m) => m.date >= today).slice(0, 4);
  return (
    <div className="space-y-6">
      <DeadlineSummary deadline={plan.deadline} />
      <PlanNotes notes={plan.notes} />
      <ol className="grid gap-3">
        {plan.seasons.map((season) => (
          <li key={season.id}>
            <SeasonCard season={season} today={today} compact />
          </li>
        ))}
      </ol>
      <div className="space-y-3">
        <p className="font-bold">
          Próximos marcos ({milestones.length} no total, todos editáveis depois)
        </p>
        <ol className="grid gap-3">
          {next.map((milestone) => (
            <li key={milestone.id}>
              <MilestoneCard milestone={milestone} today={today} compact />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function OnboardingPage() {
  usePageTitle('Boas-vindas');
  const state = useAppState();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);
  const [profile, setProfile] = useState<Profile>(INITIAL_PROFILE);
  const [settings, setSettings] = useState<Settings>(INITIAL_SETTINGS);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const step = STEPS[stepIndex]!;
  const isLast = stepIndex === STEPS.length - 1;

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

  // Already onboarded (for example, a bookmark): go home. Not while finishing,
  // because then the page itself navigates to the new roteiro.
  if (state.data?.onboarded && !finishing) return <Navigate to="/" replace />;

  const updateProfile = (patch: Partial<Profile>) => setProfile((p) => ({ ...p, ...patch }));
  const updateSettings = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));

  function stepErrors(): FieldErrors {
    const found = validateProfile(profile, step.sections);
    if (step.id === 'tempo') Object.assign(found, validateSettings(settings));
    return found;
  }

  async function finish() {
    setSubmitting(true);
    setSubmitError(null);
    try {
      await api.onboarding({ profile, settings });
      setFinishing(true);
      await client.refetchQueries({ queryKey: queryKeys.state });
      await navigate('/roteiro', { replace: true });
    } catch (error) {
      setFinishing(false);
      setSubmitError(errorMessage(error));
      setSubmitting(false);
    }
  }

  function next() {
    const found = stepErrors();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (isLast) {
      void finish();
      return;
    }
    setStepIndex((i) => i + 1);
  }

  function back() {
    setErrors({});
    setStepIndex((i) => Math.max(0, i - 1));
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
      <header className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-6">
        <Wordmark />
        <span className="font-mono text-sm text-muted">
          Passo {stepIndex + 1} de {STEPS.length}
        </span>
      </header>

      <main id="passo" className="mx-auto max-w-3xl px-4 pt-6 pb-16">
        {stepIndex === 0 && (
          <div className="mb-8 flex items-center gap-5">
            <Clapper size={88} mood="cheer" />
            <div>
              <p className="text-2xl font-bold">Sua carreira é uma série.</p>
              <p className="text-muted">
                Aprenda para subir, um episódio por vez. Este começo leva uns 5 minutos.
              </p>
            </div>
          </div>
        )}

        <ProgressBar
          value={stepIndex + 1}
          max={STEPS.length}
          label={`Onboarding: passo ${stepIndex + 1} de ${STEPS.length}`}
        />

        <form
          noValidate
          className="mt-6 space-y-6 rounded-lg border border-line bg-surface p-6 shadow-card"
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

          {step.id === 'sobre' && <AboutFields {...fieldProps} />}
          {step.id === 'estagio' && <InternshipFields {...fieldProps} />}
          {step.id === 'tempo' && (
            <div className="space-y-8">
              <StudyTimeFields {...fieldProps} />
              <StudySettingsFields settings={settings} onChange={updateSettings} errors={errors} />
            </div>
          )}
          {step.id === 'ingles' && <EnglishFields {...fieldProps} />}
          {step.id === 'objetivos' && <GoalsFields {...fieldProps} />}
          {step.id === 'nivelamento' && <PlacementStep />}
          {step.id === 'roteiro' && <PreviewStep profile={profile} />}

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
