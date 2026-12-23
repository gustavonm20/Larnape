/**
 * The whole app must work in English (docs/adr/0014): every Portuguese key the
 * interface can show needs an entry in en.ts. The keys come from:
 * - t('...'), msg('...') and usePageTitle('...') in the client;
 * - the label maps of the domain (areas, goals, levels, weekdays...);
 * - the validation messages of the schemas and the error messages of the API;
 * - the texts the plan builds for each person (notes, reasons, season lines);
 * - every text of content/*.yaml.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { EN } from './en.ts';
import { loadContent, type Content } from '../../../server/content/load.ts';
import { INTERN_PROFILE, SWITCHER_PROFILE, THEME_PROFILE } from '../../../server/test-helpers.ts';
import * as catalog from '../../../shared/domain/catalog.ts';
import { generateMilestones, planSeasons } from '../../../shared/domain/plan.ts';
import { LEVELS } from '../../../shared/domain/xp.ts';
import type { Text, TextParam } from '../../../shared/i18n/text.ts';
import * as profile from '../../../shared/schemas/profile.ts';

const root = fileURLToPath(new URL('../../../', import.meta.url));

function files(dir: string, test: (name: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, test);
    return test(name) ? [path] : [];
  });
}

const unescape = (value: string) => value.replace(/\\'/g, "'").replace(/\\\\/g, '\\');

/** Keys in t('...'), msg('...') and usePageTitle('...') calls, also across lines. */
function clientKeys(): Set<string> {
  const keys = new Set<string>();
  const sources = files(
    join(root, 'client/src'),
    (name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !/^en(-\w+)?\.ts$/.test(name),
  );
  const call = /\b(?:t|msg|usePageTitle)\(\s*'((?:[^'\\]|\\.)*)'/g;
  for (const file of sources) {
    // Comments may quote a call (like this one: t('...')), so they are left out.
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const match of code.matchAll(call)) keys.add(unescape(match[1]!));
  }
  return keys;
}

/** Validation messages and API errors: quoted Portuguese sentences in those files. */
function sentenceKeys(paths: string[]): Set<string> {
  const keys = new Set<string>();
  // A Portuguese sentence: starts with a capital letter and has a space.
  const sentence = /'([A-ZÀ-Ú][^'\\\n]*\s[^'\\\n]*)'/g;
  for (const path of paths) {
    for (const match of readFileSync(join(root, path), 'utf8').matchAll(sentence)) {
      // SQL commands ("PRAGMA foreign_keys = ON") start with an all-caps word: not sentences.
      if (/^[A-Z]{2,}\b/.test(match[1]!)) continue;
      keys.add(match[1]!);
    }
  }
  return keys;
}

function labelKeys(): Set<string> {
  const keys = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value === 'string') keys.add(value);
    else if (value && typeof value === 'object') Object.values(value).forEach(add);
  };
  add(catalog.AREA_LABELS);
  add(catalog.SERIES_LABELS);
  add(catalog.STUDY_FOCUS_LABELS);
  add(catalog.WEEKDAY_LABELS);
  catalog.FUNDAMENTALS.forEach((f) => keys.add(f.label));
  LEVELS.forEach((level) => keys.add(level.name));
  for (const map of [
    profile.STUDY_STATUS_LABELS,
    profile.WORK_STATUS_LABELS,
    profile.MAIN_GOAL_LABELS,
    profile.GOAL_LABELS,
    profile.EXPERIENCE_LABELS,
    profile.SKILL_LEVEL_LABELS,
    profile.LEARNING_PREF_LABELS,
    profile.SUPPORT_NEED_LABELS,
    profile.WORK_MODEL_LABELS,
    profile.STUDY_TIME_LABELS,
    profile.TEXT_SIZE_LABELS,
  ]) {
    add(map);
  }
  return keys;
}

function contentKeys(content: Content): Set<string> {
  const keys = new Set<string>();
  const add = (value: string | undefined) => value && keys.add(value);
  for (const season of content.seasons) {
    add(season.title);
    add(season.finale);
    for (const item of [...season.technicalFocus, ...season.careerFocus]) {
      add(typeof item === 'string' ? item : item.text);
    }
    for (const variant of season.variants ?? []) {
      add(variant.title);
      add(variant.finale);
    }
  }
  for (const rule of content.milestoneRules) {
    add(rule.title);
    add(rule.description);
    add(rule.source);
    add(rule.caveat);
  }
  return keys;
}

/** Every key inside the texts the plan builds, for several kinds of people. */
function domainKeys(content: Content): Set<string> {
  const keys = new Set<string>();
  const walk = (value: Text | TextParam) => {
    if (typeof value !== 'object') return;
    if ('list' in value) return value.list.forEach(walk);
    keys.add(value.key);
    Object.values(value.params ?? {}).forEach(walk);
  };
  const people = [
    INTERN_PROFILE,
    SWITCHER_PROFILE,
    THEME_PROFILE,
    { ...SWITCHER_PROFILE, mainGoal: 'certification' as const, skills: { sql: 3 as const } },
    { ...INTERN_PROFILE, graduationMonth: '2028-06' },
    { ...INTERN_PROFILE, graduationMonth: '2027-01' },
    { ...SWITCHER_PROFILE, targetDate: '2029-03-31' },
  ];
  for (const today of ['2026-12-11', '2027-01-10', '2028-03-10']) {
    for (const person of people) {
      const input = { today, profile: person };
      const plan = planSeasons(content.seasons, input);
      plan.notes.forEach((note) => walk(note.text));
      plan.priorities.forEach((p) => p.reasons.forEach(walk));
      plan.seasons.forEach((s) => s.personalFocus.forEach(walk));
      generateMilestones(content.milestoneRules, input, plan);
    }
  }
  return keys;
}

let content: Content;
beforeAll(async () => {
  content = await loadContent(join(root, 'content'));
});

const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('English dictionary', () => {
  it('covers every text the app can show', () => {
    const needed = new Set<string>([
      ...clientKeys(),
      ...labelKeys(),
      ...sentenceKeys([
        'shared/schemas/profile.ts',
        'shared/schemas/common.ts',
        'shared/schemas/api.ts',
        'server/api.ts',
        'server/services/backup.ts',
        'server/services/progress.ts',
        'server/services/review.ts',
        'shared/schemas/review.ts',
      ]),
      ...contentKeys(content),
      ...domainKeys(content),
    ]);
    const missing = [...needed].filter((key) => !(key in EN)).sort();
    // LARNAPE_I18N_DUMP=<file> writes the missing keys as JSON, to fill en.ts.
    const dump = process.env.LARNAPE_I18N_DUMP;
    if (dump) writeFileSync(dump, JSON.stringify(missing, null, 1), 'utf8');
    expect(missing, `Faltam ${missing.length} traduções:\n${missing.join('\n')}`).toEqual([]);
  });

  it('keeps the same {placeholders} as the Portuguese key', () => {
    const wrong = Object.entries(EN)
      .filter(([key, value]) => placeholders(key).join() !== placeholders(value).join())
      .map(([key]) => key);
    expect(wrong).toEqual([]);
  });

  it('has no empty translation', () => {
    expect(Object.entries(EN).filter(([, value]) => value.trim() === '')).toEqual([]);
  });
});
