/**
 * Fixed vocabulary of the app: weekdays, color series, the 10 fundamentals and
 * the daily study focuses. Labels are in Brazilian Portuguese because they show
 * up in the interface; identifiers stay in English.
 */
import type { Weekday } from './calendar.ts';

export const WEEKDAYS: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];

export const WEEKDAY_LABELS: Record<Weekday, { short: string; long: string }> = {
  1: { short: 'seg', long: 'segunda-feira' },
  2: { short: 'ter', long: 'terça-feira' },
  3: { short: 'qua', long: 'quarta-feira' },
  4: { short: 'qui', long: 'quinta-feira' },
  5: { short: 'sex', long: 'sexta-feira' },
  6: { short: 'sáb', long: 'sábado' },
  7: { short: 'dom', long: 'domingo' },
};

/** Color families used by covers, badges and charts (see docs/plano-fase-0.md §4). */
export const SERIES = [
  'data',
  'code',
  'tools',
  'systems',
  'cloud',
  'security',
  'languages',
  'career',
] as const;
export type Series = (typeof SERIES)[number];

export const SERIES_LABELS: Record<Series, string> = {
  data: 'Dados',
  code: 'Código',
  tools: 'Ferramentas',
  systems: 'Sistemas',
  cloud: 'Nuvem',
  security: 'Segurança',
  languages: 'Idiomas',
  career: 'Carreira',
};

/** The 10 fundamentals, in the order of the career report's table. */
export const FUNDAMENTAL_IDS = [
  'sql',
  'python',
  'git',
  'linux',
  'cloud',
  'http',
  'docker-cicd',
  'networking',
  'security',
  'testing',
] as const;
export type FundamentalId = (typeof FUNDAMENTAL_IDS)[number];

export interface Fundamental {
  id: FundamentalId;
  label: string;
  series: Series;
  /** Content depends on the "relatório anterior", which is not available yet. */
  awaitingPreviousReport?: boolean;
}

export const FUNDAMENTALS: readonly Fundamental[] = [
  { id: 'sql', label: 'SQL e modelagem de dados', series: 'data' },
  { id: 'python', label: 'Python em profundidade', series: 'code' },
  { id: 'git', label: 'Git e GitHub', series: 'tools' },
  { id: 'linux', label: 'Linux, terminal e shell', series: 'systems' },
  { id: 'cloud', label: 'Cloud (Azure e AWS)', series: 'cloud', awaitingPreviousReport: true },
  { id: 'http', label: 'HTTP, APIs e REST', series: 'cloud' },
  { id: 'docker-cicd', label: 'Docker e CI/CD', series: 'tools' },
  { id: 'networking', label: 'Redes (TCP/IP, DNS, sub-redes)', series: 'systems' },
  { id: 'security', label: 'Segurança básica', series: 'security' },
  { id: 'testing', label: 'Testes, algoritmos e lógica', series: 'code' },
];

export function fundamentalById(id: FundamentalId): Fundamental {
  return FUNDAMENTALS.find((f) => f.id === id)!;
}

/**
 * Career areas, used both for "where you work" and "what interests you".
 * "other" lets anyone bring a theme the catalog does not cover yet.
 */
export const AREAS = [
  'helpdesk',
  'infrastructure',
  'networking',
  'cloud',
  'development',
  'data',
  'security',
  'qa',
  'ai',
  'erp',
  'other',
] as const;
export type Area = (typeof AREAS)[number];

export const AREA_LABELS: Record<Area, string> = {
  helpdesk: 'HelpDesk e suporte',
  infrastructure: 'Infraestrutura',
  networking: 'Redes',
  cloud: 'Cloud',
  development: 'Desenvolvimento',
  data: 'Dados e BI',
  security: 'Segurança',
  qa: 'Testes e qualidade (QA)',
  ai: 'IA aplicada',
  erp: 'ERP e SAP',
  other: 'Outro tema',
};

/**
 * How much each fundamental matters for each area, from 0 to 3.
 * This is a suggestion of the app (not data from the career report): it only
 * orders what to study first, and every person can change the result.
 */
