/**
 * Exercises one after the other, with how far you are. It only knows about the
 * order: who uses it keeps the answers and the study session.
 */
import { useState } from 'react';
import { useI18n } from '../../i18n/index.tsx';
import { playCue } from '../../lib/audio.ts';
import { useActivePerson } from '../../lib/api.ts';
import type { ExerciseView } from '../../../../shared/schemas/lesson.ts';
import { Exercise, type AnswerResult } from './Exercise.tsx';

export function ExerciseSet({
  exercises,
  before = 0,
  takeFocus = false,
  onAnswered,
  onSkipped,
  onDone,
}: {
  exercises: readonly ExerciseView[];
  /** Already answered on another visit: they count in "3 de 10". */
  before?: number;
  /** Focus the first question too (a set opened by a button that went away). */
  takeFocus?: boolean;
  onAnswered: (exercise: ExerciseView, result: AnswerResult) => void;
  /** Left on purpose, without an answer ("Não consigo ouvir agora"). */
  onSkipped: (exercise: ExerciseView) => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const sound = useActivePerson()?.settings.sound ?? false;
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const exercise = exercises[index];
  if (!exercise) return null;

  const total = before + exercises.length;
  const done = before + index + (answered ? 1 : 0);
  const last = index === exercises.length - 1;
  const position = t('Exercício {n} de {total}', { n: before + index + 1, total });

  return (
    <div className="space-y-6">
      <div
        role="progressbar"
        aria-label={t('Exercícios feitos')}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-valuetext={t('{n} de {total}', { n: done, total })}
        className="h-2 overflow-hidden rounded-full bg-sunken"
      >
        <div
          className="h-full rounded-full bg-text transition-[width] duration-300 ease-standard"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>
      <Exercise
        key={exercise.id}
        exercise={exercise}
        position={position}
        takeFocus={takeFocus || index > 0}
        onAnswered={(result) => {
          setAnswered(true);
          playCue(result.grade.correct ? 'correct' : 'wrong', sound);
          onAnswered(exercise, result);
        }}
        nextLabel={last ? t('Ver como foi') : t('Próximo exercício')}
        onNext={() => {
          if (!answered) onSkipped(exercise);
          setAnswered(false);
          if (last) onDone();
          else setIndex(index + 1);
        }}
      />
    </div>
  );
}
