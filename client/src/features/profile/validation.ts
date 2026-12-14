/**
 * Validation for the profile forms (onboarding and Configurações). The rules
 * live in the shared Zod schema, so the server checks exactly the same things.
 */
import {
  profileSchema,
  settingsSchema,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';

/** Field path (like "course" or "english.reading") → message. */
export type FieldErrors = Partial<Record<string, string>>;

export const FIELD_LABELS: Record<string, string> = {
  displayName: 'Como quer ser chamado',
  course: 'Curso',
  semester: 'Semestre',
  classGroup: 'Turma',
  graduationMonth: 'Formatura prevista',
  internshipStart: 'Início do estágio',
  internshipArea: 'Área do estágio',
  internshipTeam: 'Equipe',
  internshipTasks: 'Tarefas do estágio',
  workModel: 'Modelo de trabalho',
  internshipHoursPerWeek: 'Horas de estágio por semana',
  studyHoursPerWeek: 'Horas de estudo por semana',
  preferredDays: 'Dias de estudo',
  preferredTime: 'Horário preferido',
  english: 'Inglês',
  goals: 'Objetivos',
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
  about: ['displayName', 'course', 'semester', 'classGroup', 'graduationMonth'],
  internship: [
    'internshipStart',
    'internshipArea',
    'internshipTeam',
    'internshipTasks',
    'workModel',
    'internshipHoursPerWeek',
  ],
  study: ['studyHoursPerWeek', 'preferredDays', 'preferredTime'],
  english: ['english'],
  goals: ['goals', 'goalsNote'],
} as const satisfies Record<string, ReadonlyArray<keyof Profile>>;

export type ProfileSection = keyof typeof PROFILE_SECTIONS;

function toErrors(issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>): FieldErrors {
  const errors: FieldErrors = {};
  for (const issue of issues) {
    const key = issue.path.map(String).join('.') || 'form';
    errors[key] ??= issue.message;
  }
  return errors;
}

/** Errors for the given sections only, so a step does not complain about the next one. */
export function validateProfile(
  profile: Profile,
  sections: readonly ProfileSection[] = Object.keys(PROFILE_SECTIONS) as ProfileSection[],
): FieldErrors {
  const result = profileSchema.safeParse(profile);
  if (result.success) return {};
  const fields = new Set<string>(sections.flatMap((s) => PROFILE_SECTIONS[s]));
  return toErrors(result.error.issues.filter((i) => fields.has(String(i.path[0]))));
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