export const AREA_FUNDAMENTALS: Record<Area, Partial<Record<FundamentalId, 1 | 2 | 3>>> = {
  helpdesk: { networking: 3, linux: 3, security: 2, git: 1, sql: 1, cloud: 1 },
  infrastructure: { linux: 3, networking: 3, cloud: 2, 'docker-cicd': 2, security: 2, git: 2 },
  networking: { networking: 3, linux: 2, security: 2, cloud: 1 },
  cloud: { cloud: 3, linux: 3, 'docker-cicd': 3, networking: 2, http: 2, git: 2, security: 2 },
  development: { python: 3, git: 3, http: 3, testing: 3, sql: 2, 'docker-cicd': 2, linux: 1 },
  data: { sql: 3, python: 3, git: 2, testing: 1, cloud: 1 },
  security: { security: 3, networking: 3, linux: 3, http: 2, python: 1, cloud: 1 },
  qa: { testing: 3, python: 2, http: 2, git: 2, sql: 1 },
  ai: { python: 3, sql: 2, http: 2, git: 2, testing: 1, cloud: 1 },
  erp: { sql: 3, http: 1, testing: 1, networking: 1 },
  other: {},
};

/** The career report ranks SQL and Python first among the 10 fundamentals. */
export const REPORT_TOP_FUNDAMENTALS: readonly FundamentalId[] = ['sql', 'python'];

/**
 * What a weekday is for in the weekly rhythm. The first four are the briefing's
 * original focuses (kept so older settings stay valid); the rest come from the
 * fundamentals, so the rhythm can follow anyone's priorities.
 */
export const STUDY_FOCUSES = [
  'python-cs50',
  'sql',
  'cs50-python',
  'git-linux',
  'python',
  'git',
  'linux',
  'cloud',
  'http',
  'docker-cicd',
  'networking',
  'security',
  'testing',
  'english',
  'own-theme',
  'review',
  'special',
  'rest',
] as const;
export type StudyFocus = (typeof STUDY_FOCUSES)[number];

export const STUDY_FOCUS_LABELS: Record<StudyFocus, string> = {
  'python-cs50': 'Python e CS50',
  sql: 'SQL e modelagem de dados',
  'cs50-python': 'CS50 e Python',
  'git-linux': 'Git, Linux, PowerShell e redes',
  python: 'Python',
  git: 'Git e GitHub',
  linux: 'Linux, terminal e shell',
  cloud: 'Cloud',
  http: 'HTTP, APIs e REST',
  'docker-cicd': 'Docker e CI/CD',
  networking: 'Redes',
  security: 'Segurança básica',
  testing: 'Testes, algoritmos e lógica',
  english: 'Inglês',
  'own-theme': 'Seu tema de estudo',
  review: 'Revisão intercalada',
  special: 'Episódio especial (projeto)',
  rest: 'Folga planejada',
};

/** The strip color of each focus of the rhythm (null: a plain strip). */
export const FOCUS_SERIES: Record<StudyFocus, Series | null> = {
  'python-cs50': 'code',
  'cs50-python': 'code',
  sql: 'data',
  'git-linux': 'tools',
  python: 'code',
  git: 'tools',
  linux: 'systems',
  cloud: 'cloud',
  http: 'cloud',
  'docker-cicd': 'tools',
  networking: 'systems',
  security: 'security',
  testing: 'code',
  english: 'languages',
  'own-theme': 'career',
  review: null,
  special: 'career',
  rest: null,
};

export type WeekdayKey = `${Weekday}`;
export type Rhythm = Record<WeekdayKey, StudyFocus>;

/** Default rhythm from the briefing, with PowerShell and networking on Thursdays (HelpDesk/Infra). */
export const DEFAULT_RHYTHM: Rhythm = {
  '1': 'python-cs50',
  '2': 'sql',
  '3': 'cs50-python',
  '4': 'git-linux',
  '5': 'review',
  '6': 'special',
  '7': 'rest',
};
