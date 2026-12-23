/** Pieces shared by the two screens of the Revisão. */
import { msg, type I18n } from '../../i18n/index.tsx';
import type { CardStateName, Interval, ReviewRating } from '../../../../shared/domain/review.ts';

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
