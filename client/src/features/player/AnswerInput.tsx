/** The way to answer each type of exercise. The answer itself lives in Exercise.tsx. */
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { IconButton } from '../../components/ui/Button.tsx';
import { useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import { seededShuffle, type ExerciseAnswer } from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { RichText, plainText } from '../study/RichText.tsx';
import { BuildSentence } from './BuildSentence.tsx';
import { Dictation, ListenFirst } from './Listening.tsx';
import { shownOptions } from './answers.ts';

type PairSide = Extract<ExerciseView, { type: 'match-pairs' }>['pairs'][number]['left'];

const sideText = (side: PairSide): string => ('code' in side ? side.code : plainText(side.text));

export function Side({ side }: { side: PairSide }) {
  return 'code' in side ? (
    <code className="font-mono">{side.code}</code>
  ) : (
    <RichText text={side.text} />
  );
}

export function Code({ children, className }: { children: ReactNode; className?: string }) {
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
            <span className="min-w-0 flex-1">
              {option.code ? (
                <code className="font-mono break-words whitespace-pre-wrap">{option.code}</code>
              ) : (
                <RichText text={option.text ?? ''} />
              )}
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

export function AnswerInput({
  exercise,
  answer,
  onChange,
  onSubmit,
  onSkip,
  done,
  revealed,
}: {
  exercise: ExerciseView;
  answer: ExerciseAnswer;
  onChange: (answer: ExerciseAnswer) => void;
  onSubmit: () => void;
  /** Goes on without answering: only where the person may not be able to hear. */
  onSkip: () => void;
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
          {exercise.type === 'multiple-choice' && exercise.audio && (
            <ListenFirst audio={exercise.audio} done={done} />
          )}
          <OptionList
            name={exercise.id}
            legend={plainText(exercise.prompt)}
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
      const parts = exercise.code.split(/(\[\[\d+\]\])/).map((part, i) => {
        const hole = /^\[\[(\d+)\]\]$/.exec(part);
        if (!hole) return <span key={i}>{part}</span>;
        const id = hole[1]!;
        const value = blanks[id] ?? '';
        return (
          <input
            key={i}
            aria-label={t('Lacuna {n}', { n: id })}
            value={value}
            disabled={done}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onKeyDown={submitOnEnter}
            onChange={(event) =>
              onChange({ type: 'fill-code', blanks: { ...blanks, [id]: event.target.value } })
            }
            // Grows with what is typed, and never says how long the answer is.
            style={{ width: `${Math.max(9, value.length + 4)}ch` }}
            className={cn(
              'mx-1 inline-block min-h-11 max-w-full rounded-md border border-line-strong bg-surface px-2 text-base',
              !exercise.prose && 'font-mono',
            )}
          />
        );
      });
      return exercise.prose ? (
        <p lang="en" className="text-lg leading-[2.9] whitespace-pre-wrap">
          {parts}
        </p>
      ) : (
        <Code>{parts}</Code>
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
              {/* aria-disabled keeps the focus on the button when a line reaches the end. */}
              <IconButton
                icon="arrowUp"
                label={t('Subir a linha {n}', { n: i + 1 })}
                aria-disabled={done || i === 0}
                className="aria-disabled:opacity-40"
                onClick={() => !done && i > 0 && move(i, i - 1)}
              />
              <IconButton
                icon="arrowDown"
                label={t('Descer a linha {n}', { n: i + 1 })}
                aria-disabled={done || i === order.length - 1}
                className="aria-disabled:opacity-40"
                onClick={() => !done && i < order.length - 1 && move(i, i + 1)}
              />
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
                <p className="text-muted">
                  <RichText text={exercise.modelAnswer} />
                </p>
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
                    <span>
                      <RichText text={item} />
                    </span>
                  </label>
                ))}
              </fieldset>
            </>
          )}
        </div>
      );
    }
    case 'dictation':
      return (
        <Dictation
          audio={exercise.audio}
          value={answer.type === 'dictation' ? answer.text : ''}
          onChange={(text) => onChange({ type: 'dictation', text })}
          onSubmit={onSubmit}
          onSkip={onSkip}
          done={done}
        />
      );
    case 'build-sentence':
      return (
        <BuildSentence
          exercise={exercise}
          onChange={(words) => onChange({ type: 'build-sentence', words })}
          done={done}
        />
      );
  }
}
