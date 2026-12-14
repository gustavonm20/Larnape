import { z } from 'zod';
import { DEFAULT_RHYTHM } from '../domain/catalog.ts';
import { isoDateSchema, isoMonthSchema, rhythmSchema, weekdaySchema } from './common.ts';

export const INTERNSHIP_AREAS = [
  'helpdesk',
  'infrastructure',
  'networking',
  'cloud',
  'development',
  'data',
  'security',
  'other',
] as const;

export const INTERNSHIP_AREA_LABELS: Record<(typeof INTERNSHIP_AREAS)[number], string> = {
  helpdesk: 'HelpDesk e suporte',
  infrastructure: 'Infraestrutura',
  networking: 'Redes',
  cloud: 'Cloud',
  development: 'Desenvolvimento',
  data: 'Dados e BI',
  security: 'Segurança',
  other: 'Outra',
};

export const WORK_MODELS = ['onsite', 'hybrid', 'remote'] as const;
export const WORK_MODEL_LABELS: Record<(typeof WORK_MODELS)[number], string> = {
  onsite: 'Presencial',
  hybrid: 'Híbrido',
  remote: 'Remoto',
};

export const STUDY_TIMES = ['morning', 'afternoon', 'evening', 'late-night'] as const;
export const STUDY_TIME_LABELS: Record<(typeof STUDY_TIMES)[number], string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
  'late-night': 'Madrugada',
};

export const GOALS = [
  'conversion',
  'portfolio',
  'track-choice',
  'english',
  'credential',
  'community',
] as const;
export const GOAL_LABELS: Record<(typeof GOALS)[number], string> = {
  conversion: 'Ser efetivado no estágio',
  portfolio: 'Publicar 2 ou 3 projetos com README e deploy',
  'track-choice': 'Escolher uma especialização até meados de 2027',
  english: 'Escrever e falar melhor em inglês',
  credential: 'Tirar uma credencial com bom custo-benefício',
  community: 'Participar de uma comunidade com constância',
};

const englishLevel = z.number().int().min(1).max(5);
const aNumber = { error: 'Informe um número.' };

export const profileSchema = z.object({
  displayName: z.string().trim().max(60),
  course: z.string().trim().min(1, 'Informe o curso.').max(80),
  semester: z
    .number(aNumber)
    .int('Use um número inteiro.')
    .min(1, 'O semestre vai de 1 a 10.')
    .max(10, 'O semestre vai de 1 a 10.'),
  classGroup: z.string().trim().max(30),
  graduationMonth: isoMonthSchema,
  internshipStart: isoDateSchema,
  internshipArea: z.enum(INTERNSHIP_AREAS),
  internshipTeam: z.string().trim().max(80),
  internshipTasks: z.string().trim().max(1000),
  workModel: z.enum(WORK_MODELS),
  internshipHoursPerWeek: z
    .number(aNumber)
    .int('Use um número inteiro.')
    .min(1, 'Informe pelo menos 1 hora.')
    .max(30, 'A Lei do Estágio limita o estágio no ensino superior a 30 h por semana.'),
  studyHoursPerWeek: z
    .number(aNumber)
    .min(1, 'Reserve pelo menos 1 hora por semana.')
    .max(30, 'Mais de 30 h por semana não cabe com estágio e faculdade.'),
  preferredDays: z.array(weekdaySchema).min(1, 'Escolha pelo menos um dia.').max(7),
  preferredTime: z.enum(STUDY_TIMES),
  english: z.object({
    reading: englishLevel,
    listening: englishLevel,
    speaking: englishLevel,
    writing: englishLevel,
  }),
  goals: z.array(z.enum(GOALS)),
  goalsNote: z.string().trim().max(1000),
});
export type Profile = z.infer<typeof profileSchema>;

export const examPeriodSchema = z
  .object({
    start: isoDateSchema,
    end: isoDateSchema,
    label: z.string().trim().max(60),
  })
  .refine((p) => p.start <= p.end, {
    message: 'O fim precisa ser igual ou depois do início.',
    path: ['end'],
  });
export type ExamPeriod = z.infer<typeof examPeriodSchema>;

export const EPISODE_MINUTES = [15, 25, 40, 60] as const;

export const settingsSchema = z.object({
  theme: z.enum(['dark', 'light', 'system']),
  sound: z.boolean(),
  motion: z.enum(['system', 'reduced']),
  dayRolloverHour: z.union([z.literal(0), z.literal(3)]),
  unpluggedWeekday: weekdaySchema,
  restWeekdays: z.array(weekdaySchema).max(2),
  examPeriods: z.array(examPeriodSchema).max(20),
  episodeMinutes: z.union([z.literal(15), z.literal(25), z.literal(40), z.literal(60)]),
  rhythm: rhythmSchema,
  autoplayNext: z.boolean(),
  aiEnabled: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  theme: 'dark',
  sound: true,
  motion: 'system',
  dayRolloverHour: 0,
  unpluggedWeekday: 5,
  restWeekdays: [7],
  examPeriods: [],
  episodeMinutes: 40,
  rhythm: DEFAULT_RHYTHM,
  autoplayNext: true,
  aiEnabled: false,
};

export const onboardingInputSchema = z.object({
  profile: profileSchema,
  settings: settingsSchema,
});
export type OnboardingInput = z.infer<typeof onboardingInputSchema>;
