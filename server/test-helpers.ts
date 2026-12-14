/** Helpers shared by the server tests. Not used at runtime. */
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { loadContent } from './content/load.ts';
import { openDatabase, runMigrations, type Database } from './db/database.ts';
import { DEFAULT_SETTINGS, type OnboardingInput } from '../shared/schemas/profile.ts';

export const CONTENT_DIR = fileURLToPath(new URL('../content/', import.meta.url));

/** 12:00 in São Paulo on 2026-12-11. */
export const FIXED_NOW = new Date('2026-12-11T15:00:00Z');

export function freshDatabase(): Database {
  const database = openDatabase(':memory:');
  runMigrations(database.sqlite);
  return database;
}

export async function testApp(database = freshDatabase(), now = FIXED_NOW) {
  const content = await loadContent(CONTENT_DIR);
  const app = createApp({ database, content, clock: () => now });
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await app.request(path, {
      method,
      ...(body !== undefined
        ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }
        : {}),
    });
    const text = await response.text();
    return {
      status: response.status,
      headers: response.headers,
      json: text ? JSON.parse(text) : null,
    };
  };
  return { app, database, call };
}

export const SAMPLE_ONBOARDING: OnboardingInput = {
  profile: {
    displayName: '',
    course: 'Análise e Desenvolvimento de Sistemas',
    semester: 4,
    classGroup: '4/MA',
    graduationMonth: '2027-12',
    internshipStart: '2026-08-01',
    internshipArea: 'helpdesk',
    internshipTeam: 'Infra',
    internshipTasks:
      'Atendimento de chamados, configuração de estações e apoio à equipe de infraestrutura.',
    workModel: 'hybrid',
    internshipHoursPerWeek: 30,
    studyHoursPerWeek: 7,
    preferredDays: [1, 2, 3, 4, 5, 6],
    preferredTime: 'evening',
    english: { reading: 3, listening: 2, speaking: 1, writing: 2 },
    goals: ['conversion', 'portfolio', 'english'],
    goalsNote: '',
  },
  settings: DEFAULT_SETTINGS,
};
