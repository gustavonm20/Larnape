/**
 * Onboarding of a new person: six short steps, then "Seu roteiro" is generated
 * with real dates. It is the same for everyone and adapts to the answers: each
 * step only asks what applies, the settings follow the "Do seu jeito" answers,
 * and the plan follows the situation, goal, interests and level.
 *
 * The language can be picked on any step (docs/adr/0014): the onboarding has
 * its own language provider, so a new person chooses before they exist.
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
import { BAR_FILL, COLOR_BARS } from '../../components/ui/Strip.tsx';
import { Clapper, Wordmark } from '../../components/brand/Brand.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { I18nProvider, rememberLanguage, useI18n } from '../../i18n/index.tsx';
import { api, errorMessage, queryKeys, switchPerson, useAppState } from '../../lib/api.ts';
import type { AppState } from '../../../../shared/schemas/api.ts';
import { cn } from '../../lib/cn.ts';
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
import {
  LANGUAGES,
  LANGUAGE_NAMES,
  type Language,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';

/** Two buttons, each language written in itself, so anyone finds their own. */
export function LanguageSwitch({
  value,
  onChange,
}: {
  value: Language;
  onChange: (language: Language) => void;
}) {
  const { t } = useI18n();
  return (
    <div role="group" aria-label={t('Idioma do app')} className="flex gap-1">
      {LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={value === language}
          onClick={() => onChange(language)}
          className={cn(
            'min-h-11 rounded-full border px-4 text-sm font-bold',
            value === language
              ? 'border-accent bg-accent text-on-accent'
              : 'border-line-strong text-muted hover:border-text hover:text-text',
          )}
        >
          {language === 'pt-BR' ? 'Português' : LANGUAGE_NAMES[language]}
        </button>
      ))}
    </div>
  );
}

