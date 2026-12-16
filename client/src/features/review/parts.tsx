/** Pieces shared by the two screens of the Ensaios. */
import type { StripTone } from '../../components/ui/Strip.tsx';
import { msg, type I18n } from '../../i18n/index.tsx';
import { FUNDAMENTALS } from '../../../../shared/domain/catalog.ts';
import type { CardStateName, Interval, ReviewRating } from '../../../../shared/domain/review.ts';
import type { DeckTopic } from '../../../../shared/schemas/content.ts';

/** In the order of the keys 1 to 4. Kept here so the screen does not load the scheduler. */
export const RATINGS: readonly ReviewRating[] = ['again', 'hard', 'good', 'easy'];

export const RATING_LABELS: Record<ReviewRating, string> = {
  again: msg('De novo'),
  hard: msg('Difícil'),
  good: msg('Bom'),
  easy: msg('Fácil'),
};

export const STATE_LABELS: Record<CardStateName, string> = {
  new: msg('novo'),
  learning: msg('aprendendo'),
  review: msg('em revisão'),
  relearning: msg('reaprendendo'),
};

const ENGLISH_LABEL = msg('Inglês técnico');

export function topicLabel(topic: DeckTopic, t: I18n['t']): string {
  if (topic === 'english') return t(ENGLISH_LABEL);
  return t(FUNDAMENTALS.find((f) => f.id === topic)?.label ?? topic);
}

export function topicTone(topic: DeckTopic): StripTone {
  if (topic === 'english') return 'languages';
  return FUNDAMENTALS.find((f) => f.id === topic)?.series ?? 'plain';
}

const INTERVAL_KEYS: Record<Interval['unit'], string> = {
  minutes: msg('{n} min'),
  hours: msg('{n} h'),
  days: msg('{n} d'),
  months: msg('{n} meses'),
  years: msg('{n} anos'),
};

/** "10 min", "4 d", "3 meses": short, for the answer buttons. */
export function intervalLabel(interval: Interval, t: I18n['t']): string {
  if (interval.unit === 'months' && interval.value === 1) return t('1 mês');
  if (interval.unit === 'years' && interval.value === 1) return t('1 ano');
  return t(INTERVAL_KEYS[interval.unit], { n: interval.value });
}

/** "1 card" or "{n} cards". */
export function cardCount(n: number, t: I18n['t']): string {
  return n === 1 ? t('1 card') : t('{n} cards', { n });
}
