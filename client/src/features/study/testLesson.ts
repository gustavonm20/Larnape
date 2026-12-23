/** A small lesson, its topic and the exercises that need sound. Only used by *.test.tsx. */
import { DEFAULT_SETTINGS } from '../../../../shared/schemas/profile.ts';
import type {
  ExerciseView,
  LessonPage,
  LessonSummary,
  TopicPage,
  TopicSummary,
  VideoView,
} from '../../../../shared/schemas/lesson.ts';
import { fakePerson } from '../../test/render.tsx';
import { SAMPLE_PROFILE } from '../../test/sample.ts';

export const quietPerson = () =>
  fakePerson(1, SAMPLE_PROFILE, { ...DEFAULT_SETTINGS, sound: false });

/** A choice whose right option is always "Certa" (the options are shuffled on screen). */
export function choice(id: string, topic: ExerciseView['topic'] = 'sql'): ExerciseView {
  return {
    id,
    type: 'multiple-choice',
    topic,
    difficulty: 1,
    tags: [],
    prompt: `Pergunta ${id}`,
    explanation: `Porque sim (${id}).`,
    options: [
      { id: 'certa', text: 'Certa', correct: true },
      { id: 'errada', text: 'Errada', correct: false, feedback: 'Não é essa.' },
    ],
  };
}

export const DICTATION: ExerciseView = {
  id: 'ingles-ola-ditado',
  type: 'dictation',
  topic: 'english',
  difficulty: 1,
  tags: [],
  prompt: 'Ouça e escreva a frase.',
  audio: 'I work on the network team.',
  accept: [],
  wrongFeedback: 'Ouça de novo as palavras pequenas.',
  explanation: 'Para equipes, use **on**.',
};

export const SENTENCE: ExerciseView = {
  id: 'ingles-ola-montar',
  type: 'build-sentence',
  topic: 'english',
  difficulty: 1,
  tags: [],
  prompt: 'Monte: "Quanto mais, melhor."',
  words: ['the', 'more', 'the', 'better'],
  extra: ['than'],
  accept: [],
  wrongFeedback: 'São duas metades iguais.',
  explanation: 'Cada metade começa com **the**.',
};

export const VIDEO: VideoView = {
  id: 'aaaaaaaaaaa',
  topic: 'sql',
  lessons: ['sql-um'],
  title: 'Vídeo de teste',
  channel: 'Canal de teste',
  minutes: 12,
  language: 'pt',
  embeddable: true,
  verifiedOn: '2026-12-14',
  why: 'Mostra o `SELECT` passo a passo.',
};

export function lessonPage(parts: Partial<LessonPage> = {}): LessonPage {
  return {
    minutes: 9,
    status: 'not-started',
    videos: [VIDEO],
    next: { id: 'sql-dois', title: 'Lição dois' },
    lesson: {
      id: 'sql-um',
      topic: 'sql',
      group: 'Consultar',
      level: 1,
      title: 'Lição um',
      summary: 'Resumo da lição um.',
      objectives: ['Escrever um `SELECT`'],
      intro: 'O começo da lição.',
      content: [
        { heading: 'Uma parte' },
        { text: 'Um texto com **destaque**.' },
        { table: { head: ['A', 'B'], rows: [['1', '2']] } },
        { check: choice('sql-um-check') },
      ],
      practice: [choice('sql-um-a'), choice('sql-um-b')],
      takeaways: ['Leve isto.'],
    },
    ...parts,
  };
}

export function lessonSummary(id: string, parts: Partial<LessonSummary> = {}): LessonSummary {
  return {
    id,
    topic: 'sql',
    group: 'Consultar',
    title: `Lição ${id}`,
    summary: `Resumo de ${id}.`,
    level: 1,
    minutes: 9,
    exercises: 3,
    hasVideo: false,
    status: 'not-started',
    ...parts,
  };
}

export function topicPage(parts: Partial<TopicPage> = {}): TopicPage {
  return {
    topic: 'sql',
    mastery: 1,
    videos: [VIDEO],
    lessons: [
      lessonSummary('sql-um', { status: 'done', hasVideo: true }),
      lessonSummary('sql-dois', { group: 'Alterar' }),
      lessonSummary('sql-tres'),
    ],
    ...parts,
  };
}

export function topicSummary(
  topic: TopicSummary['topic'],
  parts: Partial<TopicSummary> = {},
): TopicSummary {
  return {
    topic,
    lessons: 5,
    done: 2,
    next: lessonSummary(`${topic}-dois`, { topic }),
    mastery: 1,
    lastPractice: '2026-12-10',
    reasons: [],
    ...parts,
  };
}