function PreviewStep({ profile, settings }: { profile: Profile; settings: Settings }) {
  const { t } = useI18n();
  const preview = useQuery({
    queryKey: ['plan-preview', profile],
    queryFn: () => api.previewPlan(profile),
  });

  if (preview.isPending) return <Spinner label={t('Gerando seu roteiro…')} />;
  if (preview.isError) {
    return (
      <div className="space-y-3">
        <Callout tone="danger" role="alert" title={t('Não foi possível gerar a prévia')}>
          {errorMessage(preview.error, t)} {t('Suas respostas estão guardadas neste aparelho.')}
        </Callout>
        <Button icon="refresh" disabled={preview.isFetching} onClick={() => void preview.refetch()}>
          {preview.isFetching ? t('Tentando…') : t('Tentar de novo')}
        </Button>
      </div>
    );
  }

  const { today, plan, milestones } = preview.data;
  const next = milestones.filter((m) => m.date >= today).slice(0, 4);
  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <DeadlineSummary deadline={plan.deadline} />
        <PlanNotes notes={plan.notes} />
      </div>
      {plan.priorities.length > 0 && (
        <section aria-labelledby="previa-foco" className="space-y-3">
          <h2 id="previa-foco" className="text-lg">
            {t('Seu foco, em ordem')}
          </h2>
          <PrioritiesList priorities={plan.priorities} limit={5} />
        </section>
      )}
      <section aria-labelledby="previa-ritmo" className="space-y-3">
        <h2 id="previa-ritmo" className="text-lg">
          {t('Sua semana')}
        </h2>
        <RhythmWeek rhythm={settings.rhythm} />
        <p className="text-sm text-muted">
          {t('Dá para mudar qualquer dia depois, em Configurações.')}
        </p>
      </section>
      <section aria-labelledby="previa-temporadas" className="space-y-4">
        <h2 id="previa-temporadas" className="text-lg">
          {t('Temporadas')}
        </h2>
        <ol className="grid gap-6">
          {plan.seasons.map((season) => (
            <li key={season.id}>
              <SeasonCard season={season} today={today} compact />
            </li>
          ))}
        </ol>
      </section>
      {milestones.length > 0 && (
        <section aria-labelledby="previa-marcos" className="space-y-3">
          <h2 id="previa-marcos" className="text-lg">
            {t('Próximos marcos ({n} no total, todos editáveis depois)', { n: milestones.length })}
          </h2>
          <ol className="grid gap-2">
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

/** Progress as a row of six small strips: done, current and still to come. */
const STEP_COLORS = COLOR_BARS.slice(1);

function StepStrips({ current }: { current: number }) {
  const { t } = useI18n();
  return (
    <ol className="grid grid-cols-6 gap-1.5 sm:gap-2" aria-label={t('Passos do onboarding')}>
      {STEPS.map((step, index) => (
        <li
          key={step.id}
          aria-current={index === current ? 'step' : undefined}
          className="space-y-1"
        >
          {/* The steps fill in with the color bars, one color per step. */}
          <span
            aria-hidden
            className={cn(
              'block h-2.5 rounded-full',
              index <= current ? BAR_FILL[STEP_COLORS[index] ?? 'plain'] : 'bg-line',
              index === current && 'ring-2 ring-text ring-offset-2 ring-offset-bg',
            )}
          />
          <span
            className={cn(
              'hidden text-xs sm:block',
              index === current ? 'font-bold text-text' : 'text-subtle',
            )}
          >
            {t(step.title)}
          </span>
          <span className="sr-only">
            {index < current ? t('feito') : index === current ? t('agora') : t('a seguir')}
          </span>
        </li>
      ))}
    </ol>
  );
}

function OnboardingContent({
  language,
  onLanguage,
}: {
  language: Language;
  onLanguage: (language: Language) => void;
}) {
  usePageTitle('Boas-vindas');
  const { t } = useI18n();
  const state = useAppState();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [resumed] = useState(() => loadDraft());
  const [stepIndex, setStepIndex] = useState(resumed?.stepIndex ?? 0);
  const [profile, setProfile] = useState<Profile>(resumed?.profile ?? INITIAL_PROFILE);
  const [settings, setSettings] = useState<Settings>(
    resumed?.settings ?? { ...INITIAL_SETTINGS, language },
  );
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

  // "Do seu jeito" previews its choices on the whole screen. Leaving the onboarding
  // (cancel or finish) gives the screen back to the active person's appearance.
  useEffect(
    () => () => {
      const active = client.getQueryData<AppState>(queryKeys.state)?.person;
      if (active) applyAppearance(active.settings);
    },
    [client],
  );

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

  function chooseLanguage(next: Language) {
    rememberLanguage(next);
    updateSettings({ language: next });
    onLanguage(next);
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
      setSubmitError(
        `${errorMessage(error, t)} ${t('Suas respostas continuam guardadas neste aparelho.')}`,
      );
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
      setSettings(adaptSettings(profile, settings));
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
    const fresh = { ...INITIAL_SETTINGS, language: settings.language };
    setProfile(INITIAL_PROFILE);
    setSettings(fresh);
    setAdapted(false);
    setStepIndex(0);
    setErrors({});
    setShowResumed(false);
    applyAppearance(fresh);
  }

  const fieldProps = { profile, onChange: updateProfile, errors };

  return (
    <div className="min-h-dvh">
      <a
        href="#passo"
        className="sr-only z-50 rounded-full bg-accent px-5 py-2.5 font-bold text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('Pular para o conteúdo')}
      </a>
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 pt-6">
        <Wordmark />
        <div className="flex flex-wrap items-center gap-3">
          <LanguageSwitch value={settings.language} onChange={chooseLanguage} />
          {addingPerson && (
            <Link to="/pessoas" className="inline-flex min-h-11 items-center text-sm font-bold">
              {t('Cancelar')}
            </Link>
          )}
        </div>
      </header>

      <main id="passo" className="mx-auto max-w-3xl space-y-6 px-4 pt-8 pb-16">
        {stepIndex === 0 && (
          // The opening of the series: one line in the ident face.
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Clapper size={84} mood="cheer" className="shrink-0" />
            <div className="space-y-2">
              <p className="font-display text-[clamp(1.75rem,1.2rem+2.4vw,2.75rem)] leading-[1.08] font-bold tracking-[-0.02em]">
                {addingPerson ? t('Uma nova pessoa no elenco.') : t('Sua carreira é uma série.')}
              </p>
              <p className="text-muted">
                {t(
                  'Aprenda para subir, um episódio por vez. Este começo leva uns 5 minutos, e o plano se ajusta às suas respostas.',
                )}
              </p>
            </div>
          </div>
        )}

        {showResumed && (
          <Callout tone="info" title={t('Continuando de onde você parou')}>
            <p>{t('As respostas que você já tinha dado estavam guardadas neste aparelho.')}</p>
            <Button size="sm" variant="ghost" icon="refresh" className="mt-2" onClick={startOver}>
              {t('Começar do zero')}
            </Button>
          </Callout>
        )}

        <div className="space-y-2">
          <p className="figures text-sm font-bold text-muted">
            {t('Passo {n} de {total}', { n: stepIndex + 1, total: STEPS.length })}
          </p>
          <StepStrips current={stepIndex} />
        </div>

        <form
          noValidate
          className="space-y-7 rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-8"
          onSubmit={(event) => {
            event.preventDefault();
            next();
          }}
        >
          <div className="space-y-1">
            <h1 ref={headingRef} tabIndex={-1} className="text-2xl outline-none sm:text-3xl">
              {t(step.title)}
            </h1>
            <p className="text-muted">{t(step.intro)}</p>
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
            <Callout tone="danger" role="alert" title={t('Não foi possível salvar')}>
              {submitError}
            </Callout>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <Button variant="ghost" icon="arrowLeft" onClick={back} disabled={stepIndex === 0}>
              {t('Voltar')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              iconAfter={isLast ? 'play' : 'arrowRight'}
              disabled={submitting}
            >
              {isLast ? (submitting ? t('Salvando…') : t('Confirmar e começar')) : t('Continuar')}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

export function OnboardingPage() {
  // Starts in the language of a saved draft, or the one already on screen; the person
  // can switch on any step.
  const outer = useI18n();
  const [language, setLanguage] = useState<Language>(
    () => loadDraft()?.settings.language ?? outer.language,
  );
  return (
    <I18nProvider language={language}>
      <OnboardingContent language={language} onLanguage={setLanguage} />
    </I18nProvider>
  );
}
