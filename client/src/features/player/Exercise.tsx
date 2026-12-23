/**
 * One exercise of any type: answer, then see what was right, why, and what each
 * wrong choice meant. There are no lives: a wrong answer only explains more.
 *
 * How sure you are and whether you used AI are one closed line under the button:
 * there for who wants to note them, never between a person and the next question.
 *
 * Keys (outside text fields): 1 to 4 pick an option, Enter checks or goes on.
 */
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Badge, Callout } from '../../components/ui/Card.tsx';
import { Scale } from '../../components/ui/Choices.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import {
  gradeExercise,
  type ExerciseAnswer,
  type Grade,
} from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { AI_USES } from '../../../../shared/schemas/engine.ts';
import { RichText } from '../study/RichText.tsx';
import { AnswerInput } from './AnswerInput.tsx';
import { RightAnswer } from './RightAnswer.tsx';
import { emptyAnswer, isReady, shownOptions, typeLabel } from './answers.ts';

export type AiUse = (typeof AI_USES)[number];

export interface AnswerResult {
  answer: ExerciseAnswer;
  grade: Grade;
  /** 1 to 5, or null when not given. */
  confidence: number | null;
  aiUse: AiUse;
  timeMs: number;
}

const AI_LABELS: Record<AiUse, string> = {
  none: msg('Não usei IA'),
  concept: msg('Usei para entender o conceito'),
  hint: msg('Usei para uma dica'),
  solution: msg('Usei para ver a solução'),
};

