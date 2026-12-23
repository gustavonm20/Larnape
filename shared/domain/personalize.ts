/**
 * Adapts the app to one person: what to study first, the weekly rhythm, the
 * settings that follow from their needs, and which content applies to them.
 *
 * Pure functions (docs/adr/0003). The weights are suggestions of the app, not
 * data from the career report, and every result can be changed by the person.
 */
import {
  AREA_FUNDAMENTALS,
  AREA_LABELS,
  FUNDAMENTALS,
  REPORT_TOP_FUNDAMENTALS,
  WEEKDAYS,
  type FundamentalId,
  type Rhythm,
  type StudyFocus,
  type WeekdayKey,
} from './catalog.ts';
import type { Weekday } from './calendar.ts';
import { label, text, type Text } from '../i18n/text.ts';
import type { Condition, DeadlineReason, When } from '../schemas/content.ts';
import {
  hasTechInterest,
  SKILL_LEVEL_LABELS,
  type Profile,
  type Settings,
  type SkillLevel,
} from '../schemas/profile.ts';

// ---------------------------------------------------------------------------
// Who the content is for
// ---------------------------------------------------------------------------

export interface PersonContext {
  profile: Profile;
  deadlineReason: DeadlineReason;
}

function matchesOne(condition: Condition, { profile, deadlineReason }: PersonContext): boolean {
  if (condition.work && !condition.work.includes(profile.workStatus)) return false;
  if (condition.study && !condition.study.includes(profile.studyStatus)) return false;
  if (condition.mainGoal && !condition.mainGoal.includes(profile.mainGoal)) return false;
  if (condition.goalsAny && !condition.goalsAny.some((g) => profile.goals.includes(g))) {
    return false;
  }
  if (
    condition.interestsAny &&
    !condition.interestsAny.some((a) => profile.interests.includes(a))
  ) {
    return false;
  }
  if (condition.deadlineReason && !condition.deadlineReason.includes(deadlineReason)) return false;
  if (condition.tech !== undefined && condition.tech !== hasTechInterest(profile)) return false;
  return true;
}

/** No condition means "for everyone". A list matches when any of its conditions does. */
export function matchesWhen(when: When | undefined, context: PersonContext): boolean {
  if (!when) return true;
  return Array.isArray(when) ? when.some((c) => matchesOne(c, context)) : matchesOne(when, context);
}

// ---------------------------------------------------------------------------
// Priorities: what to study first
// ---------------------------------------------------------------------------

export type PriorityLevel = 'high' | 'medium' | 'keep';

export interface Priority {
  id: FundamentalId;
  label: string;
  /** 0 to 3: your level, as you marked it (or estimated from your experience). */
  level: SkillLevel;
  /** Whether the level was marked by you or estimated from "experience". */
  levelSource: 'self' | 'experience';
  /** How much it matters for your interests, from 1 up. */
  relevance: number;
  priority: PriorityLevel;
  /** Why it is in this position, in the person's language (see shared/i18n/text.ts). */
  reasons: Text[];
}

const LEVEL_FROM_EXPERIENCE: Record<Profile['experience'], SkillLevel> = {
  beginner: 0,
  basics: 1,
  working: 2,
};

export function skillLevelOf(
  profile: Pick<Profile, 'skills' | 'experience'>,
  id: FundamentalId,
): { level: SkillLevel; source: 'self' | 'experience' } {
  const own = profile.skills[id];
  return own === undefined
    ? { level: LEVEL_FROM_EXPERIENCE[profile.experience], source: 'experience' }
    : { level: own, source: 'self' };
}

/** How much a fundamental matters for the person's interests (0 = not at all). */
export function relevanceOf(profile: Pick<Profile, 'interests'>, id: FundamentalId): number {
  if (!hasTechInterest(profile)) return 0;
  const byInterest = Math.max(0, ...profile.interests.map((a) => AREA_FUNDAMENTALS[a][id] ?? 0));
  const reportBonus = REPORT_TOP_FUNDAMENTALS.includes(id) ? 1 : 0;
  // Every fundamental matters a little for anyone in tech (the report's base).
  return 1 + byInterest + reportBonus;
}

