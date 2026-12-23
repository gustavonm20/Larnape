import { beforeAll, describe, expect, it } from 'vitest';
import { loadContent } from '../../server/content/load.ts';
import { CONTENT_DIR } from '../../server/test-helpers.ts';
import { EXERCISE_TYPES } from '../schemas/engine.ts';
import { localize, type ExerciseView } from '../schemas/lesson.ts';
import { gradeExercise, normalizeAnswer, rightAnswerText, seededShuffle } from './exercise.ts';

let all: ExerciseView[] = [];
const ex = <T extends ExerciseView['type']>(id: string, type: T) => {
  const found = all.find((e) => e.id === id);
  if (!found || found.type !== type) throw new Error(`${id} is not a ${type}`);
  return found as Extract<ExerciseView, { type: T }>;
};

beforeAll(async () => {
  all = (await loadContent(CONTENT_DIR)).exercises.map((e) => localize(e, 'pt-BR'));
});

describe('the sample content', () => {
  it('has every type: the 9 of the briefing and the 2 for English', () => {
    expect(new Set(all.map((e) => e.type))).toEqual(new Set(EXERCISE_TYPES));
  });

  it('localizes to plain strings', () => {
    const e = ex('sql-select-tudo', 'multiple-choice');
    expect(e.prompt).toBe('O que a consulta SELECT * FROM alunos; devolve?');
    expect(typeof e.options[1]!.feedback).toBe('string');
  });
});

describe('gradeExercise', () => {
  it('multiple choice: right, or the wrong option says why', () => {
    const e = ex('sql-select-tudo', 'multiple-choice');
    expect(gradeExercise(e, { type: 'multiple-choice', choice: 'todas' })).toEqual({
      correct: true,
      score: 1,
      feedback: [],
    });
    const wrong = gradeExercise(e, { type: 'multiple-choice', choice: 'contagem' });
    expect(wrong.correct).toBe(false);
    expect(wrong.feedback[0]).toContain('COUNT(*)');
  });

  it('predict the output: same as a choice', () => {
    const e = ex('sql-prever-ordem', 'predict-output');
    expect(gradeExercise(e, { type: 'predict-output', choice: 'caio-ana' }).correct).toBe(true);
    expect(gradeExercise(e, { type: 'predict-output', choice: 'ana-caio' }).feedback[0]).toContain(
      'DESC',
    );
  });

  it('true or false: half for each part', () => {
    const e = ex('git-commit-envia', 'true-false');
    expect(
      gradeExercise(e, { type: 'true-false', value: false, justification: 'push' }).score,
    ).toBe(1);
    const half = gradeExercise(e, { type: 'true-false', value: false, justification: 'internet' });
    expect(half).toMatchObject({ correct: false, score: 0.5 });
    expect(half.feedback).toHaveLength(1);
    expect(
      gradeExercise(e, { type: 'true-false', value: true, justification: 'ultimo' }).feedback,
    ).toHaveLength(2);
  });

  it('fill in code: blanks count apart, case can be ignored, near misses get their note', () => {
    const e = ex('sql-lacunas-filtro', 'fill-code');
    expect(
      gradeExercise(e, { type: 'fill-code', blanks: { '1': ' from ', '2': 'where' } }).correct,
    ).toBe(true);
    const one = gradeExercise(e, { type: 'fill-code', blanks: { '1': 'FROM', '2': 'HAVING' } });
    expect(one).toMatchObject({ correct: false, score: 0.5 });
    expect(one.feedback[0]).toContain('HAVING filtra grupos');
    expect(gradeExercise(e, { type: 'fill-code', blanks: {} }).score).toBe(0);
  });

  it('Parsons: the share of lines in place', () => {
    const e = ex('git-parsons-primeiro', 'parsons');
    expect(gradeExercise(e, { type: 'parsons', order: [...e.lines] }).correct).toBe(true);
    const swapped = [e.lines[1]!, e.lines[0]!, e.lines[2]!, e.lines[3]!];
    expect(gradeExercise(e, { type: 'parsons', order: swapped })).toMatchObject({
      correct: false,
      score: 0.5,
    });
  });

  it('match pairs: each wrong pair says why', () => {
    const e = ex('git-pares-comandos', 'match-pairs');
    const right = Object.fromEntries(e.pairs.map((p) => [p.id, p.id]));
    expect(gradeExercise(e, { type: 'match-pairs', matches: right }).correct).toBe(true);
    const crossed = gradeExercise(e, {
      type: 'match-pairs',
      matches: { ...right, add: 'commit', commit: 'add' },
    });
    expect(crossed).toMatchObject({ correct: false, score: 0.5 });
    expect(crossed.feedback).toHaveLength(2);
  });

  it('find the bug: a specific note for a known line, a general one otherwise', () => {
    const e = ex('sql-bug-null', 'find-bug');
    expect(gradeExercise(e, { type: 'find-bug', line: 3 }).correct).toBe(true);
    expect(gradeExercise(e, { type: 'find-bug', line: 1 }).feedback[0]).toContain('SELECT nome');
  });

  it('type a command: spaces do not matter, near misses get their note', () => {
    const e = ex('git-commit-mensagem', 'type-command');
    expect(
      gradeExercise(e, { type: 'type-command', command: '  git  commit -m "Primeiras notas" ' })
        .correct,
    ).toBe(true);
    expect(
      gradeExercise(e, { type: 'type-command', command: 'git commit "Primeiras notas"' })
        .feedback[0],
    ).toContain('-m');
    expect(gradeExercise(e, { type: 'type-command', command: 'rm -rf /' }).feedback).toEqual([
      e.wrongFeedback,
    ]);
  });

  it('type command: letter case counts in bash, but not in PowerShell or SQL', () => {
    const base = ex('git-commit-mensagem', 'type-command');
    const right = (shell: string, accept: string, command: string) =>
      gradeExercise({ ...base, shell, accept: [accept] }, { type: 'type-command', command })
        .correct;
    expect(
      right('PowerShell', 'Test-NetConnection a -Port 443', 'test-netconnection a -port 443'),
    ).toBe(true);
    expect(
      right(
        'SQL',
        "SELECT nome FROM t WHERE nome = 'Ana'",
        "select nome from t where nome = 'Ana'",
      ),
    ).toBe(true);
    expect(
      right(
        'SQL',
        "SELECT nome FROM t WHERE nome = 'Ana'",
        "select nome from t where nome = 'ana'",
      ),
    ).toBe(false);
    expect(right('bash', 'ls -l', 'LS -l')).toBe(false);
  });

  it('open answer: passes with two thirds of the rubric', () => {
    const e = ex('git-explique-staging', 'open-answer');
    const grade = (checked: number[]) =>
      gradeExercise(e, { type: 'open-answer', text: 'minha resposta', checked });
    expect(grade([0, 1])).toMatchObject({ correct: true });
    expect(grade([0])).toMatchObject({ correct: false });
    expect(grade([0, 0, 9]).score).toBeCloseTo(1 / 3);
  });

  it('refuses an answer of another type', () => {
    const e = ex('sql-bug-null', 'find-bug');
    expect(() => gradeExercise(e, { type: 'parsons', order: [] })).toThrow();
  });
});

