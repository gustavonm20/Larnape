/**
 * One exercise of any of the 9 types (Phase 2.4): answer, say how sure you are
 * and whether you used AI, then see what was right, why, and what each wrong
 * choice meant. There are no lives: a wrong answer only explains more.
 *
 * Keys (outside text fields): 1 to 4 pick an option, Enter checks or goes on.
 */
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Badge, Callout } from '../../components/ui/Card.tsx';
import { Scale } from '../../components/ui/Choices.tsx';
import { Icon } from '../../components/ui/Icon.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import { isTypingTarget } from '../../app/shortcuts.tsx';
import {
  gradeExercise,
  seededShuffle,
  type ExerciseAnswer,
  type Grade,
} from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/episode.ts';
import { AI_USES } from '../../../../shared/schemas/engine.ts';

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

const TYPE_LABELS: Record<ExerciseView['type'], string> = {
  'multiple-choice': msg('Múltipla escolha'),
  'true-false': msg('Verdadeiro ou falso'),
  'fill-code': msg('Complete o código'),
  parsons: msg('Ponha em ordem'),
  'match-pairs': msg('Ligue os pares'),
  'predict-output': msg('Preveja a saída'),
  'find-bug': msg('Cace o bug'),
  'type-command': msg('Digite o comando'),
  'open-answer': msg('Explique com suas palavras'),
};

/**
 * The options of a choice in the order shown: shuffled with the exercise id as the
 * seed, so the right one is not always first and the order holds on a reload.
 * The 1 to 4 keys follow this order.
 */
function shownOptions(exercise: ExerciseView) {
  const list =
    exercise.type === 'multiple-choice' || exercise.type === 'predict-output'
      ? exercise.options
      : exercise.type === 'true-false'
        ? exercise.justifications
        : null;
  return list ? seededShuffle(list, exercise.id) : null;
}

function emptyAnswer(exercise: ExerciseView): ExerciseAnswer {
  switch (exercise.type) {
    case 'multiple-choice':
    case 'predict-output':
      return { type: exercise.type, choice: '' };
    case 'true-false':
      return { type: 'true-false', value: null as unknown as boolean, justification: '' };
    case 'fill-code':
      return { type: 'fill-code', blanks: {} };
    case 'parsons':
      return { type: 'parsons', order: seededShuffle(exercise.lines, exercise.id) };
    case 'match-pairs':
      return { type: 'match-pairs', matches: {} };
    case 'find-bug':
      return { type: 'find-bug', line: 0 };
    case 'type-command':
      return { type: 'type-command', command: '' };
    case 'open-answer':
      return { type: 'open-answer', text: '', checked: [] };
  }
}

/**
 * Whether the answer is complete enough to be checked. A Parsons problem starts
 * shuffled, so it needs at least one move (`touched`) before it counts.
 */
function isReady(exercise: ExerciseView, answer: ExerciseAnswer, touched: boolean): boolean {
  switch (answer.type) {
    case 'multiple-choice':
    case 'predict-output':
      return answer.choice !== '';
    case 'true-false':
      return typeof answer.value === 'boolean' && answer.justification !== '';
    case 'fill-code':
      return (
        exercise.type === 'fill-code' && exercise.blanks.every((b) => answer.blanks[b.id]?.trim())
      );
    case 'parsons':
      return touched;
    case 'match-pairs':
      return exercise.type === 'match-pairs' && exercise.pairs.every((p) => answer.matches[p.id]);
    case 'find-bug':
      return answer.line > 0;
    case 'type-command':
      return answer.command.trim() !== '';
    case 'open-answer':
      return answer.text.trim() !== '';
  }
}

