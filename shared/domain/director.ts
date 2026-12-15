/**
 * The Director: picks today's episode among the open ones and explains why
 * (plan §6, briefing §8.4). Deterministic: the same state gives the same answer.
 *
 * 1. A planned rest day suggests resting (the best episode stays as an option).
 * 2. On the unplugged weekday, the unplugged session comes first.
 * 3. On a weekend, if the weekly special is not done yet, it is highlighted and
 *    the best regular episode is the alternative.
 * 4. English must show up at least 3 times a week: when the days left are just
 *    enough, an English episode comes first.
 * 5. Otherwise each open episode gets a score: today's focus in the rhythm,
 *    weakness (5 − mastery), lateness against the suggested pace, due cards and
 *    a milestone within 14 days. Yesterday's topic is left out (interleaving),
 *    except for projects. Ties go to the smallest id.
 * The reasons are codes with values, so the screen can show them in any language.
 */
import { addDays, isoWeekday, startOfIsoWeek, type IsoDate, type Weekday } from './calendar.ts';
import type { FundamentalId, Rhythm, StudyFocus, WeekdayKey } from './catalog.ts';

export type Topic = FundamentalId | 'english' | 'theme';
export type EpisodeKind = 'regular' | 'reinforcement' | 'special' | 'unplugged';

export interface EpisodeCandidate {
  id: string;
  topic: Topic;
  kind: EpisodeKind;
  /** Days behind the suggested pace (negative when ahead). */
  daysBehind: number;
  /** A milestone tied to this topic is less than 14 days away. */
  milestoneSoon?: boolean;
}

export type EpisodeMinutes = 15 | 25 | 40 | 60;

export interface DirectorInput {
  today: IsoDate;
  rhythm: Rhythm;
  unpluggedWeekday: Weekday;
  restWeekdays: readonly Weekday[];
  episodeMinutes: EpisodeMinutes;
  examMode: boolean;
  /** Only open episodes (see progression.ts): a locked one is never picked. */
  candidates: readonly EpisodeCandidate[];
  /** 0 to 5 per topic; a missing topic counts as 0. */
  mastery: Partial<Record<Topic, number>>;
  dueCards: Partial<Record<Topic, number>>;
  yesterdayTopic: Topic | null;
  englishThisWeek: number;
  specialDoneThisWeek: boolean;
}

export type ReasonCode =
  | 'rest-day'
  | 'unplugged-day'
  | 'special-weekend'
  | 'english-quota'
  | 'rhythm'
  | 'weakest'
  | 'due-cards'
  | 'behind'
  | 'milestone'
  | 'interleave'
  | 'exam-mode'
  | 'nothing-open';

export interface Reason {
  code: ReasonCode;
  params: Record<string, string | number>;
}

export interface SceneMinutes {
  previously: number;
  rehearsal: number;
  content: number;
  practice: number;
  finalCut: number;
}

export interface DirectorResult {
  kind: 'episode' | 'rest' | 'nothing';
  episode: EpisodeCandidate | null;
  /** Another good option (for example, a regular episode when the special is highlighted). */
  alternative: EpisodeCandidate | null;
  minutes: number;
  scenes: SceneMinutes | null;
  reasons: Reason[];
}

export const ENGLISH_PER_WEEK = 3;
const MILESTONE_BONUS = 2;
const RHYTHM_BONUS = 3;

/** Minutes of each scene by episode length (plan §6). */
export const SCENE_TABLE: Record<EpisodeMinutes, SceneMinutes> = {
  15: { previously: 1, rehearsal: 3, content: 5, practice: 5, finalCut: 1 },
  25: { previously: 2, rehearsal: 4, content: 8, practice: 9, finalCut: 2 },
  40: { previously: 3, rehearsal: 6, content: 13, practice: 15, finalCut: 3 },
  60: { previously: 3, rehearsal: 8, content: 20, practice: 25, finalCut: 4 },
};

/** In exam mode the episode is half as long: the row with the largest length that fits. */
export function sceneMinutes(
  minutes: EpisodeMinutes,
  examMode: boolean,
): {
  minutes: EpisodeMinutes;
  scenes: SceneMinutes;
} {
  const target = examMode ? minutes / 2 : minutes;
  const fits = ([15, 25, 40, 60] as const).filter((m) => m <= target);
  const chosen = fits.at(-1) ?? 15;
  return { minutes: chosen, scenes: SCENE_TABLE[chosen] };
}

/** The topics each focus of the weekly rhythm covers. */
export const FOCUS_TOPICS: Record<StudyFocus, readonly Topic[]> = {
  'python-cs50': ['python', 'testing'],
  'cs50-python': ['python', 'testing'],
  sql: ['sql'],
  'git-linux': ['git', 'linux', 'networking'],
  python: ['python'],
  git: ['git'],
  linux: ['linux'],
  cloud: ['cloud'],
  http: ['http'],
  'docker-cicd': ['docker-cicd'],
  networking: ['networking'],
  security: ['security'],
  testing: ['testing'],
  english: ['english'],
  'own-theme': ['theme'],
  review: [],
  special: [],
  rest: [],
};

const byId = (a: EpisodeCandidate, b: EpisodeCandidate) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Study days left this week, counting today (rest days and "rest" in the rhythm do not count). */
export function studyDaysLeft(
  input: Pick<DirectorInput, 'today' | 'rhythm' | 'restWeekdays'>,
): number {
  const sunday = addDays(startOfIsoWeek(input.today), 6);
  let count = 0;
  for (let day = input.today; day <= sunday; day = addDays(day, 1)) {
    const weekday = isoWeekday(day);
    const focus = input.rhythm[String(weekday) as WeekdayKey];
    if (!input.restWeekdays.includes(weekday) && focus !== 'rest') count++;
  }
  return count;
}

