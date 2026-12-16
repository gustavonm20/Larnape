/** Helpers shared by the server and domain tests. Not used at runtime. */
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { loadContent } from './content/load.ts';
import { openDatabase, runMigrations, type Database } from './db/database.ts';
import { PERSON_HEADER } from '../shared/schemas/api.ts';
import { DEFAULT_SETTINGS, type OnboardingInput, type Profile } from '../shared/schemas/profile.ts';

export const CONTENT_DIR = fileURLToPath(new URL('../content/', import.meta.url));

/** 12:00 in São Paulo on 2026-12-11. */
export const FIXED_NOW = new Date('2026-12-11T15:00:00Z');

export function freshDatabase(): Database {
  const database = openDatabase(':memory:');
  runMigrations(database.sqlite);
  return database;
}

/** `now` may be a function, so a test can move the clock between calls. */
export async function testApp(database = freshDatabase(), now: Date | (() => Date) = FIXED_NOW) {
  const content = await loadContent(CONTENT_DIR);
  const clock = typeof now === 'function' ? now : () => now;
  const app = createApp({ database, content, clock });
  /** Calls the API; `person` goes in the X-Larnape-Person header. */
  const call = async (method: string, path: string, body?: unknown, person?: number) => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (person !== undefined) headers[PERSON_HEADER] = String(person);
    const response = await app.request(path, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    const isJson = response.headers.get('Content-Type')?.includes('json') ?? false;
    return {
      status: response.status,
      headers: response.headers,
      json: text && isJson ? JSON.parse(text) : null,
      text,
    };
  };
  return { app, database, call };
}

/** The Phase 0 profile: ADS student, HelpDesk intern in an Infra team. */
export const INTERN_PROFILE: Profile = {
  version: 2,
  displayName: 'Gus',
  studyStatus: 'higher-ed',
  course: 'Análise e Desenvolvimento de Sistemas',
  semester: 4,
  classGroup: '4/MA',
  graduationMonth: '2027-12',
  workStatus: 'internship',
  workArea: 'helpdesk',
  workRole: '',
  workTeam: 'Infra',
  workTasks:
    'Atendimento de chamados, configuração de estações e apoio à equipe de infraestrutura.',
  workModel: 'hybrid',
  workHoursPerWeek: 30,
  internshipStart: '2026-08-01',
  mainGoal: 'get-hired',
  targetDate: null,
  interests: ['helpdesk', 'infrastructure'],
  otherTheme: '',
  experience: 'basics',
  skills: { networking: 1, linux: 1, python: 0 },
  studyHoursPerWeek: 7,
  preferredDays: [1, 2, 3, 4, 5, 6],
  preferredTime: 'evening',
  english: { reading: 3, listening: 2, speaking: 1, writing: 2 },
  learning: ['hands-on'],
  support: [],
  supportNote: '',
  goals: ['portfolio', 'english'],
  goalsNote: '',
};

/** Someone changing careers: works in another area, no college, a target date. */
export const SWITCHER_PROFILE: Profile = {
  ...INTERN_PROFILE,
  displayName: 'Ana',
  studyStatus: 'self-taught',
  course: '',
  semester: null,
  classGroup: '',
  graduationMonth: null,
  workStatus: 'job-other',
  workArea: null,
  workRole: 'Vendedora',
  workTeam: '',
  workTasks: '',
  workModel: 'onsite',
  workHoursPerWeek: 44,
  internshipStart: null,
  mainGoal: 'switch-career',
  targetDate: '2027-09-30',
  interests: ['data'],
  experience: 'beginner',
  skills: {},
  goals: ['portfolio'],
};

/** Someone whose theme is outside the catalog. */
export const THEME_PROFILE: Profile = {
  ...SWITCHER_PROFILE,
  displayName: 'Bia',
  workStatus: 'none',
  workRole: '',
  workModel: null,
  workHoursPerWeek: null,
  mainGoal: 'learn',
  targetDate: null,
  interests: ['other'],
  otherTheme: 'design de interfaces',
  goals: [],
};

export const SAMPLE_ONBOARDING: OnboardingInput = {
  profile: INTERN_PROFILE,
  settings: DEFAULT_SETTINGS,
};
