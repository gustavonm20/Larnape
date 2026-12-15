/**
 * The profile of one person, as answered in the onboarding.
 *
 * It fits anyone: a student or not, an intern, someone with a job, someone
 * looking for the first one or changing careers, in tech or with another theme.
 * The fields are flat (easy to edit in a form), and the rules that depend on the
 * situation live in `profileRules`, so a step only asks what applies to you.
 */
import { z } from 'zod';
import { DEFAULT_RHYTHM, AREAS, FUNDAMENTAL_IDS, type Area } from '../domain/catalog.ts';
import { isoDateSchema, isoMonthSchema, rhythmSchema, weekdaySchema } from './common.ts';

export { AREAS, AREA_LABELS } from '../domain/catalog.ts';

export const STUDY_STATUSES = [
  'higher-ed',
  'technical',
  'postgrad',
  'bootcamp',
  'self-taught',
  'none',
] as const;
export type StudyStatus = (typeof STUDY_STATUSES)[number];
export const STUDY_STATUS_LABELS: Record<StudyStatus, { label: string; description: string }> = {
  'higher-ed': { label: 'Graduação', description: 'Tecnólogo, bacharelado ou licenciatura' },
  technical: { label: 'Curso técnico', description: 'Ensino técnico ou integrado' },
  postgrad: { label: 'Pós-graduação', description: 'Especialização, MBA ou mestrado' },
  bootcamp: { label: 'Bootcamp ou curso livre', description: 'Curso com começo e fim' },
  'self-taught': { label: 'Por conta própria', description: 'Cursos online, livros, vídeos' },
  none: { label: 'Não estou estudando agora', description: 'O Larnape vira o seu plano' },
};
/** Studies with a graduation date that limits an internship. */
export const FORMAL_STUDIES: readonly StudyStatus[] = ['higher-ed', 'technical', 'postgrad'];

export const WORK_STATUSES = [
  'internship',
  'job-tech',
  'job-other',
  'looking',
  'freelance',
  'none',
] as const;
export type WorkStatus = (typeof WORK_STATUSES)[number];
export const WORK_STATUS_LABELS: Record<WorkStatus, { label: string; description: string }> = {
  internship: { label: 'Estágio', description: 'Com termo de compromisso' },
  'job-tech': { label: 'Trabalho em tecnologia', description: 'CLT, PJ ou concurso' },
  'job-other': { label: 'Trabalho em outra área', description: 'E quero ir para tecnologia' },
  looking: { label: 'Procurando vaga', description: 'Estágio ou primeiro emprego' },
  freelance: { label: 'Freelancer ou autônomo', description: 'Projetos por conta própria' },
  none: { label: 'Não estou trabalhando', description: 'Foco total nos estudos' },
};
/** Situations where the work fields (role, area, hours) make sense. */
export const WORKING_STATUSES: readonly WorkStatus[] = [
  'internship',
  'job-tech',
  'job-other',
  'freelance',
];

export const MAIN_GOALS = [
  'get-hired',
  'first-job',
  'switch-career',
  'grow',
  'specialize',
  'certification',
  'learn',
  'other',
] as const;
export type MainGoal = (typeof MAIN_GOALS)[number];
export const MAIN_GOAL_LABELS: Record<MainGoal, string> = {
  'get-hired': 'Ser efetivado no estágio',
  'first-job': 'Conseguir a primeira vaga na área',
  'switch-career': 'Mudar de carreira para tecnologia',
  grow: 'Crescer no trabalho atual',
  specialize: 'Me especializar numa área',
  certification: 'Tirar uma certificação',
  learn: 'Aprender por interesse',
  other: 'Outro objetivo',
};

export const GOALS = ['portfolio', 'track-choice', 'english', 'credential', 'community'] as const;
export type Goal = (typeof GOALS)[number];
export const GOAL_LABELS: Record<Goal, string> = {
  portfolio: 'Publicar 2 ou 3 projetos com README e deploy',
  'track-choice': 'Escolher uma especialização',
  english: 'Escrever e falar melhor em inglês',
  credential: 'Tirar uma credencial com bom custo-benefício',
  community: 'Participar de uma comunidade com constância',
};

export const EXPERIENCE_LEVELS = ['beginner', 'basics', 'working'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];
export const EXPERIENCE_LABELS: Record<ExperienceLevel, { label: string; description: string }> = {
  beginner: { label: 'Estou começando do zero', description: 'Tudo bem: o plano começa do início' },
  basics: { label: 'Já sei o básico', description: 'Já fiz cursos ou exercícios' },
  working: { label: 'Já uso no dia a dia', description: 'Trabalho ou faço projetos com isso' },
};

/** Self-assessed level per fundamental, until the placement test of Phase 2. */
export const SKILL_LEVELS = [0, 1, 2, 3] as const;
export type SkillLevel = (typeof SKILL_LEVELS)[number];
export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  0: 'Nunca vi',
  1: 'Já vi o básico',
  2: 'Uso com ajuda',
  3: 'Uso com confiança',
};

