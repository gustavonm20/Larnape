/**
 * Validation for the profile forms (onboarding and Configurações). The rules
 * live in the shared schema, so the server checks exactly the same things.
 */
import {
  profileBaseSchema,
  profileRules,
  settingsSchema,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';
import { msg } from '../../i18n/index.tsx';

/** Field path (like "course" or "english.reading") → message. */
export type FieldErrors = Partial<Record<string, string>>;

export const FIELD_LABELS: Record<string, string> = {
  displayName: msg('Como você quer ser chamado'),
  studyStatus: msg('Você estuda hoje?'),
  course: msg('Curso'),
  semester: msg('Semestre'),
  classGroup: msg('Turma'),
  graduationMonth: msg('Formatura prevista'),
  workStatus: msg('E o trabalho?'),
  workArea: msg('Área'),
  workRole: msg('Cargo ou função'),
  workTeam: msg('Equipe'),
  workTasks: msg('Tarefas'),
  workModel: msg('Modelo de trabalho'),
  workHoursPerWeek: msg('Horas por semana'),
  internshipStart: msg('Início do estágio'),
  mainGoal: msg('Objetivo principal'),
  targetDate: msg('Data da meta'),
  interests: msg('Interesses'),
  otherTheme: msg('Seu tema'),
  experience: msg('Experiência'),
  skills: msg('Nível nos fundamentos'),
  studyHoursPerWeek: msg('Horas de estudo por semana'),
  preferredDays: msg('Dias de estudo'),
  preferredTime: msg('Horário preferido'),
  english: msg('Inglês'),
  learning: msg('Como você aprende'),
  support: msg('O que ajuda você'),
  supportNote: msg('Algo mais'),
  goals: msg('Também quero'),
  goalsNote: msg('Observações'),
  unpluggedWeekday: msg('Dia da sessão desplugada'),
  restWeekdays: msg('Folga planejada'),
  examPeriods: msg('Períodos de prova'),
  dayRolloverHour: msg('Virada do dia'),
  episodeMinutes: msg('Meta de estudo por dia'),
  rhythm: msg('Ritmo semanal'),
};

/** Which profile fields each part of the form edits. */
export const PROFILE_SECTIONS = {
  identity: [
    'displayName',
    'studyStatus',
    'course',
    'semester',
    'classGroup',
    'graduationMonth',
    'workStatus',
    'workArea',
    'workRole',
    'workTeam',
    'workTasks',
    'workModel',
    'workHoursPerWeek',
    'internshipStart',
  ],
  direction: ['mainGoal', 'targetDate', 'interests', 'otherTheme', 'goals', 'goalsNote'],
  start: ['experience', 'skills', 'english'],
  way: ['learning', 'support', 'supportNote'],
  study: ['studyHoursPerWeek', 'preferredDays', 'preferredTime'],
} as const satisfies Record<string, ReadonlyArray<keyof Profile>>;

export type ProfileSection = keyof typeof PROFILE_SECTIONS;
export const ALL_SECTIONS = Object.keys(PROFILE_SECTIONS) as ProfileSection[];

function toErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'form';
    errors[key] ??= issue.message;
  }
  return errors;
}

/**
 * Errors for the given sections only, so a step does not complain about the
 * next one. The shape and the situation rules are checked separately, so a
 * situation rule still shows up while another field is incomplete.
 */
export function validateProfile(
  profile: Profile,
  sections: readonly ProfileSection[] = ALL_SECTIONS,
): FieldErrors {
  const fields = new Set<string>(sections.flatMap((s) => PROFILE_SECTIONS[s]));
  const shape = profileBaseSchema.safeParse(profile);
  const issues = [...(shape.success ? [] : shape.error.issues), ...profileRules(profile)];
  return toErrors(issues.filter((i) => fields.has(String(i.path[0]))));
}

export function validateSettings(settings: Settings): FieldErrors {
  const result = settingsSchema.safeParse(settings);
  return result.success ? {} : toErrors(result.error.issues);
}

/** Label for an error key, for the summary at the top of a form. */
export function errorLabel(key: string): string {
  const [first] = key.split('.');
  return FIELD_LABELS[key] ?? FIELD_LABELS[first ?? ''] ?? key;
}