export function Exercise({
  exercise,
  position,
  onAnswered,
  onNext,
  nextLabel,
  takeFocus = false,
  reveal = true,
  askAi = true,
  inline = false,
}: {
  exercise: ExerciseView;
  /** "2 de 6", shown above the prompt. */
  position: string;
  onAnswered: (result: AnswerResult) => void;
  /** Without it (a quick check in the middle of a text) there is no "next" button. */
  onNext?: () => void;
  nextLabel?: string;
  /** Take the focus on arrival (the second exercise of a set on), so the question is in view. */
  takeFocus?: boolean;
  /**
   * Show the result, the right answer and why after each answer. A placement test
   * and an unplugged session say nothing until the end: the answer is recorded and
   * the next question comes.
   */
  reveal?: boolean;
  /** Ask whether AI was used. An unplugged session or a placement test has none. */
  askAi?: boolean;
  /** One of several on a page: the keys only act while the focus is inside it. */
  inline?: boolean;
}) {
  const { t } = useI18n();
  const [answer, setAnswerState] = useState<ExerciseAnswer>(() => emptyAnswer(exercise));
  const [touched, setTouched] = useState(false);
  const setAnswer = (next: ExerciseAnswer | ((current: ExerciseAnswer) => ExerciseAnswer)) => {
    setTouched(true);
    setAnswerState(next);
  };
  const [confidence, setConfidence] = useState(0);
  const [aiUse, setAiUse] = useState<AiUse>('none');
  const [grade, setGrade] = useState<Grade | null>(null);
  /** Left without an answer, on purpose ("Não consigo ouvir agora"): nothing is recorded. */
  const [skipped, setSkipped] = useState(false);
  // Open answers: write first, then compare with the model answer and tick the rubric.
  const [revealed, setRevealed] = useState(false);
  const startedAt = useRef(0);
  const root = useRef<HTMLElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const ready = isReady(exercise, answer, touched);
  const open = exercise.type === 'open-answer';
  const done = grade !== null || skipped;

  function check() {
    if (done || !ready) return;
    if (open && !revealed) {
      setRevealed(true);
      return;
    }
    const graded = gradeExercise(exercise, answer);
    onAnswered({
      answer,
      grade: graded,
      confidence: confidence === 0 ? null : confidence,
      aiUse: askAi ? aiUse : 'none',
      timeMs: Math.min(Date.now() - startedAt.current, 3_600_000),
    });
    if (reveal) setGrade(graded);
    else onNext?.();
  }

  useEffect(() => {
    startedAt.current = Date.now();
    if (takeFocus) title.current?.focus();
  }, [takeFocus]);

  // The button that was pressed is gone: the focus goes to the way forward, or to the result.
  useEffect(() => {
    if (done) (nextButton.current ?? result.current)?.focus();
  }, [done]);

  const options = shownOptions(exercise);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      const target = event.target instanceof Element ? event.target : null;
      // The other steps of a lesson stay on the page, hidden: their keys are off.
      if (root.current?.closest('[hidden]')) return;
      if (inline && !root.current?.contains(target)) return;
      // Keys typed on the confidence scale or the AI question belong to them.
      if (target?.closest('[data-answer-meta]')) return;
      if (event.key === 'Enter') {
        // A focused button or link already acts on Enter by itself.
        if (target?.closest('button, a')) return;
        event.preventDefault();
        if (done) onNext?.();
        else check();
        return;
      }
      const n = Number(event.key);
      if (done || !options || !Number.isInteger(n) || n < 1 || n > Math.min(4, options.length))
        return;
      const option = options[n - 1];
      if (!option) return;
      event.preventDefault();
      setAnswer((current) =>
        current.type === 'true-false'
          ? { ...current, justification: option.id }
          : current.type === 'multiple-choice' || current.type === 'predict-output'
            ? { ...current, choice: option.id }
            : current,
      );
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const resultTitle = skipped
    ? t('Sem problema: este não conta.')
    : !grade
      ? ''
      : grade.correct
        ? t('Certo!')
        : grade.score > 0
          ? t('Quase: {pct}% certo', { pct: Math.round(grade.score * 100) })
          : t('Ainda não. Vale rever o porquê.');

  return (
    <article ref={root} aria-labelledby={`ex-${exercise.id}`} className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-subtle">
        <span>{position}</span>
        <Badge>{t(typeLabel(exercise))}</Badge>
        {exercise.type === 'find-bug' && exercise.aiGenerated && (
          <Badge icon="sparkle">{t('Código escrito por uma IA')}</Badge>
        )}
      </div>
      <h3
        id={`ex-${exercise.id}`}
        ref={title}
        tabIndex={-1}
        className={cn(
          'scroll-mt-24 font-sans leading-snug font-bold tracking-normal outline-none',
          inline ? 'text-lg' : 'text-xl',
        )}
      >
        <RichText text={exercise.prompt} />
      </h3>

      <AnswerInput
        exercise={exercise}
        answer={answer}
        onChange={setAnswer}
        onSubmit={check}
        onSkip={() => setSkipped(true)}
        done={done}
        revealed={revealed}
      />

      {!done && (
        <div className="space-y-2">
          <Button
            variant="primary"
            size={inline ? 'md' : 'lg'}
            onClick={check}
            disabled={!ready}
            className="w-full sm:w-auto"
          >
            {open && !revealed ? t('Ver a resposta modelo') : t('Conferir')}
          </Button>
          {!inline && (
            <AnswerNotes
              confidence={confidence}
              onConfidence={setConfidence}
              aiUse={aiUse}
              onAiUse={askAi ? setAiUse : null}
            />
          )}
        </div>
      )}

      {/* Always in the page, so a screen reader announces the result when it fills in. */}
      <p aria-live="polite" className="sr-only">
        {resultTitle}
      </p>

      {done && (
        <div ref={result} tabIndex={-1} className="space-y-4 outline-none">
          <Callout tone={grade?.correct ? 'success' : 'info'} title={resultTitle}>
            {grade && grade.feedback.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {grade.feedback.map((line) => (
                  <li key={line}>
                    <RichText text={line} />
                  </li>
                ))}
              </ul>
            )}
          </Callout>
          <RightAnswer exercise={exercise} answer={answer} correct={!grade || grade.correct} />
          <section className="space-y-1">
            <h4 className="font-bold">{t('Por quê')}</h4>
            <p className="text-muted">
              <RichText text={exercise.explanation} />
            </p>
          </section>
          {onNext && (
            <Button
              ref={nextButton}
              variant="primary"
              size="lg"
              onClick={onNext}
              className="w-full sm:w-auto"
            >
              {nextLabel}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

/** How sure, and whether AI helped: closed until the person opens it. */
function AnswerNotes({
  confidence,
  onConfidence,
  aiUse,
  onAiUse,
}: {
  confidence: number;
  onConfidence: (value: number) => void;
  aiUse: AiUse;
  /** null where AI makes no sense. */
  onAiUse: ((value: AiUse) => void) | null;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <div data-answer-meta>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-text"
      >
        <Icon name={open ? 'arrowUp' : 'arrowDown'} size={16} />
        {onAiUse
          ? t('Anotar confiança e uso de IA (opcional)')
          : t('Anotar sua confiança (opcional)')}
      </button>
      {open && (
        <div className="mt-2 space-y-4 rounded-[var(--radius-row)] border border-line bg-raised p-4">
          <Scale
            legend={t('Quão seguro você está?')}
            hint={t('O app compara a sua confiança com o acerto, para você calibrar a sensação.')}
            value={confidence}
            onChange={onConfidence}
            minLabel={t('chutando')}
            maxLabel={t('certeza')}
          />
          {onAiUse && (
            <label className="block text-sm">
              <span className="font-bold text-text">{t('Usou IA nesta resposta?')}</span>
              <select
                value={aiUse}
                onChange={(event) => onAiUse(event.target.value as AiUse)}
                className="mt-2 block min-h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3 text-base sm:w-auto"
              >
                {AI_USES.map((use) => (
                  <option key={use} value={use}>
                    {t(AI_LABELS[use])}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
