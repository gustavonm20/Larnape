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

export interface Fundamental {
  id: string;
  label: string;
  series: Series;
  /** Content depends on the "relatório anterior", which is not available yet. */
  awaitingPreviousReport?: boolean;
}

/** The 10 fundamentals, in the order of the career report's table. */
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

/** What a weekday is for, in the default weekly rhythm. */
export const STUDY_FOCUSES = [
  'python-cs50',
  'sql',
  'cs50-python',
  'git-linux',
  'review',
  'special',
  'rest',
] as const;
export type StudyFocus = (typeof STUDY_FOCUSES)[number];

export const STUDY_FOCUS_LABELS: Record<StudyFocus, string> = {
  'python-cs50': 'Python e CS50',
  sql: 'SQL',
  'cs50-python': 'CS50 e Python',
  'git-linux': 'Git, Linux, PowerShell e redes',
  review: 'Revisão intercalada',
  special: 'Episódio especial (projeto)',
  rest: 'Folga planejada',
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
