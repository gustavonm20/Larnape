/** The lessons of a topic, in the suggested order. Every one of them opens. */
import { useId } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/ui/Icon.tsx';
import { DayBreak, Strip } from '../../components/ui/Strip.tsx';
import { msg, useI18n } from '../../i18n/index.tsx';
import { topicSeries } from '../../lib/topics.ts';
import type { LessonStatus, LessonSummary } from '../../../../shared/schemas/lesson.ts';
import { RichText } from './RichText.tsx';
import { isFinished } from './topics.ts';

const STATUS: Record<Exclude<LessonStatus, 'not-started'>, string> = {
  'in-progress': msg('Em andamento'),
  done: msg('Concluída'),
  mastered: msg('Dominada'),
  skipped: msg('Pulada no teste de nível'),
};

export function LessonList({ lessons }: { lessons: readonly LessonSummary[] }) {
  const id = useId();
  // By name, not by position: a group whose lessons are apart in the order still shows once.
  const groups = [...new Set(lessons.map((lesson) => lesson.group))];
  return (
    <div className="space-y-8">
      {groups.map((group, i) => (
        <section key={group} aria-labelledby={`${id}-${i}`} className="space-y-3">
          <DayBreak as="h2" id={`${id}-${i}`}>
            {group}
          </DayBreak>
          <ol className="grid gap-2">
            {lessons.map(
              (lesson, place) =>
                lesson.group === group && (
                  <LessonRow key={lesson.id} lesson={lesson} number={place + 1} />
                ),
            )}
          </ol>
        </section>
      ))}
    </div>
  );
}

function LessonRow({ lesson, number }: { lesson: LessonSummary; number: number }) {
  const { t } = useI18n();
  const finished = isFinished(lesson);
  return (
    <Strip
      as="li"
      tone={topicSeries(lesson.topic)}
      quiet={finished}
      lead={number}
      className="relative transition-colors duration-150 hover:border-text"
      title={
        // The link covers the whole row, so any place of it can be touched.
        <Link
          to={`/licao/${lesson.id}`}
          className="text-text no-underline after:absolute after:inset-0 after:rounded-[var(--radius-row)] after:content-['']"
        >
          <RichText text={lesson.title} />
        </Link>
      }
      detail={
        <>
          <span className="block">
            <RichText text={lesson.summary} />
          </span>
          <span className="flex flex-wrap items-center gap-x-3">
            <span>
              {t('{min} min, {n} exercícios', { min: lesson.minutes, n: lesson.exercises })}
            </span>
            {lesson.hasVideo && (
              <span className="inline-flex items-center gap-1">
                <Icon name="video" size={16} />
                {t('com vídeo')}
              </span>
            )}
          </span>
        </>
      }
      aside={
        lesson.status !== 'not-started' && (
          <span className="inline-flex items-center gap-1.5 text-sm font-bold">
            {finished && <Icon name="check" size={16} className="text-success" />}
            {t(STATUS[lesson.status])}
          </span>
        )
      }
    />
  );
}
