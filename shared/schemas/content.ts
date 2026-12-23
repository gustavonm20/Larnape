/**
 * Schemas for the files in content/. The build and `npm run check` fail when a
 * file does not match (docs/adr/0004).
 *
 * Content adapts to each person through `when` conditions: a milestone or a
 * season item only shows up for the situations it was written for.
 */
import { z } from 'zod';
import { AREAS, FUNDAMENTAL_IDS } from '../domain/catalog.ts';
import type { Text } from '../i18n/text.ts';
import { datePrecisionSchema, isoDateSchema, reportStatusSchema, slugSchema } from './common.ts';
import { GOALS, MAIN_GOALS, STUDY_STATUSES, WORK_STATUSES } from './profile.ts';

export const MILESTONE_KINDS = [
  'conversion',
  'internship',
  'course',
  'career',
  'credential',
  'event',
  'graduation',
] as const;
export const milestoneKindSchema = z.enum(MILESTONE_KINDS);
export type MilestoneKind = z.infer<typeof milestoneKindSchema>;

export const DEADLINE_REASONS = ['graduation', 'internship-limit', 'target', 'default'] as const;
export type DeadlineReason = (typeof DEADLINE_REASONS)[number];

/**
 * Who a piece of content is for. Every key given must match (AND); a list of
 * conditions matches when any of them does (OR).
 */
export const conditionSchema = z
  .object({
    work: z.array(z.enum(WORK_STATUSES)).min(1).optional(),
    study: z.array(z.enum(STUDY_STATUSES)).min(1).optional(),
    mainGoal: z.array(z.enum(MAIN_GOALS)).min(1).optional(),
    goalsAny: z.array(z.enum(GOALS)).min(1).optional(),
    interestsAny: z.array(z.enum(AREAS)).min(1).optional(),
    deadlineReason: z.array(z.enum(DEADLINE_REASONS)).min(1).optional(),
    /** true: only for people with at least one tech interest; false: only for the others. */
    tech: z.boolean().optional(),
  })
  .strict();
export type Condition = z.infer<typeof conditionSchema>;
export const whenSchema = z.union([conditionSchema, z.array(conditionSchema).min(1)]);
export type When = z.infer<typeof whenSchema>;

/** Dates the plan can compute a milestone from. */
export const MILESTONE_ANCHORS = [
  'internship-start',
  'graduation',
  'internship-limit',
  'deadline',
  'season-1-start',
  'season-2-end',
  'season-3-end',
] as const;
export type MilestoneAnchor = (typeof MILESTONE_ANCHORS)[number];

const fixedRuleSchema = z.object({
  type: z.literal('fixed'),
  date: isoDateSchema,
  precision: datePrecisionSchema,
});

const relativeRuleSchema = z.object({
  type: z.literal('relative'),
  anchor: z.enum(MILESTONE_ANCHORS),
  months: z.number().int().default(0),
  days: z.number().int().default(0),
  precision: datePrecisionSchema,
  /** Repeats every N months after the first date, while it stays before the deadline. */
  repeatEveryMonths: z.number().int().positive().optional(),
});

export const milestoneRuleSchema = z.object({
  id: slugSchema,
  title: z.string().trim().min(3),
  description: z.string().trim().min(3),
  kind: milestoneKindSchema,
  source: z.string().trim().min(3),
  reportStatus: reportStatusSchema,
  isEstimate: z.boolean(),
  caveat: z.string().trim().optional(),
  when: whenSchema.optional(),
  rule: z.discriminatedUnion('type', [fixedRuleSchema, relativeRuleSchema]),
});
export type MilestoneRule = z.infer<typeof milestoneRuleSchema>;

export const SEASON_IDS = ['s0', 's1', 's2', 's3', 's4', 'bridge'] as const;
export type SeasonId = (typeof SEASON_IDS)[number];

export const SEASON_ORIGINS = ['report', 'briefing', 'app-suggestion'] as const;
export type SeasonOrigin = (typeof SEASON_ORIGINS)[number];

/** A line of a season: plain text, or text that only applies to some people. */
export const focusItemSchema = z.union([
  z.string().trim().min(2),
  z.object({ text: z.string().trim().min(2), when: whenSchema }).strict(),
]);
export type FocusItem = z.infer<typeof focusItemSchema>;

