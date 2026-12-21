/**
 * The episode player (Phase 2.4): five scenes in a row (plan §5), each with its
 * suggested minutes for your episode length.
 *
 * 1. Anteriormente em…: the recap and what you will be able to do.
 * 2. Ensaio: a warm-up exercise.
 * 3. Conteúdo: the text and the code of the day.
 * 4. Prática: the exercises, one at a time.
 * 5. Corte final: what to take with you.
 *
 * The study session opens on "Começar" and closes when you finish, leave, or
 * close the page (as in the Ensaios). Between scenes a 10-second countdown can
 * be cancelled, and it does not run when "Próxima cena automática" (Configurações) is off.
 * Leaving at any time shows a summary: nothing is lost and nothing is blamed.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { api, errorMessage, queryKeys, useActivePerson } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import type { SceneMinutes } from '../../../../shared/domain/director.ts';
import type { SessionResult } from '../../../../shared/schemas/engine.ts';
import type { EpisodeView, ExerciseView } from '../../../../shared/schemas/episode.ts';
import { Exercise, type AnswerResult } from './Exercise.tsx';

const SCENES = [
  { key: 'previously', label: msg('Anteriormente em…') },
  { key: 'rehearsal', label: msg('Ensaio') },
  { key: 'content', label: msg('Conteúdo') },
  { key: 'practice', label: msg('Prática') },
  { key: 'finalCut', label: msg('Corte final') },
] as const satisfies ReadonlyArray<{ key: keyof SceneMinutes; label: string }>;

const COUNTDOWN_SECONDS = 10;

type Sitting = { id: Promise<number>; known: number | null; startedAt: number } | null;

/** Closes the open session with what was done; with keepalive when the page is closing. */
function closeSitting(
  sitting: { current: Sitting },
  client: QueryClient,
  scenesCompleted: number,
  completed: boolean,
  closing = false,
): Promise<SessionResult | null> {
  const open = sitting.current;
  if (!open) return Promise.resolve(null);
  sitting.current = null;
  const finish = {
    minutes: Math.round((Date.now() - open.startedAt) / 60_000),
    scenesCompleted,
    completed,
  };
  if (closing && open.known !== null) {
    void api.finishSession(open.known, finish, true).catch(() => {});
    return Promise.resolve(null);
  }
  return open.id
    .then((id) => api.finishSession(id, finish))
    .then((result) => {
      void client.invalidateQueries({ queryKey: queryKeys.progress });
      void client.invalidateQueries({ queryKey: queryKeys.episodes });
      void client.invalidateQueries({ queryKey: queryKeys.activities });
      return result;
    })
    .catch(() => null);
}

export function PlayerPage() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const query = useQuery({ queryKey: queryKeys.episode(id), queryFn: () => api.episode(id) });
  usePageTitle(query.data?.episode.title ?? msg('Episódio'));

  if (query.isPending) return <Spinner />;
  if (query.isError) {
    return (
      <div className="space-y-4">
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
        <Link to="/" className="font-bold">
          {t('Voltar ao Início')}
        </Link>
      </div>
    );
  }
  return (
    <Player
      key={id}
      episode={query.data.episode}
      scenes={query.data.scenes}
      minutes={query.data.minutes}
      examMode={query.data.examMode}
    />
  );
}