export function Exercise({
  exercise,
  position,
  onAnswered,
  onNext,
  nextLabel,
  takeFocus = false,
  reveal = true,
  askAi = true,
}: {
  exercise: ExerciseView;
  /** "2 de 6", shown above the prompt. */
  position: string;
  onAnswered: (result: AnswerResult) => void;
  onNext: () => void;
  nextLabel: string;
  /** Take the focus on arrival (the second exercise of a scene on), so the question is in view. */
  takeFocus?: boolean;
  /**
   * Show the result, the right answer and why after each answer. A placement test
   * and an unplugged session say nothing until the end: the answer is recorded and
   * the next question comes.
   */
  reveal?: boolean;
  /** Ask whether AI was used. An unplugged session or a placement test has none. */
  askAi?: boolean;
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
  // Open answers: write first, then compare with the model answer and tick the rubric.
  const [revealed, setRevealed] = useState(false);
  const startedAt = useRef(0);
  const nextButton = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const ready = isReady(exercise, answer, touched);
  const open = exercise.type === 'open-answer';

  function check() {
    if (grade || !ready) return;
    if (open && !revealed) {
      setRevealed(true);
      return;
    }
    const result = gradeExercise(exercise, answer);
    onAnswered({
      answer,
      grade: result,
      confidence: confidence === 0 ? null : confidence,
      aiUse: askAi ? aiUse : 'none',
      timeMs: Math.min(Date.now() - startedAt.current, 3_600_000),
    });
    if (reveal) setGrade(result);
    else onNext();
  }

  useEffect(() => {
    startedAt.current = Date.now();
    if (takeFocus) title.current?.focus();
  }, [takeFocus]);

  useEffect(() => {
    if (grade) nextButton.current?.focus();
  }, [grade]);

  const options = shownOptions(exercise);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTypingTarget(event.target)) return;
      // Keys typed on the confidence scale or the AI question belong to them.
      if (event.target instanceof Element && event.target.closest('[data-answer-meta]')) return;
      if (event.key === 'Enter') {
        // A focused button or link already acts on Enter by itself.
        if (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement)
          return;
        event.preventDefault();
        if (grade) onNext();
        else check();
        return;
      }
      const n = Number(event.key);
      if (grade || !options || !Number.isInteger(n) || n < 1 || n > Math.min(4, options.length))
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

  const done = grade !== null;
  const resultTitle = !grade
    ? ''
    : grade.correct
      ? t('Certo!')
      : grade.score > 0
        ? t('Quase: {pct}% certo', { pct: Math.round(grade.score * 100) })
        : t('Ainda não. Vale rever o porquê.');

  return (
    <article aria-labelledby={`ex-${exercise.id}`} className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-subtle">
        <span>{position}</span>
        <Badge>{t(TYPE_LABELS[exercise.type])}</Badge>
        {exercise.type === 'find-bug' && exercise.aiGenerated && (
          <Badge icon="sparkle">{t('Código escrito por uma IA')}</Badge>
        )}
      </div>
      <h3
        id={`ex-${exercise.id}`}
        ref={title}
        tabIndex={-1}
        className="scroll-mt-24 text-xl leading-snug font-bold outline-none"
      >
        {exercise.prompt}
      </h3>

      <AnswerInput
        exercise={exercise}
        answer={answer}
        onChange={setAnswer}
        onSubmit={check}
        done={done}
        revealed={revealed}
      />

      {!done && (
        <div
          data-answer-meta
          className="space-y-4 rounded-[var(--radius-row)] border border-line bg-raised p-4"
        >
          <Scale
            legend={t('Quão seguro você está? (opcional)')}
            hint={t('O app compara a sua confiança com o acerto, para você calibrar a sensação.')}
            value={confidence}
            onChange={setConfidence}
            minLabel={t('chutando')}
            maxLabel={t('certeza')}
          />
          {askAi && (
            <label className="block text-sm">
              <span className="font-bold text-text">{t('Usou IA nesta resposta?')}</span>
              <select
                value={aiUse}
                onChange={(event) => setAiUse(event.target.value as AiUse)}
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
          <Button variant="primary" onClick={check} disabled={!ready} icon="check">
            {open && !revealed ? t('Ver a resposta modelo') : t('Conferir')}
          </Button>
        </div>
      )}

      {/* Always in the page, so a screen reader announces the result when it fills in. */}
      <p aria-live="polite" className="sr-only">
        {grade ? resultTitle : ''}
      </p>

      {grade && (
        <div className="space-y-4">
          <Callout tone={grade.correct ? 'success' : 'info'} title={resultTitle}>
            {grade.feedback.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {grade.feedback.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </Callout>
          <RightAnswer exercise={exercise} />
          <section className="space-y-1">
            <h4 className="font-bold">{t('Por quê')}</h4>
            <p className="text-muted">{exercise.explanation}</p>
          </section>
          <Button ref={nextButton} variant="primary" onClick={onNext} iconAfter="arrowRight">
            {nextLabel}
          </Button>
        </div>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------

type PairSide = Extract<ExerciseView, { type: 'match-pairs' }>['pairs'][number]['left'];

const sideText = (side: PairSide): string => ('code' in side ? side.code : side.text);

function Side({ side }: { side: PairSide }) {
  return 'code' in side ? <code className="font-mono">{side.code}</code> : <>{side.text}</>;
}

function Code({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <pre
      className={cn(
        'overflow-x-auto rounded-[var(--radius-row)] bg-sunken p-4 font-mono text-[0.95rem] leading-relaxed',
        className,
      )}
    >
      {children}
    </pre>
  );
}

const optionClass =
  'flex min-h-12 cursor-pointer items-start gap-3 rounded-[var(--radius-row)] border bg-surface p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus';

/** A list of options as radio buttons, numbered for the 1 to 4 keys. */
function OptionList({
  name,
  legend,
  options,
  value,
  onChange,
  done,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<{ id: string; text?: string; code?: string; correct: boolean }>;
  value: string;
  onChange: (id: string) => void;
  done: boolean;
}) {
  const { t } = useI18n();
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">{legend}</legend>
      {options.map((option, i) => {
        const chosen = value === option.id;
        const mark = done && (option.correct ? 'right' : chosen ? 'wrong' : null);
        return (
          <label
            key={option.id}
            className={cn(
              optionClass,
              mark === 'right'
                ? 'border-success'
                : mark === 'wrong'
                  ? 'border-danger'
                  : chosen
                    ? 'border-accent-border'
                    : 'border-line',
              done && 'cursor-default',
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.id}
              checked={chosen}
              disabled={done}
              onChange={() => onChange(option.id)}
              className="sr-only"
            />
            <span
              aria-hidden
              className={cn(
                'figures flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold',
                chosen ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
              )}
            >
              {i + 1}
            </span>
            <span className="flex-1">
              {option.code ? <code className="font-mono">{option.code}</code> : option.text}
            </span>
            {mark === 'right' && (
              <span className="text-sm font-bold text-success">{t('certa')}</span>
            )}
            {mark === 'wrong' && (
              <span className="text-sm font-bold text-danger">{t('sua resposta')}</span>
            )}
          </label>
        );
      })}
    </fieldset>
  );
}

function AnswerInput({
  exercise,
  answer,
  onChange,
  onSubmit,
  done,
  revealed,
}: {
  exercise: ExerciseView;
  answer: ExerciseAnswer;
  onChange: (answer: ExerciseAnswer) => void;
  onSubmit: () => void;
  done: boolean;
  revealed: boolean;
}) {
  const { t } = useI18n();
  const submitOnEnter = (event: ReactKeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      onSubmit();
    }
  };

  switch (exercise.type) {
    case 'multiple-choice':
    case 'predict-output': {
      const value = answer.type === exercise.type ? answer.choice : '';
      return (
        <div className="space-y-4">
          {exercise.type === 'predict-output' && <Code>{exercise.code}</Code>}
          <OptionList
            name={exercise.id}
            legend={exercise.prompt}
            options={shownOptions(exercise) ?? []}
            value={value}
            onChange={(choice) => onChange({ type: exercise.type, choice })}
            done={done}
          />
        </div>
      );
    }
    case 'true-false': {
      const current = answer.type === 'true-false' ? answer : null;
      return (
        <div className="space-y-4">
          <fieldset className="flex flex-wrap gap-2">
            <legend className="mb-2 font-bold">{t('A afirmação é…')}</legend>
            {[true, false].map((value) => {
              const chosen = current?.value === value;
              const right = done && value === exercise.answer;
              return (
                <label
                  key={String(value)}
                  className={cn(
                    optionClass,
                    'min-w-32 justify-center font-bold',
                    right ? 'border-success' : chosen ? 'border-accent-border' : 'border-line',
                  )}
                >
                  <input
                    type="radio"
                    name={`${exercise.id}-value`}
                    checked={chosen}
                    disabled={done}
                    onChange={() =>
                      onChange({
                        type: 'true-false',
                        value,
                        justification: current?.justification ?? '',
                      })
                    }
                    className="sr-only"
                  />
                  {value ? t('Verdadeira') : t('Falsa')}
                </label>
              );
            })}
          </fieldset>
          <div>
            <p className="mb-2 font-bold">{t('Por quê?')}</p>
            <OptionList
              name={`${exercise.id}-why`}
              legend={t('Por quê?')}
              options={shownOptions(exercise) ?? []}
              value={current?.justification ?? ''}
              onChange={(justification) =>
                onChange({ type: 'true-false', value: current?.value as boolean, justification })
              }
              done={done}
            />
          </div>
        </div>
      );
    }
    case 'fill-code': {
      const blanks = answer.type === 'fill-code' ? answer.blanks : {};
      const parts = exercise.code.split(/(\[\[\d+\]\])/);
      return (
        <Code>
          {parts.map((part, i) => {
            const hole = /^\[\[(\d+)\]\]$/.exec(part);
            if (!hole) return <span key={i}>{part}</span>;
            const id = hole[1]!;
            return (
              <input
                key={i}
                aria-label={t('Lacuna {n}', { n: id })}
                value={blanks[id] ?? ''}
                disabled={done}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                onKeyDown={submitOnEnter}
                onChange={(event) =>
                  onChange({ type: 'fill-code', blanks: { ...blanks, [id]: event.target.value } })
                }
                className="mx-1 inline-block min-h-11 w-28 rounded-md border border-line-strong bg-surface px-2 font-mono text-base"
              />
            );
          })}
        </Code>
      );
    }
    case 'parsons': {
      const order = answer.type === 'parsons' ? answer.order : [];
      const move = (from: number, to: number) => {
        const next = [...order];
        const [line] = next.splice(from, 1);
        if (line === undefined) return;
        next.splice(to, 0, line);
        onChange({ type: 'parsons', order: next });
      };
      return (
        <ol className="space-y-2" aria-label={t('Linhas na ordem atual')}>
          {order.map((line, i) => (
            <li
              key={line}
              className="flex items-center gap-2 rounded-[var(--radius-row)] border border-line bg-surface p-2"
            >
              <span aria-hidden className="figures w-6 text-center text-sm text-subtle">
                {i + 1}
              </span>
              <code className="flex-1 overflow-x-auto font-mono">{line}</code>
              <Button
                size="sm"
                variant="ghost"
                className="min-w-11"
                disabled={done || i === 0}
                onClick={() => move(i, i - 1)}
                aria-label={t('Subir a linha {n}', { n: i + 1 })}
              >
                ↑
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="min-w-11"
                disabled={done || i === order.length - 1}
                onClick={() => move(i, i + 1)}
                aria-label={t('Descer a linha {n}', { n: i + 1 })}
              >
                ↓
              </Button>
            </li>
          ))}
        </ol>
      );
    }
    case 'match-pairs': {
      const matches = answer.type === 'match-pairs' ? answer.matches : {};
      const rights = seededShuffle(exercise.pairs, `${exercise.id}-right`);
      return (
        <ul className="space-y-3">
          {exercise.pairs.map((pair) => (
            <li key={pair.id}>
              <label className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-center">
                <span className="font-bold">
                  <Side side={pair.left} />
                </span>
                <select
                  aria-label={sideText(pair.left)}
                  value={matches[pair.id] ?? ''}
                  disabled={done}
                  onChange={(event) =>
                    onChange({
                      type: 'match-pairs',
                      matches: { ...matches, [pair.id]: event.target.value },
                    })
                  }
                  className="min-h-11 w-full rounded-[10px] border border-line-strong bg-surface px-3 text-base"
                >
                  <option value="">{t('Escolha…')}</option>
                  {rights.map((option) => (
                    <option key={option.id} value={option.id}>
                      {sideText(option.right)}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      );
    }
    case 'find-bug': {
      const line = answer.type === 'find-bug' ? answer.line : 0;
      const lines = exercise.code.split('\n');
      return (
        <fieldset className="overflow-x-auto rounded-[var(--radius-row)] bg-sunken p-2 font-mono">
          <legend className="sr-only">{t('Escolha a linha com o erro')}</legend>
          {lines.map((text, i) => {
            const n = i + 1;
            const chosen = line === n;
            const mark = done && (n === exercise.bugLine ? 'right' : chosen ? 'wrong' : null);
            return (
              <label
                key={n}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
                  mark === 'right'
                    ? 'border-success'
                    : mark === 'wrong'
                      ? 'border-danger'
                      : chosen
                        ? 'border-accent-border bg-surface'
                        : 'border-transparent',
                )}
              >
                <input
                  type="radio"
                  name={exercise.id}
                  checked={chosen}
                  disabled={done}
                  onChange={() => onChange({ type: 'find-bug', line: n })}
                  className="sr-only"
                />
                <span aria-hidden className="figures w-5 text-right text-subtle">
                  {n}
                </span>
                <span className="sr-only">{t('Linha {n}:', { n })}</span>
                <span className="whitespace-pre">{text}</span>
              </label>
            );
          })}
        </fieldset>
      );
    }
    case 'type-command': {
      const command = answer.type === 'type-command' ? answer.command : '';
      return (
        <label className="block">
          <span className="text-sm text-subtle">{exercise.shell}</span>
          <span className="mt-1 flex items-center gap-2 rounded-[var(--radius-row)] bg-sunken px-3 font-mono">
            <span aria-hidden>$</span>
            <input
              value={command}
              disabled={done}
              aria-label={t('Comando')}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onKeyDown={submitOnEnter}
              onChange={(event) => onChange({ type: 'type-command', command: event.target.value })}
              className="min-h-12 flex-1 bg-transparent font-mono text-base outline-none"
            />
          </span>
          <span className="mt-1 block text-sm text-subtle">
            {t('O comando não roda de verdade: o app só confere o que você escreveu.')}
          </span>
        </label>
      );
    }
    case 'open-answer': {
      const current =
        answer.type === 'open-answer' ? answer : { text: '', checked: [] as number[] };
      return (
        <div className="space-y-4">
          <label className="block">
            <span className="font-bold">{t('Sua resposta')}</span>
            <textarea
              value={current.text}
              disabled={revealed}
              rows={5}
              onChange={(event) =>
                onChange({
                  type: 'open-answer',
                  text: event.target.value,
                  checked: current.checked,
                })
              }
              className="mt-2 block w-full rounded-[10px] border border-line-strong bg-surface p-3 text-base"
            />
          </label>
          {revealed && (
            <>
              <section className="space-y-1">
                <h4 className="font-bold">{t('Uma resposta modelo')}</h4>
                <p className="text-muted">{exercise.modelAnswer}</p>
              </section>
              <fieldset className="space-y-2">
                <legend className="mb-2 font-bold">{t('Marque o que a sua resposta tem')}</legend>
                {exercise.rubric.map((item, i) => (
                  <label key={item} className={cn(optionClass, 'border-line')}>
                    <input
                      type="checkbox"
                      checked={current.checked.includes(i)}
                      disabled={done}
                      onChange={(event) =>
                        onChange({
                          type: 'open-answer',
                          text: current.text,
                          checked: event.target.checked
                            ? [...current.checked, i]
                            : current.checked.filter((c) => c !== i),
                        })
                      }
                      className="mt-1 h-5 w-5 accent-[var(--accent)]"
                    />
                    <span>{item}</span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </div>
      );
    }
  }
}

/** The right answer, shown after checking (beside the feedback and the explanation). */
function RightAnswer({ exercise }: { exercise: ExerciseView }) {
  const { t } = useI18n();
  let body: ReactNode = null;
  switch (exercise.type) {
    case 'true-false':
      body = (
        <p>
          {exercise.answer ? t('Verdadeira') : t('Falsa')}.{' '}
          {exercise.justifications.find((j) => j.correct)?.text}
        </p>
      );
      break;
    case 'fill-code':
      body = (
        <Code>
          {exercise.code.replace(
            /\[\[(\d+)\]\]/g,
            (_, id: string) => exercise.blanks.find((b) => b.id === id)?.accept[0] ?? '',
          )}
        </Code>
      );
      break;
    case 'parsons':
      body = <Code>{exercise.lines.join('\n')}</Code>;
      break;
    case 'match-pairs':
      body = (
        <ul className="space-y-1">
          {exercise.pairs.map((pair) => (
            <li key={pair.id}>
              <Side side={pair.left} />
              {' → '}
              <Side side={pair.right} />
            </li>
          ))}
        </ul>
      );
      break;
    case 'find-bug':
      body = (
        <p>
          {t('Linha {n}. Correção:', { n: exercise.bugLine })}{' '}
          {/* Indentation can be the fix itself (Python): keep every space. */}
          <code className="font-mono whitespace-pre">{exercise.fix}</code>
        </p>
      );
      break;
    case 'type-command':
      body = <Code>{exercise.accept[0]}</Code>;
      break;
    default:
      // Choices are marked in place; an open answer shows the model answer above.
      return null;
  }
  return (
    <section className="space-y-1">
      <h4 className="flex items-center gap-2 font-bold">
        <Icon name="check" className="text-success" />
        {t('Resposta certa')}
      </h4>
      {body}
    </section>
  );
}
