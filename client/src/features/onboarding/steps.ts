/** Onboarding steps and the starting values of the form. */
import type { ProfileSection } from '../profile/validation.ts';
import {
  DEFAULT_SETTINGS,
  type Profile,
  type Settings,
} from '../../../../shared/schemas/profile.ts';

export interface Step {
  id: string;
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
    title: 'Sobre você',
    slug: 'CENA 1 · O PROTAGONISTA',
    intro: 'Curso, semestre e quando você deve se formar.',
    sections: ['about'],
  },
  {
    id: 'estagio',
    title: 'Seu estágio',
    slug: 'CENA 2 · O ESTÁGIO',
    intro: 'O estágio é a porta de entrada mais provável. Estes dados definem o seu prazo.',
    sections: ['internship'],
  },
  {
    id: 'tempo',
    title: 'Tempo de estudo',
    slug: 'CENA 3 · A AGENDA',
    intro: 'Quanto tempo cabe na sua semana, de verdade.',
    sections: ['study'],
  },
  {
    id: 'ingles',
    title: 'Inglês',
    slug: 'CENA 4 · O IDIOMA',
    intro: 'Uma autoavaliação rápida, de 1 a 5, por habilidade.',
    sections: ['english'],
  },
  {
    id: 'objetivos',
    title: 'Objetivos',
    slug: 'CENA 5 · A MOTIVAÇÃO',
    intro: 'O que precisa acontecer até o fim de 2027.',
    sections: ['goals'],
  },
  {
    id: 'nivelamento',
    title: 'Nivelamento',
    slug: 'CENA 6 · O TESTE DE ELENCO',
    intro: 'Um diagnóstico curto por fundamento para saber de onde você parte.',
    sections: [],
  },
  {
    id: 'roteiro',
    title: 'Seu roteiro',
    slug: 'CENA 7 · O ROTEIRO',
    intro: 'Confira o plano gerado com datas reais antes de confirmar.',
    sections: [],
  },
];

/**
 * Starting values. Course, semester, class, area and team come from what you
 * told in Phase 0 (ADS, 4º semestre, "4/MA", HelpDesk na equipe de Infra);
 * everything can be changed here or later in Configurações.
 */
export const INITIAL_PROFILE: Profile = {
  displayName: '',
  course: 'Análise e Desenvolvimento de Sistemas',
  semester: 4,
  classGroup: '4/MA',
  graduationMonth: '2027-12',
  internshipStart: '',
  internshipArea: 'helpdesk',
  internshipTeam: 'Infra',
  internshipTasks: '',
  workModel: 'onsite',
  internshipHoursPerWeek: 30,
  studyHoursPerWeek: 7,
  preferredDays: [1, 2, 3, 4, 5, 6],
  preferredTime: 'evening',
  english: { reading: 3, listening: 3, speaking: 3, writing: 3 },
  goals: ['conversion'],
  goalsNote: '',
};

export const INITIAL_SETTINGS: Settings = DEFAULT_SETTINGS;