export const LEARNING_PREFS = [
  'short-sessions',
  'long-sessions',
  'hands-on',
  'reading',
  'video',
  'real-examples',
] as const;
export type LearningPref = (typeof LEARNING_PREFS)[number];
export const LEARNING_PREF_LABELS: Record<LearningPref, { label: string; description: string }> = {
  'short-sessions': { label: 'Sessões curtas', description: '15 a 25 minutos por vez' },
  'long-sessions': { label: 'Sessões longas', description: 'Uma hora concentrada' },
  'hands-on': { label: 'Mão na massa', description: 'Aprender fazendo, com exercícios' },
  reading: { label: 'Leitura', description: 'Textos curtos e objetivos' },
  video: { label: 'Vídeo', description: 'Ver alguém explicando' },
  'real-examples': { label: 'Exemplos do dia a dia', description: 'Ligados ao seu trabalho' },
};

export const SUPPORT_NEEDS = [
  'larger-text',
  'reduced-motion',
  'no-sound',
  'screen-reader',
  'focus-help',
  'flexible-schedule',
] as const;
export type SupportNeed = (typeof SUPPORT_NEEDS)[number];
export const SUPPORT_NEED_LABELS: Record<SupportNeed, { label: string; description: string }> = {
  'larger-text': { label: 'Texto maior', description: 'Aumenta todo o texto do app' },
  'reduced-motion': { label: 'Menos animação', description: 'Só transições curtas' },
  'no-sound': { label: 'Sem sons', description: 'O app fica em silêncio' },
  'screen-reader': {
    label: 'Uso leitor de tela',
    description: 'Nada muda sozinho na tela sem você pedir',
  },
  'focus-help': {
    label: 'Ajuda para manter o foco',
    description: 'Episódios curtos, uma coisa por vez',
  },
  'flexible-schedule': {
    label: 'Horários que mudam',
    description: 'Turnos ou rotina imprevisível',
  },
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

/** Interests that the catalog covers (every area except "other"). */
export const TECH_AREAS: readonly Area[] = AREAS.filter((a) => a !== 'other');

const englishLevel = z.number().int().min(1).max(5);
const aNumber = { error: 'Informe um número.' };
const skillLevel = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);

/** The shape of a profile. `profileSchema` adds the rules that depend on the situation. */
export const profileBaseSchema = z.object({
  version: z.literal(2),
  displayName: z
    .string()
    .trim()
    .min(1, 'Diga como você quer ser chamado.')
    .max(60, 'Use até 60 caracteres.'),

  studyStatus: z.enum(STUDY_STATUSES),
  course: z.string().trim().max(80),
  semester: z
    .number(aNumber)
    .int('Use um número inteiro.')
    .min(1, 'O semestre vai de 1 a 12.')
    .max(12, 'O semestre vai de 1 a 12.')
    .nullable(),
  classGroup: z.string().trim().max(30),
  graduationMonth: isoMonthSchema.nullable(),

  workStatus: z.enum(WORK_STATUSES),
  workArea: z.enum(AREAS).nullable(),
  workRole: z.string().trim().max(80),
  workTeam: z.string().trim().max(80),
  workTasks: z.string().trim().max(1000),
  workModel: z.enum(WORK_MODELS).nullable(),
  workHoursPerWeek: z
    .number(aNumber)
    .int('Use um número inteiro.')
    .min(1, 'Informe pelo menos 1 hora.')
    .max(60, 'Informe até 60 horas.')
    .nullable(),
  internshipStart: isoDateSchema.nullable(),

  mainGoal: z.enum(MAIN_GOALS),
  targetDate: isoDateSchema.nullable(),
  interests: z.array(z.enum(AREAS)).min(1, 'Escolha pelo menos um interesse.').max(AREAS.length),
  otherTheme: z.string().trim().max(80),

  experience: z.enum(EXPERIENCE_LEVELS),
  skills: z.partialRecord(z.enum(FUNDAMENTAL_IDS), skillLevel),

  studyHoursPerWeek: z
    .number(aNumber)
    .min(1, 'Reserve pelo menos 1 hora por semana.')
    .max(40, 'Informe até 40 horas por semana.'),
  preferredDays: z.array(weekdaySchema).min(1, 'Escolha pelo menos um dia.').max(7),
  preferredTime: z.enum(STUDY_TIMES),
  english: z.object({
    reading: englishLevel,
    listening: englishLevel,
    speaking: englishLevel,
    writing: englishLevel,
  }),

  learning: z.array(z.enum(LEARNING_PREFS)),
  support: z.array(z.enum(SUPPORT_NEEDS)),
  supportNote: z.string().trim().max(1000),

  goals: z.array(z.enum(GOALS)),
  goalsNote: z.string().trim().max(1000),
});
export type Profile = z.infer<typeof profileBaseSchema>;

export interface ProfileIssue {
  path: string[];
  message: string;
}

export const isFormalStudy = (p: Pick<Profile, 'studyStatus'>) =>
  FORMAL_STUDIES.includes(p.studyStatus);
export const isWorking = (p: Pick<Profile, 'workStatus'>) =>
  WORKING_STATUSES.includes(p.workStatus);
export const hasTechInterest = (p: Pick<Profile, 'interests'>) =>
  p.interests.some((area) => area !== 'other');