/** Replaces the title, finale or origin of a season for some people (the first match wins). */
export const seasonVariantSchema = z
  .object({
    when: whenSchema,
    title: z.string().trim().min(3).optional(),
    finale: z.string().trim().min(3).optional(),
    origin: z.enum(SEASON_ORIGINS).optional(),
  })
  .strict();

export const seasonContentSchema = z.object({
  id: z.enum(SEASON_IDS),
  number: z.number().int().min(0).max(4).nullable(),
  title: z.string().trim().min(3),
  technicalFocus: z.array(focusItemSchema).min(1),
  careerFocus: z.array(focusItemSchema),
  finale: z.string().trim().min(3),
  /** Where the season's content comes from: the report, the briefing, or a suggestion by the app. */
  origin: z.enum(SEASON_ORIGINS),
  variants: z.array(seasonVariantSchema).optional(),
});
/** A season as written in content/temporadas.yaml, before it is adapted to a person. */
export type SeasonContent = z.infer<typeof seasonContentSchema>;

/** A season adapted to one person: plain lines only. */
export interface SeasonMeta {
  id: SeasonId;
  number: number | null;
  title: string;
  technicalFocus: string[];
  careerFocus: string[];
  /** Lines written for this person from their priorities and interests. */
  personalFocus: Text[];
  finale: string;
  origin: SeasonOrigin;
}

export const seasonsFileSchema = z
  .array(seasonContentSchema)
  .refine((list) => SEASON_IDS.every((id) => list.some((s) => s.id === id)), {
    message: `The file must define every season: ${SEASON_IDS.join(', ')}.`,
  });

export const milestonesFileSchema = z
  .array(milestoneRuleSchema)
  .refine((list) => new Set(list.map((m) => m.id)).size === list.length, {
    message: 'Milestone ids must be unique.',
  });

// ---------------------------------------------------------------------------
// Decks for the Ensaios (docs/adr/0016)
// ---------------------------------------------------------------------------

/**
 * A text written in both languages. Cards are learning content, read and
 * reviewed hundreds of times, so they carry their own translation instead of
 * going through the interface dictionary.
 */
const bilingualOf = (max: number) => {
  const text = z.string().trim().min(1).max(max);
  // One plain string is the same text in both languages: an English sentence in an
  // English lesson, a command, a proper name.
  return z.union([
    text.transform((value) => ({ pt: value, en: value })),
    z.object({ pt: text, en: text }).strict(),
  ]);
};
export const bilingualSchema = bilingualOf(600);
export type Bilingual = z.infer<typeof bilingualSchema>;

export const DECK_TOPICS = [...FUNDAMENTAL_IDS, 'english'] as const;
export type DeckTopic = (typeof DECK_TOPICS)[number];

export const deckCardSchema = z
  .object({
    id: slugSchema,
    front: bilingualSchema,
    back: bilingualSchema,
    tags: z.array(slugSchema).max(6).default([]),
  })
  .strict();
export type DeckCard = z.infer<typeof deckCardSchema>;

export const deckSchema = z
  .object({
    id: slugSchema,
    name: bilingualSchema,
    description: bilingualSchema,
    topic: z.enum(DECK_TOPICS),
    /** A sample, before the full decks of Phase 3. */
    sample: z.boolean().default(false),
    when: whenSchema.optional(),
    cards: z.array(deckCardSchema).min(1),
  })
  .strict()
  .refine((deck) => new Set(deck.cards.map((c) => c.id)).size === deck.cards.length, {
    message: 'Card ids must be unique inside a deck.',
  });
export type Deck = z.infer<typeof deckSchema>;

export const decksFileSchema = z
  .array(deckSchema)
  .refine((list) => new Set(list.map((d) => d.id)).size === list.length, {
    message: 'Deck ids must be unique.',
  });

// ---------------------------------------------------------------------------
// Exercises and lessons (docs/adr/0020 and 0023)
// ---------------------------------------------------------------------------

/** Longer prose, for the content scene. */
const longBilingualSchema = bilingualOf(1500);

/** Code is the same in both languages. */
const codeSchema = z.string().min(1).max(2000);

/**
 * An option of a choice: prose (bilingual) or code. A wrong option always says
 * why it is wrong (briefing §7.1 E: feedback for every distractor).
 */
