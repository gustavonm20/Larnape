/** The report of the day as plain text, to paste in a message or in a diary. */
import type { I18n } from '../../i18n/index.tsx';
import { topicLabel } from '../../lib/topics.ts';
import type { DayReport } from '../../../../shared/schemas/report.ts';

type Words = Pick<I18n, 't' | 'date'>;

const withRoom = (item: { title: string; room: string }) =>
  item.room ? `${item.title} (${item.room})` : item.title;

export function studyIsEmpty({ study }: DayReport): boolean {
  return (
    study.minutes === 0 &&
    study.lessons.length === 0 &&
    study.started.length === 0 &&
    study.exercises.total === 0 &&
    study.cardsReviewed === 0
  );
}

export function workIsEmpty({ work }: DayReport): boolean {
  return [work.created, work.resolved, work.updated, work.notes].every((list) => list.length === 0);
}

function section(title: string, lines: readonly string[]): string[] {
  return lines.length === 0 ? [] : ['', title, ...lines.map((line) => `- ${line}`)];
}

export function reportText(report: DayReport, mode: 'study' | 'work', { t, date }: Words): string {
  const { study, work } = report;
  const { right, total } = study.exercises;
  const lines =
    mode === 'study'
      ? [
          t('Estudo de {date}', { date: date(report.day) }),
          ...section(
            t('O que aprendi'),
            study.lessons.flatMap((lesson) => [
              `${t(topicLabel(lesson.topic))}: ${lesson.title}`,
              ...lesson.takeaways.map((line) => `  ${line.replace(/[`*]{1,2}/g, '')}`),
            ]),
          ),
          ...section(
            t('Em andamento'),
            study.started.map((lesson) => lesson.title),
          ),
          ...section(t('Números'), [
            t('{n} min de estudo', { n: study.minutes }),
            t('{right} de {total} exercícios certos', { right, total }),
            t('{n} cards revisados', { n: study.cardsReviewed }),
          ]),
        ]
      : [
          t('Trabalho de {date}', { date: date(report.day) }),
          ...section(t('Chamados resolvidos'), work.resolved.map(withRoom)),
          ...section(t('Chamados criados'), work.created.map(withRoom)),
          ...section(t('Chamados com novidade'), work.updated.map(withRoom)),
          ...section(
            t('Anotações'),
            work.notes.map((note) => note.title || t('Anotação sem título')),
          ),
        ];
  return lines.join('\n');
}
