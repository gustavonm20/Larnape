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

/** Field path (like "course" or "english.reading") → message. */
export type FieldErrors = Partial<Record<string, string>>;

export const FIELD_LABELS: Record<string, string> = {
  displayName: 'Como você quer ser chamado',
  studyStatus: 'Você estuda hoje?',
  course: 'Curso',
  semester: 'Semestre',
  classGroup: 'Turma',
  graduationMonth: 'Formatura prevista',
  workStatus: 'E o trabalho?',
  workArea: 'Área',
  workRole: 'Cargo ou função',
  workTeam: 'Equipe',
  workTasks: 'Tarefas',
  workModel: 'Modelo de trabalho',
  workHoursPerWeek: 'Horas por semana',
  internshipStart: 'Início do estágio',
  mainGoal: 'Objetivo principal',
  targetDate: 'Data da meta',
  interests: 'Interesses',
  otherTheme: 'Seu tema',
  experience: 'Experiência',
  skills: 'Nível nos fundamentos',
  studyHoursPerWeek: 'Horas de estudo por semana',
  preferredDays: 'Dias de estudo',
  preferredTime: 'Horário preferido',
  english: 'Inglês',
  learning: 'Como você aprende',
  support: 'O que ajuda você',
  supportNote: 'Algo mais',
  goals: 'Também quero',
  goalsNote: 'Observações',
  unpluggedWeekday: 'Dia da sessão desplugada',
  restWeekdays: 'Folga planejada',
  examPeriods: 'Períodos de prova',
  dayRolloverHour: 'Virada do dia',
  episodeMinutes: 'Duração do episódio',
  rhythm: 'Ritmo semanal',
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
