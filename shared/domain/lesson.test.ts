import { describe, expect, it } from 'vitest';
import { lessonMinutes, pickPractice, type PracticeHistory, type PracticeItem } from './lesson.ts';

const words = (n: number) => Array.from({ length: n }, () => 'palavra').join(' ');

describe('lessonMinutes', () => {
  it('counts one language, the reading and each exercise', () => {
    const text = { pt: words(300), en: words(900) };
    const lesson = {
      intro: text,
      content: [{ text }, { check: {} }],
      practice: [{}, {}, {}, {}],
      takeaways: [],
    };
    // 600 words at 150 a minute, and five exercises of 0.8 minute.
    expect(lessonMinutes(lesson)).toBe(8);
  });

  it('never says less than 5 minutes', () => {
    expect(lessonMinutes({ intro: 'Oi', content: [], practice: [], takeaways: [] })).toBe(5);
  });
});

describe('pickPractice', () => {
  const item = (id: string, parts: Partial<PracticeItem> = {}): PracticeItem => ({
    id,
    topic: 'sql',
    difficulty: 1,
    studied: false,
    ...parts,
  });
  const past = (lastCorrect: boolean, lastAt = '2026-12-01T10:00:00Z'): PracticeHistory => ({
    lastCorrect,
    lastAt,
    times: 1,
  });

  it('prefers what was wrong, then studied and unanswered, then right long ago, then new', () => {
    const bank = [
      item('novo'),
      item('certo-recente'),
      item('certo-antigo'),
      item('estudado', { studied: true }),
      item('errado'),
    ];
    const history = new Map([
      ['errado', past(false)],
      ['certo-antigo', past(true, '2026-11-01T10:00:00Z')],
      ['certo-recente', past(true, '2026-12-10T10:00:00Z')],
    ]);
    const ids = (size: number) =>
      pickPractice(bank, history, 'x', size)
        .map((i) => i.id)
        .sort();
    expect(ids(1)).toEqual(['errado']);
    expect(ids(2)).toEqual(['errado', 'estudado']);
    expect(ids(3)).toEqual(['certo-antigo', 'errado', 'estudado']);
    expect(ids(9)).toHaveLength(5);
  });

  it('goes from easy to hard', () => {
    const bank = [5, 1, 3, 2, 4].map((n) => item(`e${n}`, { difficulty: n }));
    expect(pickPractice(bank, new Map(), 'x').map((i) => i.difficulty)).toEqual([1, 2, 3, 4, 5]);
  });
});
