/**
 * Loads and validates the files in content/. Used by the server at startup and by
 * `npm run content:validate`, so a schema error stops both (docs/adr/0004).
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import {
  crossCheckLessons,
  decksFileSchema,
  exercisesFileSchema,
  lessonExercises,
  lessonsFileSchema,
  milestonesFileSchema,
  seasonsFileSchema,
  videosFileSchema,
  type Deck,
  type Exercise,
  type Lesson,
  type MilestoneRule,
  type SeasonContent,
  type Video,
} from '../../shared/schemas/content.ts';

export interface Content {
  seasons: SeasonContent[];
  milestoneRules: MilestoneRule[];
  decks: Deck[];
  /** Every exercise there is: the loose bank and the ones inside the lessons. */
  exercises: Exercise[];
  /** In the suggested order of each topic (the order in its file). */
  lessons: Lesson[];
  videos: Video[];
}

export class ContentError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Invalid content:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.problems = problems;
  }
}

async function loadYaml<T>(
  dir: string,
  file: string,
  schema: z.ZodType<T>,
  problems: string[],
  prepare: (raw: unknown) => unknown = (raw) => raw,
): Promise<T | undefined> {
  let raw: unknown;
  try {
    raw = parse(await readFile(join(dir, file), 'utf8'));
  } catch (error) {
    problems.push(`${file}: ${(error as Error).message}`);
    return undefined;
  }
  const result = schema.safeParse(prepare(raw));
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push(`${file} › ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return undefined;
  }
  return result.data;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** An exercise written inside a lesson is about the lesson's topic, so the file does not repeat it. */
function withTopic(raw: unknown): unknown {
  if (!Array.isArray(raw)) return raw;
  return raw.map((lesson: unknown) => {
    if (!isObject(lesson)) return lesson;
    const fill = (exercise: unknown) =>
      isObject(exercise) ? { topic: lesson.topic, ...exercise } : exercise;
    return {
      ...lesson,
      ...(Array.isArray(lesson.practice) ? { practice: lesson.practice.map(fill) } : {}),
      ...(Array.isArray(lesson.content)
        ? {
            content: lesson.content.map((block: unknown) =>
              isObject(block) && 'check' in block ? { ...block, check: fill(block.check) } : block,
            ),
          }
        : {}),
    };
  });
}

/** One file per topic in content/licoes/, read in alphabetical order. */
async function loadLessons(dir: string, problems: string[]): Promise<Lesson[]> {
  const files = (await readdir(join(dir, 'licoes'))).filter((f) => f.endsWith('.yaml')).sort();
  const lists = await Promise.all(
    files.map((file) =>
      loadYaml(dir, join('licoes', file), lessonsFileSchema, problems, withTopic),
    ),
  );
  return lists.flatMap((list) => list ?? []);
}

export async function loadContent(dir: string): Promise<Content> {
  const problems: string[] = [];
  const seasons = await loadYaml(dir, 'temporadas.yaml', seasonsFileSchema, problems);
  const milestoneRules = await loadYaml(dir, 'marcos.yaml', milestonesFileSchema, problems);
  const decks = await loadYaml(dir, 'baralhos.yaml', decksFileSchema, problems);
  const bank = await loadYaml(dir, 'exercicios.yaml', exercisesFileSchema, problems);
  const videos = await loadYaml(dir, 'videos.yaml', videosFileSchema, problems);
  const lessons = await loadLessons(dir, problems);
  if (bank && videos) problems.push(...crossCheckLessons(lessons, bank, videos));
  if (problems.length > 0 || !seasons || !milestoneRules || !decks || !bank || !videos) {
    throw new ContentError(problems);
  }
  return {
    seasons,
    milestoneRules,
    decks,
    exercises: [...bank, ...lessons.flatMap(lessonExercises)],
    lessons,
    videos,
  };
}