/**
 * The fundamentals in the order to study them: most relevant for your interests
 * and least known first. Empty for someone whose only interest is another theme.
 */
export function computePriorities(profile: Profile): Priority[] {
  if (!hasTechInterest(profile)) return [];
  const list = FUNDAMENTALS.map((fundamental, index) => {
    const { level, source } = skillLevelOf(profile, fundamental.id);
    const relevance = relevanceOf(profile, fundamental.id);
    const score = relevance * (3 - level + 1);
    const priority: PriorityLevel =
      level >= 3 ? 'keep' : relevance >= 4 && level <= 1 ? 'high' : 'medium';

    const reasons: Text[] = [];
    const areas = profile.interests.filter((a) => (AREA_FUNDAMENTALS[a][fundamental.id] ?? 0) >= 2);
    if (areas.length > 0) {
      reasons.push(
        text('Importante para {areas}', {
          areas: { list: areas.map((a) => label(AREA_LABELS[a])) },
        }),
      );
    }
    if (REPORT_TOP_FUNDAMENTALS.includes(fundamental.id)) {
      reasons.push(text('Entre os 2 fundamentos mais pedidos no relatório'));
    }
    reasons.push(
      text(
        source === 'self' ? 'Você marcou: {level}' : 'Nível estimado pela sua experiência: {level}',
        { level: label(SKILL_LEVEL_LABELS[level]) },
      ),
    );
    return {
      item: {
        id: fundamental.id,
        label: fundamental.label,
        level,
        levelSource: source,
        relevance,
        priority,
        reasons,
      } satisfies Priority,
      score,
      index,
    };
  });
  return list.sort((a, b) => b.score - a.score || a.index - b.index).map((entry) => entry.item);
}

/** The fundamentals to work on (not the ones you already master), most important first. */
export function focusFundamentals(priorities: readonly Priority[], count: number): Priority[] {
  return priorities.filter((p) => p.priority !== 'keep').slice(0, count);
}

// ---------------------------------------------------------------------------
// Weekly rhythm
// ---------------------------------------------------------------------------

/** Fundamentals that have their own day in the rhythm. */
const FOCUS_OF: Record<FundamentalId, StudyFocus> = {
  sql: 'sql',
  python: 'python',
  git: 'git',
  linux: 'linux',
  cloud: 'cloud',
  http: 'http',
  'docker-cicd': 'docker-cicd',
  networking: 'networking',
  security: 'security',
  testing: 'testing',
};

/**
 * A week built from the person's priorities and available days:
 * - days you cannot study and planned rest days are rest;
 * - with 4 or more study days, the last weekday is a mixed review;
 * - with a weekend day and at least 4 h a week, it is the project day (special);
 * - "english" gets a day when it is one of your goals;
 * - the other days rotate through your top priorities.
 */
export function suggestRhythm(
  profile: Profile,
  settings: Pick<Settings, 'restWeekdays'>,
  priorities: readonly Priority[] = computePriorities(profile),
): Rhythm {
  const studyDays = WEEKDAYS.filter(
    (d) => profile.preferredDays.includes(d) && !settings.restWeekdays.includes(d),
  );
  const rhythm = Object.fromEntries(WEEKDAYS.map((d) => [String(d), 'rest'])) as Rhythm;
  const assign = (day: Weekday, focus: StudyFocus) => {
    rhythm[String(day) as WeekdayKey] = focus;
  };
  const free = new Set<Weekday>(studyDays);

  const weekend = studyDays.filter((d) => d >= 6);
  if (weekend.length > 0 && profile.studyHoursPerWeek >= 4 && studyDays.length >= 3) {
    const day = weekend[weekend.length - 1]!;
    assign(day, 'special');
    free.delete(day);
  }
  const weekdays = [...free].filter((d) => d <= 5);
  if (studyDays.length >= 4 && weekdays.length > 0) {
    const day = weekdays[weekdays.length - 1]!;
    assign(day, 'review');
    free.delete(day);
  }
  if (profile.goals.includes('english') && free.size >= 3) {
    const day = [...free][Math.floor(free.size / 2)]!;
    assign(day, 'english');
    free.delete(day);
  }

  const focuses: StudyFocus[] = hasTechInterest(profile)
    ? focusFundamentals(priorities, Math.max(1, Math.min(3, free.size))).map((p) => FOCUS_OF[p.id])
    : ['own-theme'];
  if (focuses.length === 0) focuses.push('review');
  [...free].forEach((day, i) => assign(day, focuses[i % focuses.length]!));
  return rhythm;
}

