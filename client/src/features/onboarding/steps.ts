/**
 * Onboarding steps, the blank starting values and the draft kept on this device.
 *
 * The form starts empty for everyone: nothing about a specific person is
 * pre-filled. Steps only ask what applies (see ProfileFields.tsx).
 */
import type { ProfileSection } from '../profile/validation.ts';
import {
  DEFAULT_SETTINGS,
  profileBaseSchema,
  settingsSchema,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';

export type StepId = 'sobre' | 'rumo' | 'partida' | 'jeito' | 'tempo' | 'roteiro';

export interface Step {
  id: StepId;
  title: string;
  /** Scene heading in screenplay style. */
  slug: string;
  intro: string;
  /** Profile parts validated before moving on. */
  sections: ProfileSection[];
}

export const STEPS: readonly Step[] = [
  {
    id: 'sobre',
    title: 'Quem é você',
    slug: 'CENA 1 · O PROTAGONISTA',
    intro: 'Seu nome, seus estudos e o seu trabalho hoje. Só aparece o que vale para você.',
    sections: ['identity'],
  },
  {
    id: 'rumo',
    title: 'Para onde você quer ir',
    slug: 'CENA 2 · A MOTIVAÇÃO',
    intro: 'O objetivo, os interesses e o prazo definem o seu roteiro.',
    sections: ['direction'],
  },
  {
    id: 'partida',
    title: 'Seu ponto de partida',
    slug: 'CENA 3 · O TESTE DE ELENCO',
    intro: 'Uma autoavaliação rápida. O plano começa de onde você está, não do zero de todo mundo.',
    sections: ['start'],
  },
  {
    id: 'jeito',
    title: 'Do seu jeito',
    slug: 'CENA 4 · A DIREÇÃO',
    intro: 'Como você aprende melhor e o que ajuda você a usar o app.',
    sections: ['way'],
  },
  {
    id: 'tempo',
    title: 'Seu tempo',
    slug: 'CENA 5 · A AGENDA',
    intro: 'Quanto tempo cabe na sua semana, de verdade.',
    sections: ['study'],
  },
  {
    id: 'roteiro',
    title: 'Seu roteiro',
    slug: 'CENA 6 · O ROTEIRO',
    intro: 'Confira o plano feito para você, com datas reais, antes de confirmar.',
    sections: [],
  },
];

/** A blank profile: everyone answers from scratch. */
export const INITIAL_PROFILE: Profile = {
  version: 2,
  displayName: '',
  studyStatus: 'higher-ed',
  course: '',
  semester: null,
  classGroup: '',
  graduationMonth: null,
  workStatus: 'none',
  workArea: null,
  workRole: '',
  workTeam: '',
  workTasks: '',
  workModel: null,
  workHoursPerWeek: null,
  internshipStart: null,
  mainGoal: 'first-job',
  targetDate: null,
  interests: [],
  otherTheme: '',
  experience: 'beginner',
  skills: {},
  studyHoursPerWeek: 6,
  preferredDays: [1, 2, 3, 4, 5],
  preferredTime: 'evening',
  english: { reading: 2, listening: 2, speaking: 2, writing: 2 },
  learning: [],
  support: [],
  supportNote: '',
  goals: [],
  goalsNote: '',
};

export const INITIAL_SETTINGS: Settings = DEFAULT_SETTINGS;

// ---------------------------------------------------------------------------
// Draft: the answers survive a closed tab or a server that went down
// ---------------------------------------------------------------------------

const DRAFT_KEY = 'larnape:onboarding-draft';

export interface OnboardingDraft {
  profile: Profile;
  settings: Settings;
  stepIndex: number;
  /** True once the settings were adapted from the answers of the "Do seu jeito" step. */
  adapted: boolean;
}

/** The saved draft, or null if there is none or it no longer fits the current form. */
export function loadDraft(): OnboardingDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<OnboardingDraft>;
    // A draft from an older version of the form is dropped rather than half-used.
    // Half-filled answers are fine: each step validates them again.
    const profile = data.profile as Partial<Profile> | undefined;
    const settings = settingsSchema.safeParse(data.settings);
    if (profile?.version !== profileBaseSchema.shape.version.value || !settings.success) {
      return null;
    }
    return {
      profile: { ...INITIAL_PROFILE, ...profile },
      settings: settings.data,
      stepIndex: Math.min(Math.max(0, Number(data.stepIndex) || 0), STEPS.length - 1),
      adapted: data.adapted === true,
    };
  } catch {
    return null;
  }
}

/** Nothing answered yet: no point in keeping (or later offering to resume) a draft. */
function isPristine(draft: OnboardingDraft): boolean {
  return (
    draft.stepIndex === 0 &&
    JSON.stringify(draft.profile) === JSON.stringify(INITIAL_PROFILE) &&
    JSON.stringify(draft.settings) === JSON.stringify(INITIAL_SETTINGS)
  );
}

export function saveDraft(draft: OnboardingDraft): void {
  if (isPristine(draft)) return;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Without storage the onboarding still works; it just cannot be resumed.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}
