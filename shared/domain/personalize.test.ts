import { describe, expect, it } from 'vitest';
import { INTERN_PROFILE, SWITCHER_PROFILE, THEME_PROFILE } from '../../server/test-helpers.ts';
import {
  adaptSettings,
  computePriorities,
  matchesWhen,
  relevanceOf,
  suggestRhythm,
} from './personalize.ts';
import { DEFAULT_SETTINGS, type Profile } from '../schemas/profile.ts';
import { PORTUGUESE, formatText } from '../i18n/text.ts';

describe('computePriorities', () => {
  it('puts what matters for your interests and you know least first', () => {
    const top = computePriorities(INTERN_PROFILE).slice(0, 3);
    // HelpDesk + Infra: Linux and networking matter most, and were marked "já vi o básico".
    // Equal scores keep the report's order, so Linux comes before networking.
    expect(top.map((p) => p.id)).toEqual(['linux', 'networking', 'sql']);
    expect(top[0]).toMatchObject({ level: 1, levelSource: 'self', priority: 'high' });
    expect(formatText(top[0]!.reasons[0]!, PORTUGUESE)).toBe(
      'Importante para HelpDesk e suporte e Infraestrutura',
    );
  });

  it('estimates unmarked levels from the overall experience', () => {
    const sql = computePriorities(SWITCHER_PROFILE).find((p) => p.id === 'sql')!;
    expect(sql).toMatchObject({ level: 0, levelSource: 'experience', priority: 'high' });
  });

  it('moves what you already master to review', () => {
    const profile: Profile = { ...SWITCHER_PROFILE, skills: { sql: 3 } };
    const sql = computePriorities(profile).find((p) => p.id === 'sql')!;
    expect(sql.priority).toBe('keep');
    expect(computePriorities(profile)[0]!.id).toBe('python');
  });

  it('is empty for a theme outside tech', () => {
    expect(computePriorities(THEME_PROFILE)).toEqual([]);
    expect(relevanceOf(THEME_PROFILE, 'sql')).toBe(0);
  });
});

describe('suggestRhythm', () => {
  it('builds the week from your days and priorities', () => {
    const rhythm = suggestRhythm(INTERN_PROFILE, { restWeekdays: [7] });
    expect(rhythm).toEqual({
      '1': 'linux',
      '2': 'networking',
      '3': 'english',
      '4': 'sql',
      '5': 'review',
      '6': 'special',
      '7': 'rest',
    });
  });

  it('rests on the days you cannot study', () => {
    const rhythm = suggestRhythm(
      { ...SWITCHER_PROFILE, preferredDays: [2, 4], studyHoursPerWeek: 3 },
      { restWeekdays: [] },
    );
    expect(Object.values(rhythm).filter((f) => f !== 'rest')).toEqual(['sql', 'python']);
  });

  it('uses your own theme when there is no tech interest', () => {
    const rhythm = suggestRhythm(THEME_PROFILE, { restWeekdays: [7] });
    expect(rhythm['1']).toBe('own-theme');
    expect(rhythm['7']).toBe('rest');
  });
});

describe('adaptSettings', () => {
  it('turns support needs into settings', () => {
    const settings = adaptSettings(
      {
        ...INTERN_PROFILE,
        support: ['larger-text', 'reduced-motion', 'no-sound', 'focus-help'],
      },
      DEFAULT_SETTINGS,
    );
    expect(settings).toMatchObject({
      textSize: 'large',
      motion: 'reduced',
      sound: false,
      autoplayNext: false,
      episodeMinutes: 25,
    });
  });

  it('keeps the defaults when nothing special was asked', () => {
    expect(adaptSettings({ ...INTERN_PROFILE, learning: [] }, DEFAULT_SETTINGS)).toEqual(
      DEFAULT_SETTINGS,
    );
  });

  it('turns the day at 3 a.m. for late study or shifts', () => {
    const late = adaptSettings(
      { ...INTERN_PROFILE, preferredTime: 'late-night' },
      DEFAULT_SETTINGS,
    );
    expect(late.dayRolloverHour).toBe(3);
  });
});

describe('matchesWhen', () => {
  const context = { profile: INTERN_PROFILE, deadlineReason: 'graduation' as const };

  it('requires every key of a condition and any condition of a list', () => {
    expect(matchesWhen(undefined, context)).toBe(true);
    expect(matchesWhen({ work: ['internship'], mainGoal: ['get-hired'] }, context)).toBe(true);
    expect(matchesWhen({ work: ['internship'], mainGoal: ['grow'] }, context)).toBe(false);
    expect(matchesWhen([{ work: ['looking'] }, { tech: true }], context)).toBe(true);
    expect(matchesWhen({ deadlineReason: ['target'] }, context)).toBe(false);
  });
});