const choiceSchema = z
  .object({
    id: slugSchema,
    text: bilingualSchema.optional(),
    code: z.string().min(1).max(300).optional(),
    correct: z.boolean().default(false),
    feedback: bilingualSchema.optional(),
  })
  .strict()
  .refine((c) => (c.text === undefined) !== (c.code === undefined), {
    message: 'Cada alternativa tem texto ou código, não os dois.',
  })
  .refine((c) => c.correct || c.feedback !== undefined, {
    message: 'Toda alternativa errada precisa de feedback.',
  });

const choicesSchema = z
  .array(choiceSchema)
  .min(2)
  .max(6)
  .refine((list) => list.filter((c) => c.correct).length === 1, {
    message: 'Exatamente uma alternativa é a certa.',
  })
  .refine((list) => new Set(list.map((c) => c.id)).size === list.length, {
    message: 'Os ids das alternativas são únicos.',
  });

/** A side of a pair: prose or code. */
const pairSideSchema = z.union([
  z.object({ text: bilingualSchema }).strict(),
  z.object({ code: z.string().min(1).max(200) }).strict(),
]);

/** English to be read aloud by the browser's own voice (Web Speech API). */
const spokenSchema = z.string().trim().min(1).max(300);

const exerciseBase = {
  id: slugSchema,
  topic: z.enum(DECK_TOPICS),
  difficulty: z.number().int().min(1).max(5),
  prompt: bilingualSchema,
  /** Why the right answer is right: shown after every answer. */
  explanation: longBilingualSchema,
  tags: z.array(slugSchema).max(6).default([]),
};

/** A blank in code, written `[[1]]`, `[[2]]`… */
export const BLANK_PATTERN = /\[\[(\d+)\]\]/g;

export const exerciseSchema = z.discriminatedUnion('type', [
  z
    .object({
      ...exerciseBase,
      type: z.literal('multiple-choice'),
      /** English read aloud by the browser before the question ("listen and choose"). */
      audio: spokenSchema.optional(),
      options: choicesSchema,
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('predict-output'),
      code: codeSchema,
      options: choicesSchema,
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('true-false'),
      /** The prompt is the statement; `answer` says whether it is true. */
      answer: z.boolean(),
      /** Said when the true-or-false part is wrong. */
      wrongFeedback: bilingualSchema,
      /** Then: why. One justification is right. */
      justifications: choicesSchema,
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('fill-code'),
      code: codeSchema,
      blanks: z
        .array(
          z
            .object({
              id: z.string().regex(/^\d+$/),
              accept: z.array(z.string().min(1).max(120)).min(1).max(8),
              /** Common wrong answers and what to say about them. */
              near: z
                .array(z.object({ answer: z.string().min(1).max(120), feedback: bilingualSchema }))
                .max(6)
                .default([]),
            })
            .strict(),
        )
        .min(1)
        .max(6),
      /** Said for a wrong blank without a specific note. */
      wrongFeedback: bilingualSchema,
      caseSensitive: z.boolean().default(true),
      /** Plain sentences instead of code (English lessons): shown as text, not as code. */
      prose: z.boolean().default(false),
    })
    .strict()
    .refine(
      (e) => {
        const holes = [...e.code.matchAll(BLANK_PATTERN)].map((m) => m[1]).sort();
        return (
          holes.join() ===
          e.blanks
            .map((b) => b.id)
            .sort()
            .join()
        );
      },
      { message: 'Cada lacuna [[n]] do código precisa de um item em blanks, e vice-versa.' },
    ),
  z
    .object({
      ...exerciseBase,
      type: z.literal('parsons'),
      /** The lines in the right order; the player shuffles them. */
      lines: z.array(z.string().min(1).max(160)).min(3).max(12),
      wrongFeedback: bilingualSchema,
    })
    .strict()
    .refine((e) => new Set(e.lines).size === e.lines.length, {
      message: 'As linhas de um Parsons não podem se repetir.',
    }),
  z
    .object({
      ...exerciseBase,
      type: z.literal('match-pairs'),
      pairs: z
        .array(
          z
            .object({
              id: slugSchema,
              left: pairSideSchema,
              right: pairSideSchema,
              /** Said when this left side gets the wrong partner. */
              feedback: bilingualSchema,
            })
            .strict(),
        )
        .min(3)
        .max(6),
    })
    .strict()
    .refine((e) => new Set(e.pairs.map((p) => p.id)).size === e.pairs.length, {
      message: 'Os ids dos pares são únicos.',
    })
    .refine(
      (e) => {
        const rights = e.pairs.map((p) => JSON.stringify(p.right));
        return new Set(rights).size === rights.length;
      },
      { message: 'Dois pares não podem ter o mesmo lado direito: a escolha ficaria ambígua.' },
    ),
  z
    .object({
      ...exerciseBase,
      type: z.literal('find-bug'),
      code: codeSchema,
      /** 1-based line with the bug. */
      bugLine: z.number().int().min(1),
      /** The fixed line, shown with the explanation. */
      fix: z.string().min(1).max(200),
      /** Code "written by an AI" with a subtle error: the review the market wants from a junior. */
      aiGenerated: z.boolean().default(false),
      /** What to say about a specific wrong line ("3": …); others get `wrongFeedback`. */
      lineFeedback: z.record(z.string().regex(/^\d+$/), bilingualSchema).default({}),
      wrongFeedback: bilingualSchema,
    })
    .strict()
    .refine((e) => e.bugLine <= e.code.split('\n').length, {
      message: 'bugLine passa do fim do código.',
    }),
  z
    .object({
      ...exerciseBase,
      type: z.literal('type-command'),
      /** Shown before the input, like "bash" or "PowerShell". */
      shell: z.string().min(1).max(20),
      /** Accepted commands, compared after trimming and collapsing spaces. */
      accept: z.array(z.string().min(1).max(200)).min(1).max(8),
      near: z
        .array(z.object({ answer: z.string().min(1).max(200), feedback: bilingualSchema }))
        .max(6)
        .default([]),
      wrongFeedback: bilingualSchema,
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('open-answer'),
      modelAnswer: longBilingualSchema,
      /** The person checks each item their answer has (self-assessment by rubric). */
      rubric: z.array(bilingualSchema).min(2).max(5),
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('dictation'),
      /** Listen and write. Case and punctuation do not count. */
      audio: spokenSchema,
      /** Other ways to write the same thing ("I am" for "I'm"). */
      accept: z.array(spokenSchema).max(6).default([]),
      wrongFeedback: bilingualSchema,
    })
    .strict(),
  z
    .object({
      ...exerciseBase,
      type: z.literal('build-sentence'),
      /** The words in the right order; the player shuffles them with the extra ones. */
      words: z.array(z.string().trim().min(1).max(40)).min(3).max(14),
      /** Words that do not belong. */
      extra: z.array(z.string().trim().min(1).max(40)).max(4).default([]),
      /** Other right orders, as whole sentences made only of the words above. */
      accept: z.array(spokenSchema).max(4).default([]),
      wrongFeedback: bilingualSchema,
    })
    .strict(),
]);
export type Exercise = z.infer<typeof exerciseSchema>;

