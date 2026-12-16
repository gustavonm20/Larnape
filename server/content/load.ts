/**
 * Loads and validates the files in content/. Used by the server at startup and by
 * `npm run content:validate`, so a schema error stops both (docs/adr/0004).
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { z } from 'zod';
import {
  decksFileSchema,
  milestonesFileSchema,
  seasonsFileSchema,
  type Deck,
  type MilestoneRule,
  type SeasonContent,
} from '../../shared/schemas/content.ts';

export interface Content {
  seasons: SeasonContent[];
  milestoneRules: MilestoneRule[];
  decks: Deck[];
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
): Promise<T | undefined> {
  let raw: unknown;
  try {
    raw = parse(await readFile(join(dir, file), 'utf8'));
  } catch (error) {
    problems.push(`${file}: ${(error as Error).message}`);
    return undefined;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push(`${file} › ${issue.path.join('.') || '(raiz)'}: ${issue.message}`);
    }
    return undefined;
  }
  return result.data;
}

export async function loadContent(dir: string): Promise<Content> {
  const problems: string[] = [];
  const seasons = await loadYaml(dir, 'temporadas.yaml', seasonsFileSchema, problems);
  const milestoneRules = await loadYaml(dir, 'marcos.yaml', milestonesFileSchema, problems);
  const decks = await loadYaml(dir, 'baralhos.yaml', decksFileSchema, problems);
  if (problems.length > 0 || !seasons || !milestoneRules || !decks) {
    throw new ContentError(problems);
  }
  return { seasons, milestoneRules, decks };
}