interface Scored {
  candidate: EpisodeCandidate;
  score: number;
  reasons: Reason[];
}

function scoreCandidate(
  candidate: EpisodeCandidate,
  input: DirectorInput,
  focus: StudyFocus,
): Scored {
  const reasons: Reason[] = [];
  let score = 0;
  const topics = FOCUS_TOPICS[focus];
  if (topics.includes(candidate.topic)) {
    score += RHYTHM_BONUS;
    reasons.push({
      code: 'rhythm',
      params: { weekday: isoWeekday(input.today), focus, topic: candidate.topic },
    });
  }
  const mastery = input.mastery[candidate.topic] ?? 0;
  score += 5 - mastery;
  const due = input.dueCards[candidate.topic] ?? 0;
  if (due > 0) {
    score += Math.min(3, Math.floor(due / 5));
    reasons.push({ code: 'due-cards', params: { count: due, topic: candidate.topic } });
  }
  if (candidate.daysBehind >= 7) {
    score += Math.min(3, Math.floor(candidate.daysBehind / 7));
    reasons.push({
      code: 'behind',
      params: { days: candidate.daysBehind, topic: candidate.topic },
    });
  }
  if (candidate.milestoneSoon) {
    score += MILESTONE_BONUS;
    reasons.push({ code: 'milestone', params: { topic: candidate.topic } });
  }
  return { candidate, score, reasons };
}

export function directEpisode(input: DirectorInput): DirectorResult {
  const weekday = isoWeekday(input.today);
  const focus = input.rhythm[String(weekday) as WeekdayKey];
  const { minutes, scenes } = sceneMinutes(input.episodeMinutes, input.examMode);
  const examReasons: Reason[] = input.examMode ? [{ code: 'exam-mode', params: { minutes } }] : [];

  if (input.candidates.length === 0) {
    return {
      kind: 'nothing',
      episode: null,
      alternative: null,
      minutes,
      scenes: null,
      reasons: [{ code: 'nothing-open', params: {} }],
    };
  }

  // Interleaving: yesterday's topic waits a day, unless it is a project.
  const interleaved = input.candidates.filter(
    (c) =>
      input.yesterdayTopic === null || c.topic !== input.yesterdayTopic || c.kind === 'special',
  );
  const pool = interleaved.length > 0 ? interleaved : [...input.candidates];
  const interleaveReason: Reason[] =
    input.yesterdayTopic && interleaved.length < input.candidates.length
      ? [{ code: 'interleave', params: { topic: input.yesterdayTopic } }]
      : [];

  const regular = pool.filter((c) => c.kind === 'regular' || c.kind === 'reinforcement');
  const ranked = (list: readonly EpisodeCandidate[]) =>
    list
      .map((c) => scoreCandidate(c, input, focus))
      .sort((a, b) => b.score - a.score || byId(a.candidate, b.candidate));

  const best = ranked(regular.length > 0 ? regular : pool)[0]!;
  const pick = (
    episode: EpisodeCandidate,
    reasons: Reason[],
    alternative: EpisodeCandidate | null = null,
  ): DirectorResult => ({
    kind: 'episode',
    episode,
    alternative: alternative && alternative.id !== episode.id ? alternative : null,
    minutes,
    scenes,
    reasons: [...reasons, ...examReasons],
  });

  // 1. Planned rest.
  if (input.restWeekdays.includes(weekday) || focus === 'rest') {
    return {
      kind: 'rest',
      episode: null,
      alternative: best.candidate,
      minutes,
      scenes,
      reasons: [{ code: 'rest-day', params: { weekday } }],
    };
  }

  // 2. Unplugged session.
  const unplugged = pool.filter((c) => c.kind === 'unplugged').sort(byId)[0];
  if (weekday === input.unpluggedWeekday && unplugged) {
    return pick(unplugged, [{ code: 'unplugged-day', params: { weekday } }], best.candidate);
  }

  // 3. Weekend special.
  const special = pool.filter((c) => c.kind === 'special').sort(byId)[0];
  if (weekday >= 6 && special && !input.specialDoneThisWeek) {
    return pick(special, [{ code: 'special-weekend', params: { weekday } }], best.candidate);
  }

  // 4. English at least 3 times a week.
  const missing = ENGLISH_PER_WEEK - input.englishThisWeek;
  const english = ranked(regular.filter((c) => c.topic === 'english'))[0];
  if (missing > 0 && english && missing >= studyDaysLeft(input)) {
    return pick(
      english.candidate,
      [
        { code: 'english-quota', params: { missing, daysLeft: studyDaysLeft(input) } },
        ...english.reasons,
      ],
      best.candidate,
    );
  }

  // 5. The best score.
  const second = ranked(regular).find((s) => s.candidate.id !== best.candidate.id);
  // "The weakest" only when it really is below the others, not in a tie.
  const levels = regular.map((c) => input.mastery[c.topic] ?? 0);
  const weakest = Math.min(...levels);
  const bestLevel = input.mastery[best.candidate.topic] ?? 0;
  const weakReason: Reason[] =
    bestLevel === weakest && Math.max(...levels) > weakest
      ? [{ code: 'weakest', params: { topic: best.candidate.topic, level: weakest } }]
      : [];
  return pick(
    best.candidate,
    [...best.reasons, ...weakReason, ...interleaveReason],
    second?.candidate ?? null,
  );
}
