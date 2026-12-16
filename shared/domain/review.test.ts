import { describe, expect, it } from 'vitest';
import {
  ankiExport,
  ankiTag,
  intervalBetween,
  isDue,
  newCardsLeft,
  newSchedule,
  overdueDays,
  previewIntervals,
  reviewCard,
  type Schedule,
} from './review.ts';

const NOW = new Date('2026-12-16T15:00:00Z'); // 12:00 in São Paulo
const at = (iso: string) => new Date(iso);
const noFuzz = { fuzz: false };

describe('scheduling with FSRS', () => {
  it('starts new, goes to learning, then to review in days', () => {
    const fresh = newSchedule(NOW);
    expect(fresh).toMatchObject({ state: 'new', reps: 0, lapses: 0, lastReview: null });

    const first = reviewCard(fresh, 'good', NOW, noFuzz);
    expect(first.before).toBe(fresh);
    expect(first.schedule).toMatchObject({ state: 'learning', reps: 1 });
    expect(first.schedule.lastReview).toBe(NOW.toISOString());

    // Good again after its 10-minute step: it graduates to review, days ahead.
    const later = new Date(first.schedule.due);
    const second = reviewCard(first.schedule, 'good', later, noFuzz);
    expect(second.schedule.state).toBe('review');
    expect(second.schedule.scheduledDays).toBeGreaterThanOrEqual(1);
  });

  it('counts a lapse when a review card is forgotten', () => {
    let s = newSchedule(NOW);
    s = reviewCard(s, 'easy', NOW, noFuzz).schedule;
    expect(s.state).toBe('review');
    const forgotten = reviewCard(s, 'again', new Date(s.due), noFuzz).schedule;
    expect(forgotten).toMatchObject({ state: 'relearning', lapses: 1 });
  });

  it('labels the four buttons from shortest to longest', () => {
    const p = previewIntervals(newSchedule(NOW), NOW, noFuzz);
    expect(p.again).toEqual({ unit: 'minutes', value: 1 });
    expect(p.good).toEqual({ unit: 'minutes', value: 10 });
    expect(p.easy.unit).toBe('days');
  });

  it('rounds intervals the way a person reads them', () => {
    expect(intervalBetween(NOW, at('2026-12-16T15:00:20Z'))).toEqual({ unit: 'minutes', value: 1 });
    expect(intervalBetween(NOW, at('2026-12-16T18:00:00Z'))).toEqual({ unit: 'hours', value: 3 });
    expect(intervalBetween(NOW, at('2026-12-20T15:00:00Z'))).toEqual({ unit: 'days', value: 4 });
    expect(intervalBetween(NOW, at('2027-03-16T15:00:00Z'))).toEqual({ unit: 'months', value: 3 });
    expect(intervalBetween(NOW, at('2028-06-16T15:00:00Z'))).toEqual({ unit: 'years', value: 1.5 });
  });
});

describe('what is due today', () => {
  const card = (state: Schedule['state'], due: string): Schedule => ({
    ...newSchedule(NOW),
    state,
    due,
  });

  it('takes review cards for the whole study day and learning cards at their minute', () => {
    expect(isDue(card('review', '2026-12-16T21:00:00Z'), NOW, '2026-12-16')).toBe(true);
    expect(isDue(card('review', '2026-12-17T12:00:00Z'), NOW, '2026-12-16')).toBe(false);
    expect(isDue(card('learning', '2026-12-16T15:05:00Z'), NOW, '2026-12-16')).toBe(false);
    expect(isDue(card('relearning', '2026-12-16T14:55:00Z'), NOW, '2026-12-16')).toBe(true);
    expect(isDue(card('new', '2026-12-01T00:00:00Z'), NOW, '2026-12-16')).toBe(false);
  });

  it('uses the 3 h rollover for the due day', () => {
    // 01:30 on the 17th in São Paulo still belongs to the 16th with the 3 h rollover.
    const lateNight = card('review', '2026-12-17T04:30:00Z');
    expect(isDue(lateNight, NOW, '2026-12-16', 0)).toBe(false);
    expect(isDue(lateNight, NOW, '2026-12-16', 3)).toBe(true);
  });

  it('measures how late a review is', () => {
    expect(overdueDays(card('review', '2026-12-10T15:00:00Z'), '2026-12-16')).toBe(6);
    expect(overdueDays(card('review', '2026-12-20T15:00:00Z'), '2026-12-16')).toBe(0);
    expect(overdueDays(card('learning', '2026-12-10T15:00:00Z'), '2026-12-16')).toBe(0);
  });

  it('limits new cards per day', () => {
    expect(newCardsLeft(0)).toBe(10);
    expect(newCardsLeft(7)).toBe(3);
    expect(newCardsLeft(12)).toBe(0);
    expect(newCardsLeft(1, 5)).toBe(4);
  });
});

describe('Anki export', () => {
  it('writes the headers and one tab-separated line per card', () => {
    const file = ankiExport(
      [
        { front: 'git status', back: 'Mostra o estado da área de trabalho.', tags: ['git'] },
        {
          front: 'Diferença entre "WHERE" e "HAVING"',
          back: 'WHERE filtra linhas;\nHAVING filtra grupos.',
          tags: ['sql', 'Banco de dados'],
        },
      ],
      ['Frente', 'Verso', 'Tags'],
    );
    expect(file.split('\n')).toEqual([
      '#separator:Tab',
      '#html:false',
      '#columns:Frente\tVerso\tTags',
      '#tags column:3',
      '#tags:larnape',
      'git status\tMostra o estado da área de trabalho.\tgit',
      '"Diferença entre ""WHERE"" e ""HAVING"""\t"WHERE filtra linhas;',
      'HAVING filtra grupos."\tsql Banco_de_dados',
      '',
    ]);
  });

  it('turns spaces in tags into underscores', () => {
    expect(ankiTag('  Linux e redes ')).toBe('Linux_e_redes');
  });
});