describe('helpers', () => {
  it('normalizes answers', () => {
    expect(normalizeAnswer('  git   add  a.md ')).toBe('git add a.md');
    expect(normalizeAnswer('FROM', false)).toBe('from');
    // A phone's smart punctuation must not turn a right command into a wrong one.
    expect(normalizeAnswer('git commit -m “Primeiras notas”')).toBe(
      'git commit -m "Primeiras notas"',
    );
    expect(normalizeAnswer('‘a’')).toBe("'a'");
  });

  it('shuffles the same way every time and never leaves the order as it was', () => {
    const lines = ['a', 'b', 'c', 'd'];
    expect(seededShuffle(lines, 'x')).toEqual(seededShuffle(lines, 'x'));
    for (const seed of ['a', 'b', 'c', 'parsons-1', 'git-parsons-primeiro']) {
      expect(seededShuffle(lines, seed)).not.toEqual(lines);
      expect([...seededShuffle(lines, seed)].sort()).toEqual(lines);
    }
    expect(seededShuffle(['solo'], 'x')).toEqual(['solo']);
  });
});

describe('English exercises', () => {
  const base = {
    id: 'ouvir',
    topic: 'english',
    difficulty: 2,
    prompt: 'Ouça e escreva.',
    explanation: 'x',
    wrongFeedback: 'Ouça de novo, devagar.',
  } as const;
  const dictation: ExerciseView = {
    ...base,
    tags: [],
    type: 'dictation',
    audio: "I'm from the support team.",
    accept: ['I am from the support team.'],
  };
  const sentence: ExerciseView = {
    ...base,
    tags: [],
    type: 'build-sentence',
    words: ['Could', 'you', 'restart', 'it', 'now?'],
    extra: ['to'],
    accept: ['Could you restart it now?'],
  };

  it('grades a dictation by its words, not by case, punctuation or apostrophes', () => {
    const grade = (text: string) => gradeExercise(dictation, { type: 'dictation', text });
    expect(grade('i’m from the support team').correct).toBe(true);
    expect(grade('I am from the support team!').correct).toBe(true);
    const missing = grade("I'm from support team");
    expect(missing.correct).toBe(false);
    expect(missing.score).toBeCloseTo(4 / 5);
    expect(missing.feedback).toEqual(['Ouça de novo, devagar.']);
    expect(grade('').score).toBe(0);
  });

  it('grades a sentence by the order of the words', () => {
    const grade = (words: string[]) => gradeExercise(sentence, { type: 'build-sentence', words });
    expect(grade(['Could', 'you', 'restart', 'it', 'now?']).correct).toBe(true);
    const wrong = grade(['Could', 'you', 'to', 'restart', 'it', 'now?']);
    expect(wrong.correct).toBe(false);
    expect(wrong.score).toBeCloseTo(5 / 6);
  });

  it('writes the right answer on the back of the card of a mistake', () => {
    const labels = { true: 'V', false: 'F', line: 'L' };
    expect(rightAnswerText(dictation, labels)).toBe("I'm from the support team.");
    expect(rightAnswerText(sentence, labels)).toBe('Could you restart it now?');
  });
});
