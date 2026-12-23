/** Where a topic lives, and why it is suggested today, in plain words. */
import type { I18n } from '../../i18n/index.tsx';
import type { TopicReason } from '../../../../shared/domain/recommend.ts';
import type { DeckTopic } from '../../../../shared/schemas/content.ts';
import type { LessonSummary } from '../../../../shared/schemas/lesson.ts';

export const topicPath = (topic: DeckTopic): string =>
  topic === 'english' ? '/ingles' : `/temas/${topic}`;

export function reasonText(
  reason: TopicReason,
  today: string,
  { t, weekday }: Pick<I18n, 't' | 'weekday'>,
): string {
  switch (reason.code) {
    case 'begun':
      return t('Você começou uma lição daqui.');
    case 'rhythm':
      return t('É o tema de {weekday} no seu ritmo.', { weekday: weekday(today) });
    case 'english-quota':
      return reason.missing === 1
        ? t('Falta 1 dia de inglês para a meta da semana.')
        : t('Faltam {n} dias de inglês para a meta da semana.', { n: reason.missing });
    case 'priority':
      return t('É uma das suas prioridades.');
    case 'due-cards':
      return reason.count === 1
        ? t('Tem 1 card deste tema para revisar.')
        : t('Tem {n} cards deste tema para revisar.', { n: reason.count });
    case 'weakest':
      return t('É onde você mais tem a ganhar agora.');
  }
}

export const isFinished = (lesson: Pick<LessonSummary, 'status'>): boolean =>
  lesson.status === 'done' || lesson.status === 'mastered' || lesson.status === 'skipped';

/** The one already begun, or the first not finished in the suggested order. */
export const nextLesson = (lessons: readonly LessonSummary[]): LessonSummary | null =>
  lessons.find((l) => l.status === 'in-progress') ?? lessons.find((l) => !isFinished(l)) ?? null;
