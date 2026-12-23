import type { ReactNode } from 'react';
import { Icon } from '../../components/ui/Icon.tsx';
import { useI18n } from '../../i18n/index.tsx';
import type { ExerciseAnswer } from '../../../../shared/domain/exercise.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { RichText } from '../study/RichText.tsx';
import { Code, Side } from './AnswerInput.tsx';
import { markMissedWords } from './answers.ts';

/** The right answer, shown after checking (beside the feedback and the explanation). */
export function RightAnswer({
  exercise,
  answer,
  correct,
}: {
  exercise: ExerciseView;
  answer: ExerciseAnswer;
  correct: boolean;
}) {
  const { t } = useI18n();
  let body: ReactNode = null;
  switch (exercise.type) {
    case 'true-false':
      body = (
        <p>
          {exercise.answer ? t('Verdadeira') : t('Falsa')}.{' '}
          <RichText text={exercise.justifications.find((j) => j.correct)?.text ?? ''} />
        </p>
      );
      break;
    case 'fill-code': {
      const filled = exercise.code.replace(
        /\[\[(\d+)\]\]/g,
        (_, id: string) => exercise.blanks.find((b) => b.id === id)?.accept[0] ?? '',
      );
      body = exercise.prose ? (
        <p lang="en" className="text-lg">
          {filled}
        </p>
      ) : (
        <Code>{filled}</Code>
      );
      break;
    }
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
    case 'dictation': {
      const written = !correct && answer.type === 'dictation' ? answer.text : exercise.audio;
      const words = markMissedWords(exercise.audio, written);
      body = (
        <>
          <p lang="en" className="text-lg">
            {words.map((word, i) => (
              <span key={i}>
                {i > 0 && ' '}
                {word.missed ? (
                  <u className="font-bold decoration-2 underline-offset-4">{word.text}</u>
                ) : (
                  word.text
                )}
              </span>
            ))}
          </p>
          {words.some((word) => word.missed) && (
            <p className="text-sm text-muted">
              {t('As palavras sublinhadas faltaram ou saíram diferentes.')}
            </p>
          )}
        </>
      );
      break;
    }
    case 'build-sentence':
      body = (
        <p lang="en" className="text-lg">
          {exercise.words.join(' ')}
        </p>
      );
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
