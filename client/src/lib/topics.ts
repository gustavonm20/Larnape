/** The name and the series color of a topic: a fundamental, English or the person's own theme. */
import { msg } from '../i18n/index.tsx';
import { FUNDAMENTALS, type Series } from '../../../shared/domain/catalog.ts';

/** A Portuguese key, shown with t(). */
export function topicLabel(topic: string): string {
  if (topic === 'english') return msg('Inglês');
  if (topic === 'mixed') return msg('Treino misturado');
  return FUNDAMENTALS.find((f) => f.id === topic)?.label ?? msg('Seu tema de estudo');
}

export function topicSeries(topic: string): Series {
  if (topic === 'english') return 'languages';
  return FUNDAMENTALS.find((f) => f.id === topic)?.series ?? 'career';
}