export const exercisesFileSchema = z
  .array(exerciseSchema)
  .refine((list) => new Set(list.map((e) => e.id)).size === list.length, {
    message: 'Os ids dos exercícios são únicos.',
  });

/**
 * A piece of the reading. Texts take a small markup: `code` and **bold**
 * (client/src/features/study/RichText.tsx), never HTML.
 */
const contentBlockSchema = z.union([
  z.object({ heading: bilingualSchema }).strict(),
  z.object({ text: longBilingualSchema }).strict(),
  z
    .object({ list: z.array(bilingualSchema).min(2).max(10), ordered: z.boolean().default(false) })
    .strict(),
  z
    .object({
      code: codeSchema,
      lang: z.string().min(1).max(20).optional(),
      caption: bilingualSchema.optional(),
    })
    .strict(),
  z.object({ tip: longBilingualSchema }).strict(),
  z.object({ warning: longBilingualSchema }).strict(),
  z
    .object({
      table: z
        .object({
          head: z.array(bilingualSchema).min(2).max(5),
          rows: z.array(z.array(bilingualSchema).min(2).max(5)).min(1).max(12),
        })
        .strict()
        .refine((t) => t.rows.every((row) => row.length === t.head.length), {
          message: 'Toda linha da tabela tem o mesmo número de colunas do cabeçalho.',
        }),
    })
    .strict(),
  /** A question in the middle of the reading: recalling right away helps it stick. */
  z.object({ check: exerciseSchema }).strict(),
  /** English lessons: a conversation, line by line, with audio and translation. */
  z
    .object({
      dialogue: z
        .object({
          title: bilingualSchema,
          lines: z
            .array(
              z
                .object({
                  who: z.string().trim().min(1).max(30),
                  en: spokenSchema,
                  pt: spokenSchema,
                })
                .strict(),
            )
            .min(2)
            .max(16),
        })
        .strict(),
    })
    .strict(),
  /** English lessons: words with their meaning and an example, both with audio. */
  z
    .object({
      vocab: z
        .array(
          z
            .object({
              term: z.string().trim().min(1).max(80),
              pt: z.string().trim().min(1).max(160),
              example: spokenSchema,
              examplePt: spokenSchema,
            })
            .strict(),
        )
        .min(2)
        .max(14),
    })
    .strict(),
]);
export type ContentBlock = z.infer<typeof contentBlockSchema>;

