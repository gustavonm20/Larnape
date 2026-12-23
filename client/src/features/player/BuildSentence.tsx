/**
 * Build a sentence from shuffled words: tap a word to put it at the end, tap it in
 * the sentence to take it back. Every word is a button, so the keyboard works the
 * same way, and the sentence is announced each time it changes.
 */
import { useRef, useState } from 'react';
import { useI18n } from '../../i18n/index.tsx';
import { cn } from '../../lib/cn.ts';
import { seededShuffle } from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';

type SentenceExercise = Extract<ExerciseView, { type: 'build-sentence' }>;

const WORD =
  'min-h-12 min-w-12 rounded-[var(--radius-row)] border px-3 text-lg font-bold transition-colors duration-150';

export function BuildSentence({
  exercise,
  onChange,
  done,
}: {
  exercise: SentenceExercise;
  onChange: (words: string[]) => void;
  done: boolean;
}) {
  const { t, language } = useI18n();
  const tokens = seededShuffle([...exercise.words, ...exercise.extra], exercise.id);
  // Places in `tokens`, not words: the same word may be there twice.
  const [picked, setPicked] = useState<number[]>([]);
  const bank = useRef<HTMLDivElement>(null);
  const sentence = picked.map((i) => tokens[i]).join(' ');

  function change(next: number[]) {
    setPicked(next);
    onChange(next.map((i) => tokens[i]!));
  }

  function takeBack(token: number) {
    change(picked.filter((i) => i !== token));
    // The button pressed goes away: the focus follows its word back to the bank.
    bank.current?.querySelector<HTMLButtonElement>(`[data-token="${token}"]`)?.focus();
  }

  return (
    <div className="space-y-4">
      <p className="sr-only" aria-live="polite">
        {sentence && t('Sua frase: {text}', { text: sentence })}
      </p>
      <div
        role="group"
        aria-label={t('Sua frase')}
        lang="en"
        className="flex min-h-16 flex-wrap items-center gap-2 rounded-[var(--radius-row)] border-2 border-dashed border-line-strong p-2"
      >
        {picked.length === 0 && (
          <span className="px-2 text-muted" lang={language}>
            {t('Toque nas palavras, na ordem.')}
          </span>
        )}
        {picked.map((token) => (
          <button
            key={token}
            type="button"
            disabled={done}
            aria-label={t('Tirar "{word}" da frase', { word: tokens[token]! })}
            onClick={() => takeBack(token)}
            className={cn(WORD, 'border-text bg-surface')}
          >
            {tokens[token]}
          </button>
        ))}
      </div>
      {!done && (
        <div
          ref={bank}
          role="group"
          aria-label={t('Palavras para usar')}
          lang="en"
          className="flex flex-wrap gap-2"
        >
          {tokens.map((word, token) => {
            const used = picked.includes(token);
            return (
              <button
                key={token}
                type="button"
                data-token={token}
                // Not `disabled`: that would drop the focus of who is using the keyboard.
                aria-disabled={used}
                onClick={() => !used && change([...picked, token])}
                className={cn(
                  WORD,
                  used
                    ? 'cursor-default border-dashed border-line bg-transparent text-transparent'
                    : 'border-line-strong bg-raised hover:border-text',
                )}
              >
                {word}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