/**
 * Rules that depend on the situation. Written to run even when other fields are
 * still invalid, so each onboarding step can be checked on its own.
 */
export function profileRules(p: Profile): ProfileIssue[] {
  const issues: ProfileIssue[] = [];
  const add = (field: keyof Profile, message: string) => issues.push({ path: [field], message });
  const blank = (value: unknown) => typeof value !== 'string' || value.trim() === '';

  if (isFormalStudy(p)) {
    if (blank(p.course)) add('course', 'Informe o curso.');
    if (p.graduationMonth === null) add('graduationMonth', 'Informe quando você deve se formar.');
  }

  if (p.workStatus === 'internship') {
    if (p.internshipStart === null) add('internshipStart', 'Informe o início do estágio.');
    if (p.workArea === null) add('workArea', 'Escolha a área do estágio.');
    if (p.workHoursPerWeek === null) add('workHoursPerWeek', 'Informe as horas por semana.');
    else if (p.workHoursPerWeek > 30) {
      add(
        'workHoursPerWeek',
        'A Lei do Estágio limita o estágio no ensino superior a 30 h por semana.',
      );
    }
  }
  if (p.workStatus === 'job-tech' && p.workArea === null) {
    add('workArea', 'Escolha a área em que você trabalha.');
  }

  if (p.mainGoal === 'get-hired' && p.workStatus !== 'internship') {
    add('mainGoal', 'A efetivação vale para quem está estagiando. Escolha outro objetivo.');
  }
  // A target date is optional: without one (and without a graduation), the plan
  // runs for 12 months and reminds you to review it.
  if (Array.isArray(p.interests) && p.interests.includes('other') && blank(p.otherTheme)) {
    add('otherTheme', 'Conte qual é o seu tema.');
  }
  return issues;
}

export const profileSchema = profileBaseSchema.superRefine((profile, ctx) => {
  for (const issue of profileRules(profile)) {
    ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
  }
});

/**
 * Turns a stored profile into the current shape. Version 1 (Phase 1) only knew
 * one situation: a student in an internship.
 */
export function upgradeProfile(raw: unknown): Profile {
  const data = (raw ?? {}) as Record<string, unknown>;
  if (data.version === 2) return profileSchema.parse(data);

  const v1 = data as {
    displayName?: string;
    course: string;
    semester: number;
    classGroup?: string;
    graduationMonth: string;
    internshipStart: string;
    internshipArea: Area;
    internshipTeam?: string;
    internshipTasks?: string;
    workModel: Profile['workModel'];
    internshipHoursPerWeek: number;
    studyHoursPerWeek: number;
    preferredDays: Profile['preferredDays'];
    preferredTime: Profile['preferredTime'];
    english: Profile['english'];
    goals?: string[];
    goalsNote?: string;
  };
  const oldGoals = v1.goals ?? [];
  return profileSchema.parse({
    version: 2,
    displayName: v1.displayName?.trim() || 'Você',
    studyStatus: 'higher-ed',
    course: v1.course,
    semester: v1.semester,
    classGroup: v1.classGroup ?? '',
    graduationMonth: v1.graduationMonth,
    workStatus: 'internship',
    workArea: v1.internshipArea,
    workRole: '',
    workTeam: v1.internshipTeam ?? '',
    workTasks: v1.internshipTasks ?? '',
    workModel: v1.workModel,
    workHoursPerWeek: v1.internshipHoursPerWeek,
    internshipStart: v1.internshipStart,
    mainGoal: oldGoals.includes('conversion') ? 'get-hired' : 'first-job',
    targetDate: null,
    interests: [v1.internshipArea],
    otherTheme: '',
    experience: 'basics',
    skills: {},
    studyHoursPerWeek: v1.studyHoursPerWeek,
    preferredDays: v1.preferredDays,
    preferredTime: v1.preferredTime,
    english: v1.english,
    learning: [],
    support: [],
    supportNote: '',
    goals: oldGoals.filter((g): g is Goal => (GOALS as readonly string[]).includes(g)),
    goalsNote: v1.goalsNote ?? '',
  });
}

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
export const TEXT_SIZES = ['normal', 'large', 'larger'] as const;
export const TEXT_SIZE_LABELS: Record<(typeof TEXT_SIZES)[number], string> = {
  normal: 'Normal',
  large: 'Grande',
  larger: 'Maior',
};

/** Languages of the whole app (docs/adr/0014). Portuguese is the source. */
export const LANGUAGES = ['pt-BR', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];
/** Each language named in itself, so anyone can find their own. */
export const LANGUAGE_NAMES: Record<Language, string> = {
  'pt-BR': 'Português (Brasil)',
  en: 'English',
};

export const settingsSchema = z.object({
  language: z.enum(LANGUAGES),
  theme: z.enum(['dark', 'light', 'system']),
  sound: z.boolean(),
  motion: z.enum(['system', 'reduced']),
  textSize: z.enum(TEXT_SIZES),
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
  language: 'pt-BR',
  theme: 'dark',
  sound: true,
  motion: 'system',
  textSize: 'normal',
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