/**
 * A lesson (docs/adr/0023): the reading, with questions in the middle, then the
 * practice and what to take with you. Lessons of a topic have a suggested order
 * (the order in the file), and none of them is ever locked.
 */
export const lessonSchema = z
  .object({
    id: slugSchema,
    topic: z.enum(DECK_TOPICS),
    /** How advanced it is, 1 to 5: a placement result above it lets the person skip it. */
    level: z.number().int().min(1).max(5),
    /** The part of the topic it belongs to, shown as a heading in the topic page. */
    group: bilingualSchema,
    title: bilingualSchema,
    /** One sentence for the list of lessons. */
    summary: bilingualSchema,
    /** Each starts with an observable verb (identificar, explicar, executar…). */
    objectives: z.array(bilingualSchema).min(2).max(4),
    /** Why it matters, with a situation the person can picture. */
    intro: longBilingualSchema,
    content: z.array(contentBlockSchema).min(4).max(40),
    practice: z.array(exerciseSchema).min(6).max(16),
    takeaways: z.array(bilingualSchema).min(3).max(6),
  })
  .strict();
export type Lesson = z.infer<typeof lessonSchema>;

export const lessonsFileSchema = z.array(lessonSchema).min(1);

/** Every exercise of a lesson: the questions of the reading, then the practice. */
export function lessonExercises(lesson: Lesson): Exercise[] {
  return [
    ...lesson.content.flatMap((block) => ('check' in block ? [block.check] : [])),
    ...lesson.practice,
  ];
}

/**
 * A YouTube video that explains a topic (content/videos.yaml). Each one was
 * opened and checked on `verifiedOn`: title, channel and length come from YouTube.
 */
export const videoSchema = z
  .object({
    /** The YouTube id, as in youtube.com/watch?v=… */
    id: z.string().regex(/^[\w-]{11}$/),
    topic: z.enum(DECK_TOPICS),
    /** The lessons it goes with; empty shows it only in the topic page. */
    lessons: z.array(slugSchema).max(6).default([]),
    title: z.string().trim().min(1).max(200),
    channel: z.string().trim().min(1).max(100),
    minutes: z.number().int().min(1).max(900),
    /** The language spoken. */
    language: z.enum(['pt', 'en']),
    /** Whether YouTube lets other pages play it. */
    embeddable: z.boolean(),
    verifiedOn: isoDateSchema,
    /** Why it is worth watching, and which part when it is long. */
    why: bilingualSchema,
  })
  .strict();
export type Video = z.infer<typeof videoSchema>;

export const videosFileSchema = z
  .array(videoSchema)
  .refine((list) => new Set(list.map((v) => v.id)).size === list.length, {
    message: 'Os ids dos vídeos são únicos.',
  });

const repeated = (ids: readonly string[]) => [
  ...new Set(ids.filter((id, i) => ids.indexOf(id) !== i)),
];

/** Checks what the schemas cannot see alone: ids across files and the lessons a video names. */
export function crossCheckLessons(
  lessons: readonly Lesson[],
  bank: readonly Exercise[],
  videos: readonly Video[],
): string[] {
  const problems: string[] = [];
  for (const id of repeated(lessons.map((l) => l.id))) {
    problems.push(`licoes › a lição "${id}" aparece mais de uma vez.`);
  }
  for (const id of repeated([...bank, ...lessons.flatMap(lessonExercises)].map((e) => e.id))) {
    problems.push(`licoes › o exercício "${id}" aparece mais de uma vez.`);
  }
  const known = new Set(lessons.map((l) => l.id));
  for (const video of videos) {
    for (const ref of video.lessons) {
      if (!known.has(ref)) problems.push(`videos.yaml › ${video.id}: a lição "${ref}" não existe.`);
    }
  }
  return problems;
}