// ---------------------------------------------------------------------------
// Settings that follow from the person's needs
// ---------------------------------------------------------------------------

/**
 * Applies what the person told about how they study to the settings. Only the
 * fields related to those answers change; everything else stays as it was.
 */
export function adaptSettings(profile: Profile, settings: Settings): Settings {
  const next = { ...settings };
  const needs = new Set(profile.support);
  const prefs = new Set(profile.learning);

  next.textSize = needs.has('larger-text') ? 'large' : 'normal';
  next.motion = needs.has('reduced-motion') ? 'reduced' : 'system';
  next.sound = !needs.has('no-sound');
  next.autoplayNext = !(needs.has('screen-reader') || needs.has('focus-help'));

  if (needs.has('focus-help') || prefs.has('short-sessions')) {
    next.episodeMinutes = profile.studyHoursPerWeek < 3 ? 15 : 25;
  } else if (prefs.has('long-sessions')) {
    next.episodeMinutes = 60;
  } else {
    next.episodeMinutes = 40;
  }
  // Late shifts or late-night study: the day only turns at 3 a.m.
  next.dayRolloverHour =
    profile.preferredTime === 'late-night' || needs.has('flexible-schedule') ? 3 : 0;
  return next;
}

// ---------------------------------------------------------------------------
// Lines written for the person in each season
// ---------------------------------------------------------------------------

const labels = (list: readonly Priority[]) => ({ list: list.map((p) => label(p.label)) });

/**
 * Personal lines for each season, from the priorities and interests. They are
 * texts with values, so the screen shows them in the person's language. The
 * theme typed by the person is kept as typed.
 */
export function personalSeasonFocus(
  profile: Profile,
  priorities: readonly Priority[],
): Record<'s0' | 's1' | 's2' | 's3' | 's4' | 'bridge', Text[]> {
  const theme = profile.otherTheme.trim();
  const tech = hasTechInterest(profile);
  const work = focusFundamentals(priorities, 6);
  const first = work.slice(0, 3);
  const second = work.slice(3, 6);
  const keep = priorities.filter((p) => p.priority === 'keep');
  const mainArea = profile.interests.find((a) => a !== 'other');

  const lines = {
    s0: [] as Text[],
    s1: [] as Text[],
    s2: [] as Text[],
    s3: [] as Text[],
    s4: [] as Text[],
    bridge: [] as Text[],
  };

  if (tech) {
    lines.s0.push(text('Teste de nível nos fundamentos que mais importam para você'));
    if (first.length > 0) {
      lines.s1.push(text('Seus fundamentos prioritários: {list}', { list: labels(first) }));
    }
    if (keep.length > 0) {
      lines.s1.push(text('Só revisão, porque você já domina: {list}', { list: labels(keep) }));
    }
    if (second.length > 0) lines.s2.push(text('Reforço: {list}', { list: labels(second) }));
    if (mainArea) {
      lines.s3.push(
        text('Aprofundar {area}, o seu interesse principal', {
          area: label(AREA_LABELS[mainArea]),
        }),
      );
    }
  }
  if (theme) {
    lines.s0.push(text('Juntar materiais e fontes confiáveis sobre {theme}', { theme }));
    lines.s1.push(text('Fundamentos de {theme}', { theme }));
    lines.s2.push(text('Prática guiada em {theme}', { theme }));
    lines.s3.push(text('Um projeto seu em {theme}', { theme }));
    lines.bridge.push(text('Aprofundar {theme} no seu ritmo', { theme }));
  }
  lines.s4.push(
    text(
      profile.mainGoal === 'certification'
        ? 'Revisão e simulados para a certificação'
        : 'Mostrar o que você construiu: portfólio e conversas',
    ),
  );
  return lines;
}