function Player({
  episode,
  scenes,
  minutes,
  examMode,
}: {
  episode: EpisodeView;
  scenes: SceneMinutes;
  minutes: number;
  examMode: boolean;
}) {
  const { t } = useI18n();
  const person = useActivePerson();
  const client = useQueryClient();
  const sound = person?.settings.sound ?? false;
  const autoplay = person?.settings.autoplayNext ?? true;

  const [scene, setScene] = useState(0);
  const [completedScenes, setCompletedScenes] = useState(0);
  /** The scene just finished, waiting for the countdown or a click to go on. */
  const [between, setBetween] = useState(false);
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [results, setResults] = useState<Array<{ id: string; correct: boolean }>>([]);
  const [summary, setSummary] = useState<{
    result: SessionResult | null;
    completed: boolean;
  } | null>(null);
  const sitting = useRef<Sitting>(null);
  const progress = useRef({ scenes: 0 });
  const heading = useRef<HTMLHeadingElement>(null);

  // Close the session if the page closes or the screen is left half-way.
  useEffect(() => {
    const done = progress;
    const onPageHide = () => closeSitting(sitting, client, done.current.scenes, false, true);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      void closeSitting(sitting, client, done.current.scenes, false);
    };
  }, [client]);

  // Each new scene gets the focus, so a screen reader says where you are.
  useEffect(() => {
    heading.current?.focus();
  }, [scene, summary]);

  function start() {
    if (sitting.current) return;
    const open = {
      id: api.startSession({ activityId: episode.id, kind: 'regular' }).then((r) => r.id),
      known: null as number | null,
      startedAt: Date.now(),
    };
    void open.id.then((known) => (open.known = known)).catch(() => {});
    sitting.current = open;
  }

  function record(exercise: ExerciseView, result: AnswerResult) {
    setResults((list) => [...list, { id: exercise.id, correct: result.grade.correct }]);
    playCue(result.grade.correct ? 'correct' : 'wrong', sound);
    const open = sitting.current;
    void (open ? open.id : Promise.resolve(null))
      .then((sessionId) =>
        api.recordAttempt({
          sessionId,
          exerciseId: exercise.id,
          activityId: episode.id,
          topic: exercise.topic,
          exerciseType: exercise.type,
          difficulty: exercise.difficulty,
          correct: result.grade.correct,
          score: result.grade.score,
          confidence: result.confidence,
          aiUse: result.aiUse,
          hintsUsed: 0,
          timeMs: result.timeMs,
          firstTry: true,
          answer: result.answer,
        }),
      )
      .catch(() => {});
  }

  function finishScene() {
    const done = Math.max(completedScenes, scene + 1);
    setCompletedScenes(done);
    progress.current.scenes = done;
    playCue('sceneEnd', sound);
    if (scene === SCENES.length - 1) {
      void finish(true);
      return;
    }
    setBetween(true);
  }

  function goNext() {
    // From the scene shown now, so a second call (a click as the countdown ends) skips nothing.
    setBetween(false);
    setExerciseIndex(0);
    setScene(Math.min(scene + 1, SCENES.length - 1));
  }

  async function finish(completed: boolean) {
    const result = await closeSitting(sitting, client, progress.current.scenes, completed);
    setBetween(false);
    setSummary({ result, completed });
  }

  if (summary) {
    return (
      <Summary
        episode={episode}
        scenesDone={completedScenes}
        results={results}
        summary={summary}
        heading={heading}
      />
    );
  }

  const current = SCENES[scene]!;
  const exercises =
    current.key === 'rehearsal'
      ? episode.rehearsal
      : current.key === 'practice'
        ? episode.practice
        : [];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-subtle">
            {t('Episódio de {n} min', { n: minutes })}
            {examMode && ` · ${t('modo prova: metade do tempo')}`}
          </p>
          <Button size="sm" variant="ghost" icon="close" onClick={() => void finish(false)}>
            {t('Sair do episódio')}
          </Button>
        </div>
        <h1 className="font-display text-[clamp(1.8rem,1.2rem+2vw,2.6rem)] leading-tight font-bold">
          {episode.title}
        </h1>
        <ol className="grid grid-cols-5 gap-1.5" aria-label={t('Cenas do episódio')}>
          {SCENES.map((s, i) => (
            <li key={s.key} aria-current={i === scene ? 'step' : undefined}>
              <span
                aria-hidden
                className={cn(
                  'block h-2 rounded-full',
                  i < completedScenes ? 'bg-text' : i === scene ? 'bg-accent' : 'bg-sunken',
                )}
              />
              <span
                className={cn(
                  'mt-1.5 block text-xs',
                  i === scene ? 'font-bold text-text' : 'text-subtle',
                )}
              >
                <span className="sr-only">
                  {i < completedScenes
                    ? t('feita:')
                    : i === scene
                      ? t('agora:')
                      : t('depois:')}{' '}
                </span>
                <span className="hidden sm:inline">{t(s.label)}</span>
                <span className="sm:hidden">{i + 1}</span>
              </span>
            </li>
          ))}
        </ol>
      </header>

      <section aria-labelledby="scene-title" className="space-y-6">
        <div className="space-y-1">
          <p className="text-sm text-subtle">
            {t('Cena {n} de 5 · cerca de {m} min', { n: scene + 1, m: scenes[current.key] })}
          </p>
          <h2
            id="scene-title"
            ref={heading}
            tabIndex={-1}
            className="text-2xl font-bold outline-none"
          >
            {t(current.label)}
          </h2>
        </div>

        {between ? (
          <NextScene label={t(SCENES[scene + 1]!.label)} autoplay={autoplay} onGo={goNext} />
        ) : current.key === 'previously' ? (
          <div className="space-y-5">
            <p className="text-lg">{episode.previously}</p>
            <div>
              <h3 className="font-bold">{t('Neste episódio, você vai:')}</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                {episode.objectives.map((objective) => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
            </div>
            <Button
              variant="primary"
              size="lg"
              icon="play"
              onClick={() => {
                start();
                finishScene();
              }}
            >
              {t('Começar')}
            </Button>
          </div>
        ) : current.key === 'content' ? (
          <div className="space-y-5">
            {episode.content.map((block, i) =>
              'code' in block ? (
                <figure key={i}>
                  {block.lang && (
                    <figcaption className="mb-1 text-sm text-subtle">{block.lang}</figcaption>
                  )}
                  <pre className="overflow-x-auto rounded-[var(--radius-row)] bg-sunken p-4 font-mono text-[0.95rem] leading-relaxed">
                    {block.code}
                  </pre>
                </figure>
              ) : (
                <p key={i} className="text-lg leading-relaxed">
                  {block.text}
                </p>
              ),
            )}
            <Button variant="primary" iconAfter="arrowRight" onClick={finishScene}>
              {t('Terminei de ler')}
            </Button>
          </div>
        ) : current.key === 'finalCut' ? (
          <div className="space-y-5">
            <h3 className="font-bold">{t('Para levar:')}</h3>
            <ul className="space-y-2">
              {episode.finalCut.map((line) => (
                <li key={line} className="flex gap-3 text-lg">
                  <Icon name="check" className="mt-1 shrink-0 text-success" />
                  {line}
                </li>
              ))}
            </ul>
            <Button variant="primary" size="lg" icon="flag" onClick={finishScene}>
              {t('Terminar o episódio')}
            </Button>
          </div>
        ) : (
          exercises[exerciseIndex] && (
            <Exercise
              key={exercises[exerciseIndex].id}
              exercise={exercises[exerciseIndex]}
              takeFocus={exerciseIndex > 0}
              position={t('Exercício {n} de {total}', {
                n: exerciseIndex + 1,
                total: exercises.length,
              })}
              onAnswered={(result) => record(exercises[exerciseIndex]!, result)}
              nextLabel={
                exerciseIndex + 1 < exercises.length ? t('Próximo exercício') : t('Fechar a cena')
              }
              onNext={() => {
                if (exerciseIndex + 1 < exercises.length) setExerciseIndex((i) => i + 1);
                else finishScene();
              }}
            />
          )
        )}
      </section>
    </div>
  );
}

