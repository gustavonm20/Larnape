/**
 * One lesson in three steps: Aprender (the reading, with quick checks and videos),
 * Praticar (the exercises, one at a time) and Resumo (what to take with you).
 *
 * - Every step is always open: people also come back only to reread or to practice.
 *   The three stay on the page, so going back and forth keeps answers in place.
 * - The study session opens at the first real action or after a few seconds of
 *   reading, and closes when the practice ends, when the person ends the lesson in
 *   the summary, or when they leave. Leaving half-way loses nothing: the next visit
 *   goes on from the same exercise (lessonDraft.ts).
 */
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button.tsx';
import { Callout, Spinner } from '../../components/ui/Card.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { BAR_FILL } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { api, errorMessage, queryKeys, useActivePerson } from '../../lib/api.ts';
import { cn } from '../../lib/cn.ts';
import { topicLabel, topicSeries } from '../../lib/topics.ts';
import { usePageTitle } from '../../lib/usePageTitle.ts';
import {
  LESSON_STEPS,
  SCENES_AFTER_STEP,
  type LessonStep,
} from '../../../../shared/domain/lesson.ts';
import type { ExerciseView, LessonPage as Page } from '../../../../shared/schemas/lesson.ts';
import type { AnswerResult } from '../player/Exercise.tsx';
import { ExerciseSet } from '../player/ExerciseSet.tsx';
import { attemptOf, useStudySession, type SessionEnd } from '../player/session.ts';
import { Blocks } from './Blocks.tsx';
import { RichText } from './RichText.tsx';
import { VideoSection } from './VideoCard.tsx';
import { forgetAnswer, readDraft, without, writeDraft, type Results } from './lessonDraft.ts';
import { stopSpeaking } from './speech.ts';
import { topicPath } from './topics.ts';
import { LINK, SCREEN } from './ui.ts';

/** Reading for this long counts as studying, even without an answer. */
const READING_STARTS_MS = 8_000;

const STEP_LABELS: Record<LessonStep, string> = {
  learn: msg('Aprender'),
  practice: msg('Praticar'),
  summary: msg('Resumo'),
};

export function LessonPage() {
  const { id = '' } = useParams();
  const { t } = useI18n();
  const person = useActivePerson();
  const query = useQuery({ queryKey: queryKeys.lesson(id), queryFn: () => api.lesson(id) });
  usePageTitle(query.data?.lesson.title ?? msg('Lição'));

  if (query.isLoadingError) {
    return (
      <div className="space-y-4">
        <Callout tone="danger" role="alert">
          {errorMessage(query.error, t)}
        </Callout>
        <Link to="/" className={LINK.plain}>
          {t('Ver os temas')}
        </Link>
      </div>
    );
  }
  if (query.isPending || !person) return <Spinner />;
  return <Lesson key={`${person.id}-${id}`} page={query.data} personId={person.id} />;
}

