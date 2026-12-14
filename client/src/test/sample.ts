import type { Profile } from '../../../shared/schemas/profile.ts';

/** A complete profile for tests that start after the onboarding. */
export const SAMPLE_PROFILE: Profile = {
  displayName: '',
  course: 'Análise e Desenvolvimento de Sistemas',
  semester: 4,
  classGroup: '4/MA',
  graduationMonth: '2027-12',
  internshipStart: '2026-08-01',
  internshipArea: 'helpdesk',
  internshipTeam: 'Infra',
  internshipTasks: '',
  workModel: 'hybrid',
  internshipHoursPerWeek: 30,
  studyHoursPerWeek: 7,
  preferredDays: [1, 2, 3, 4, 5, 6],
  preferredTime: 'evening',
  english: { reading: 3, listening: 2, speaking: 1, writing: 2 },
  goals: ['conversion'],
  goalsNote: '',
};