/** "Next scene in 10 s", with a way to go now or stay; Space goes now. */
function NextScene({
  label,
  autoplay,
  onGo,
}: {
  label: string;
  autoplay: boolean;
  onGo: () => void;
}) {
  const { t } = useI18n();
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  const [running, setRunning] = useState(autoplay);
  const go = useRef(onGo);
  const goButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    go.current = onGo;
  });

  useEffect(() => {
    goButton.current?.focus();
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  // Moving on happens here, once, and never inside a state update (React may run those twice).
  useEffect(() => {
    if (running && left === 0) go.current();
  }, [running, left]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== ' ' || isTypingTarget(event.target)) return;
      if (event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      go.current();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="space-y-4 rounded-[var(--radius-row)] border border-line bg-raised p-5">
      <p className="flex items-center gap-2 font-bold">
        <Icon name="check" className="text-success" />
        {t('Cena concluída.')}
      </p>
      <p aria-live="polite">
        {running
          ? t('Próxima cena, {scene}, em {s} s.', { scene: label, s: left })
          : t('Próxima cena: {scene}.', { scene: label })}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          ref={goButton}
          variant="primary"
          iconAfter="arrowRight"
          onClick={() => go.current()}
        >
          {t('Ir agora')}
        </Button>
        {running && (
          <Button variant="secondary" onClick={() => setRunning(false)}>
            {t('Esperar aqui')}
          </Button>
        )}
      </div>
    </div>
  );
}

function Summary({
  episode,
  scenesDone,
  results,
  summary,
  heading,
}: {
  episode: EpisodeView;
  scenesDone: number;
  results: Array<{ id: string; correct: boolean }>;
  summary: { result: SessionResult | null; completed: boolean };
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const { t } = useI18n();
  const right = results.filter((r) => r.correct).length;
  const xp = summary.result?.xp.reduce((sum, gain) => sum + gain.amount, 0) ?? 0;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <p className="text-sm text-subtle">{episode.title}</p>
      <h1 ref={heading} tabIndex={-1} className="font-display text-3xl font-bold outline-none">
        {summary.completed ? t('Episódio concluído') : t('Até a próxima')}
      </h1>
      <dl className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t('Cenas'), value: t('{n} de 5', { n: scenesDone }) },
          {
            label: t('Exercícios certos'),
            value: t('{n} de {total}', { n: right, total: results.length }),
          },
          { label: t('XP ganho'), value: summary.result ? `+${xp}` : '—' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-[var(--radius-row)] border border-line bg-surface p-4"
          >
            <dt className="text-sm text-subtle">{item.label}</dt>
            <dd className="figures mt-1 font-display text-2xl font-bold">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-muted">
        {summary.completed
          ? summary.result?.mastered
            ? t('Dominado: a nota ficou alta. O episódio fica marcado assim no seu progresso.')
            : t('O episódio fica marcado como concluído, e o que vem depois dele na série se abre.')
          : t(
              'O que você fez já conta para o dia. Dá para voltar e fazer o episódio inteiro quando quiser.',
            )}
      </p>
      <div className="flex flex-wrap gap-2">
        <Link
          to="/"
          className="inline-flex min-h-12 items-center rounded-full bg-accent px-5 font-bold text-on-accent no-underline hover:bg-accent-hover"
        >
          {t('Voltar ao Início')}
        </Link>
        <Link
          to="/ensaios"
          className="inline-flex min-h-12 items-center rounded-full border border-line-strong px-5 font-bold text-text no-underline hover:border-text"
        >
          {t('Ir para os Ensaios')}
        </Link>
      </div>
    </div>
  );
}