function Lesson({ page, personId }: { page: Page; personId: number }) {
  const { lesson, videos } = page;
  const { t } = useI18n();
  const sound = useActivePerson()?.settings.sound ?? false;
  const session = useStudySession(lesson.id, 'regular');
  const [saved] = useState(() => readDraft(personId, lesson.id));

  const [step, setStep] = useState<LessonStep>(saved?.step ?? 'learn');
  const [results, setResults] = useState<Results>(saved?.results ?? {});
  /** Answers that did not reach the server: the next visit asks them again. */
  const [lost, setLost] = useState<readonly string[]>([]);
  /** The exercises in turn: first the whole practice, then only the ones to redo. */
  const [turn, setTurn] = useState(() => ({
    n: 0,
    exercises: lesson.practice.filter((e) => !(e.id in (saved?.results ?? {}))),
  }));
  const [practiced, setPracticed] = useState(turn.exercises.length === 0);
  const [end, setEnd] = useState<SessionEnd | null>(null);
  const [closing, setClosing] = useState(false);

  const scenes = useRef(0);
  const moved = useRef(false);
  const top = useRef<HTMLElement>(null);
  const panels = useRef<Partial<Record<LessonStep, HTMLElement | null>>>({});

  const finished = end?.status === 'saved';
  const wrong = lesson.practice.filter((e) => results[e.id] === false);
  const right = lesson.practice.filter((e) => results[e.id] === true).length;
  const counted = right + wrong.length;

  const startReading = useEffectEvent(() => {
    if (!end) session.begin();
  });
  useEffect(() => {
    const timer = setTimeout(startReading, READING_STARTS_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const untouched = step === 'learn' && Object.keys(results).length === 0;
    writeDraft(
      personId,
      lesson.id,
      finished || untouched ? null : { step, results: without(results, lost) },
    );
  }, [personId, lesson.id, step, results, lost, finished]);

  // A new step starts at its top, and a screen reader hears its name.
  useEffect(() => {
    if (!moved.current) return;
    top.current?.scrollIntoView?.({ block: 'start' });
    panels.current[step]?.focus({ preventScroll: true });
  }, [step]);

  function goTo(next: LessonStep) {
    stopSpeaking();
    moved.current = true;
    setStep(next);
  }

  /** Counts a step as done, until the lesson ends (its points are given once). */
  function mark(done: LessonStep) {
    if (finished) return;
    session.begin();
    scenes.current = Math.max(scenes.current, SCENES_AFTER_STEP[done]);
    session.setScenes(scenes.current);
  }

  function answer(exercise: ExerciseView, result: AnswerResult, firstTry: boolean) {
    session.begin();
    void session.record(attemptOf(exercise, result, lesson.id, firstTry)).then((arrived) => {
      if (arrived || !firstTry) return;
      setLost((all) => [...all, exercise.id]);
      forgetAnswer(personId, lesson.id, exercise.id);
    });
  }

  async function finishLesson() {
    if (finished || closing) return;
    setClosing(true);
    mark('summary');
    const closed = await session.finish(true);
    // What comes after (redoing the wrong ones) counts minutes, not the lesson again.
    if (closed.status === 'saved') session.setScenes(0);
    setEnd(closed);
    setClosing(false);
    if (closed.result?.xp.some((gain) => gain.type === 'dailyGoal')) playCue('streak', sound);
    else if (closed.status === 'saved') playCue('finale', sound);
  }

  function redoWrong() {
    setTurn({ n: turn.n + 1, exercises: wrong });
    setPracticed(false);
    goTo('practice');
  }

  const panel = (name: LessonStep, children: ReactNode) => (
    <section
      ref={(node) => {
        panels.current[name] = node;
      }}
      aria-label={t(STEP_LABELS[name])}
      tabIndex={-1}
      hidden={step !== name}
      className="outline-none"
    >
      {children}
    </section>
  );

  const goPractice = (
    <Button
      variant="primary"
      size="lg"
      className="w-full sm:w-auto"
      onClick={() => {
        mark('learn');
        goTo('practice');
      }}
    >
      {t('Ir para a prática')}
    </Button>
  );

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header ref={top} className="scroll-mt-24 space-y-4">
        <Link to={topicPath(lesson.topic)} className={LINK.plain}>
          <Icon name="arrowLeft" size={18} />
          {t(topicLabel(lesson.topic))}
        </Link>
        <h1 className="text-[clamp(1.6rem,1.1rem+2vw,2.5rem)] leading-[1.12]">
          <RichText text={lesson.title} />
        </h1>
        <Steps
          step={step}
          done={{ practice: practiced, summary: finished }}
          tone={topicSeries(lesson.topic)}
          onGo={goTo}
        />
      </header>

      {panel(
        'learn',
        <div className="space-y-8">
          <div className="space-y-5">
            <p className="max-w-[65ch] text-lg leading-relaxed whitespace-pre-line">
              <RichText text={lesson.intro} />
            </p>
            <div>
              <h2 className="font-sans text-base font-bold tracking-normal">
                {t('Em cerca de {n} min, você vai:', { n: page.minutes })}
              </h2>
              <ul className="mt-2 space-y-1.5">
                {lesson.objectives.map((objective) => (
                  <li key={objective} className="flex gap-2.5 text-muted">
                    <Icon name="target" size={18} className="mt-1 shrink-0" />
                    <span>
                      <RichText text={objective} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Blocks
            content={lesson.content}
            onChecked={(exercise, result) => {
              playCue(result.grade.correct ? 'correct' : 'wrong', sound);
              answer(exercise, result, true);
            }}
          />
          {/* Only while it can be seen: a video must not go on playing behind another step. */}
          {step === 'learn' && <VideoSection title={t('Prefere ver em vídeo?')} videos={videos} />}
          {goPractice}
        </div>,
      )}

      {panel(
        'practice',
        practiced ? (
          <div className="space-y-5">
            <h2 className="text-2xl">
              {counted === 0
                ? t('Prática concluída')
                : t('Você acertou {n} de {total}', { n: right, total: counted })}
            </h2>
            <p className="max-w-[60ch] text-lg text-muted">
              {wrong.length > 0
                ? t('Refazer agora os que não deram certo é o que mais ajuda a fixar.')
                : t('Tudo certo. Veja o resumo para fechar.')}
            </p>
            <div className="flex flex-wrap gap-2">
              {wrong.length > 0 && (
                <Button variant="primary" size="lg" icon="refresh" onClick={redoWrong}>
                  {t('Refazer só os que errei ({n})', { n: wrong.length })}
                </Button>
              )}
              <Button
                variant={wrong.length > 0 ? 'secondary' : 'primary'}
                size="lg"
                onClick={() => goTo('summary')}
              >
                {t('Ver o resumo')}
              </Button>
            </div>
          </div>
        ) : (
          <ExerciseSet
            key={turn.n}
            exercises={turn.exercises}
            takeFocus={turn.n > 0}
            before={turn.n === 0 ? lesson.practice.length - turn.exercises.length : 0}
            onAnswered={(exercise, result) => {
              answer(exercise, result, turn.n === 0);
              setResults((all) => ({ ...all, [exercise.id]: result.grade.correct }));
            }}
            onSkipped={(exercise) =>
              // In a second turn, a question left out stays as it was.
              setResults((all) => (exercise.id in all ? all : { ...all, [exercise.id]: null }))
            }
            onDone={() => {
              setPracticed(true);
              panels.current.practice?.focus({ preventScroll: true });
              void finishLesson();
            }}
          />
        ),
      )}

      {panel(
        'summary',
        <Summary
          page={page}
          end={end}
          closing={closing}
          score={counted > 0 ? { right, total: counted } : null}
          wrong={wrong.length}
          practiced={practiced}
          onPractice={() => goTo('practice')}
          onRedo={redoWrong}
          onFinish={() => void finishLesson()}
        />,
      )}
    </article>
  );
}

/** The three steps, always open: a bar in the color of the topic marks where you are. */
function Steps({
  step,
  done,
  tone,
  onGo,
}: {
  step: LessonStep;
  done: { practice: boolean; summary: boolean };
  tone: keyof typeof BAR_FILL;
  onGo: (step: LessonStep) => void;
}) {
  const { t } = useI18n();
  return (
    <nav aria-label={t('Partes da lição')}>
      <ol className="grid grid-cols-3 gap-2">
        {LESSON_STEPS.map((name) => {
          const current = name === step;
          const checked = name !== 'learn' && done[name];
          return (
            <li key={name}>
              <button
                type="button"
                aria-current={current ? 'step' : undefined}
                onClick={() => onGo(name)}
                className="group flex min-h-12 w-full flex-col justify-start gap-2 text-left"
              >
                <span
                  aria-hidden
                  className={cn(
                    'h-2 w-full rounded-full transition-colors duration-150',
                    current ? BAR_FILL[tone] : 'bg-line group-hover:bg-line-strong',
                  )}
                />
                <span
                  className={cn(
                    'flex items-center gap-1.5',
                    current ? 'font-bold' : 'text-muted group-hover:text-text',
                  )}
                >
                  {t(STEP_LABELS[name])}
                  {checked && (
                    <>
                      <Icon name="check" size={16} className="text-success" />
                      <span className="sr-only">{t('concluída')}</span>
                    </>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Summary({
  page,
  end,
  closing,
  score,
  wrong,
  practiced,
  onPractice,
  onRedo,
  onFinish,
}: {
  page: Page;
  end: SessionEnd | null;
  closing: boolean;
  score: { right: number; total: number } | null;
  wrong: number;
  practiced: boolean;
  onPractice: () => void;
  onRedo: () => void;
  onFinish: () => void;
}) {
  const { t } = useI18n();
  const { lesson, next } = page;
  const finished = end?.status === 'saved';
  const before = page.status === 'done' || page.status === 'mastered';
  const xp = end?.result?.xp.reduce((sum, gain) => sum + gain.amount, 0) ?? 0;
  const heading = useRef<HTMLHeadingElement>(null);
  // "Concluir a lição" goes away when pressed: the focus goes on to the result.
  useEffect(() => {
    if (finished && document.activeElement === document.body) heading.current?.focus();
  }, [finished]);

  return (
    <div className="space-y-8">
      <div className={cn(SCREEN, BAR_FILL[topicSeries(lesson.topic)])}>
        <h2
          ref={heading}
          tabIndex={-1}
          className="max-w-[18ch] text-[clamp(1.7rem,1.1rem+2.6vw,3rem)] leading-[1.05] outline-none"
        >
          {finished
            ? t('Lição concluída')
            : closing
              ? t('Guardando…')
              : before
                ? t('Você já concluiu esta lição')
                : t('O que levar desta lição')}
        </h2>
        {(score || xp > 0) && (
          <p className="mt-4 flex flex-wrap items-baseline gap-x-4 text-lg">
            {score && <strong>{t('Exercícios certos: {right} de {total}', score)}</strong>}
            {xp > 0 && (
              <span className="figures text-base text-ink-muted">{t('+{n} XP', { n: xp })}</span>
            )}
          </p>
        )}
        <ul className="mt-6 max-w-[58ch] space-y-3">
          {lesson.takeaways.map((line) => (
            <li key={line} className="flex gap-3 text-lg leading-snug">
              <Icon name="check" className="mt-0.5 shrink-0" />
              {/* The code marks keep their contrast on the color of the screen. */}
              <span className="[&_code]:bg-ink/10">
                <RichText text={line} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      {end && !finished && (
        <Callout tone="danger" role="alert" title={t('O fim da lição não foi guardado')}>
          <p>{t('Confira se o Larnape está aberto no computador e tente de novo.')}</p>
          <Button size="sm" className="mt-2" onClick={onFinish}>
            {t('Tentar de novo')}
          </Button>
        </Callout>
      )}

      {finished || before ? (
        <div className="space-y-5">
          {next ? (
            <div>
              <p className="text-muted">{t('Próxima lição')}</p>
              <Link
                to={`/licao/${next.id}`}
                className={cn(LINK.primary, 'mt-2 min-h-14 py-2 text-lg')}
              >
                <RichText text={next.title} />
              </Link>
            </div>
          ) : (
            <p className="text-lg">{t('Você concluiu todas as lições deste tema.')}</p>
          )}
          <div className="flex flex-wrap gap-2">
            {wrong > 0 && (
              <Button icon="refresh" onClick={onRedo}>
                {t('Refazer só os que errei ({n})', { n: wrong })}
              </Button>
            )}
            <Link to={`/treino/${lesson.topic}`} className={LINK.secondary}>
              {t('Treinar mais deste tema')}
            </Link>
            <Link to="/" className={LINK.secondary}>
              {t('Ver os temas')}
            </Link>
          </div>
        </div>
      ) : (
        !closing &&
        !end && (
          <div className="flex flex-wrap gap-2">
            {!practiced && (
              <Button variant="primary" size="lg" onClick={onPractice}>
                {score ? t('Continuar a prática') : t('Ir para a prática')}
              </Button>
            )}
            <Button size="lg" variant={practiced ? 'primary' : 'secondary'} onClick={onFinish}>
              {t('Concluir a lição')}
            </Button>
          </div>
        )
      )}
    </div>
  );
}
