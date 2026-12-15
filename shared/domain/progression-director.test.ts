import { describe, expect, it } from 'vitest';
import { DEFAULT_RHYTHM } from './catalog.ts';
import {
  directEpisode,
  sceneMinutes,
  studyDaysLeft,
  type DirectorInput,
  type EpisodeCandidate,
  type Topic,
} from './director.ts';
import {
  openActivities,
  paceOf,
  unlockStates,
  type Activity,
  type ActivityProgress,
} from './progression.ts';

const TRAIL: Activity[] = [
  { id: 'sql-1', track: 'sql', plannedBy: '2027-01-05' },
  { id: 'sql-2', track: 'sql', plannedBy: '2027-01-12' },
  { id: 'sql-3', track: 'sql', plannedBy: '2027-01-19' },
  { id: 'py-1', track: 'python', plannedBy: '2027-01-04' },
  { id: 'py-2', track: 'python', plannedBy: '2027-01-11' },
  { id: 'arc1-special', track: 'project', requires: ['sql-2', 'py-2'] },
];

const progress = (entries: Record<string, ActivityProgress['status']>) =>
  new Map(Object.entries(entries).map(([id, status]) => [id, { status }]));

describe('progression by completion', () => {
  it('opens only the first activity of each track at the start, whatever the date', () => {
    const states = unlockStates(TRAIL, new Map());
    expect(states.map((s) => `${s.activity.id}:${s.state}`)).toEqual([
      'sql-1:available',
      'sql-2:locked',
      'sql-3:locked',
      'py-1:available',
      'py-2:locked',
      'arc1-special:locked',
    ]);
    expect(states.find((s) => s.activity.id === 'arc1-special')!.waitingFor).toEqual([
      'sql-2',
      'py-2',
    ]);
  });

  it('opens the next one when the previous is done, and a project when all its parts are', () => {
    const halfway = unlockStates(TRAIL, progress({ 'sql-1': 'done', 'py-1': 'done' }));
    expect(openActivities(halfway).map((a) => a.id)).toEqual(['sql-2', 'py-2']);

    const ready = unlockStates(
      TRAIL,
      progress({ 'sql-1': 'done', 'sql-2': 'done', 'py-1': 'done', 'py-2': 'done' }),
    );
    expect(openActivities(ready).map((a) => a.id)).toEqual(['sql-3', 'arc1-special']);
  });

  it('treats an activity skipped by the placement test as done', () => {
    const states = unlockStates(TRAIL, progress({ 'sql-1': 'skipped' }));
    expect(states.find((s) => s.activity.id === 'sql-2')!.state).toBe('available');
    expect(states.find((s) => s.activity.id === 'sql-1')!.state).toBe('skipped');
  });

  it('shows mastered and in-progress activities', () => {
    const states = unlockStates(
      TRAIL,
      new Map<string, ActivityProgress>([
        ['sql-1', { status: 'done', mastered: true }],
        ['sql-2', { status: 'in-progress' }],
      ]),
    );
    expect(states.slice(0, 2).map((s) => s.state)).toEqual(['mastered', 'in-progress']);
  });

  it('measures the pace against the suggested dates without blocking anything', () => {
    const states = unlockStates(TRAIL, progress({ 'sql-1': 'done' }));
    // sql-2 was suggested for Jan 12; on Jan 20 it is 8 days late, but still open.
    expect(paceOf(states, 'sql', '2027-01-20')).toEqual({
      daysBehind: 8,
      done: 1,
      plannedSoFar: 3,
    });
    expect(paceOf(states, 'sql', '2027-01-08').daysBehind).toBe(-4);
  });
});

const BASE: DirectorInput = {
  today: '2027-01-05', // Tuesday: SQL in the default rhythm
  rhythm: DEFAULT_RHYTHM,
  unpluggedWeekday: 5,
  restWeekdays: [7],
  episodeMinutes: 40,
  examMode: false,
  candidates: [],
  mastery: {},
  dueCards: {},
  yesterdayTopic: null,
  englishThisWeek: 3,
  specialDoneThisWeek: false,
};

const episode = (id: string, topic: Topic, kind: EpisodeCandidate['kind'] = 'regular') => ({
  id,
  topic,
  kind,
  daysBehind: 0,
});

describe('director', () => {
  const candidates = [episode('py-2', 'python'), episode('sql-2', 'sql'), episode('git-1', 'git')];

  it('follows the rhythm of the day and explains why', () => {
    const result = directEpisode({ ...BASE, candidates, mastery: { sql: 2, python: 2, git: 2 } });
    expect(result.episode?.id).toBe('sql-2');
    expect(result.reasons.map((r) => r.code)).toContain('rhythm');
    expect(result.minutes).toBe(40);
    expect(result.scenes).toEqual({
      previously: 3,
      rehearsal: 6,
      content: 13,
      practice: 15,
      finalCut: 3,
    });
  });

  it('is deterministic for the same state', () => {
    const input = { ...BASE, candidates, mastery: { sql: 1, python: 1 } };
    expect(directEpisode(input)).toEqual(directEpisode(input));
  });

  it('gives different answers for different histories', () => {
    // On a review day (Friday is unplugged, so use Wednesday with "review" in the rhythm).
    const review = { ...BASE.rhythm, '3': 'review' as const };
    const weakPython = directEpisode({
      ...BASE,
      today: '2027-01-06',
      rhythm: review,
      candidates,
      mastery: { sql: 4, python: 0, git: 4 },
    });
    const weakGit = directEpisode({
      ...BASE,
      today: '2027-01-06',
      rhythm: review,
      candidates,
      mastery: { sql: 4, python: 4, git: 0 },
    });
    expect(weakPython.episode?.id).toBe('py-2');
    expect(weakGit.episode?.id).toBe('git-1');
    expect(weakGit.reasons).toContainEqual({ code: 'weakest', params: { topic: 'git', level: 0 } });
  });

  it('interleaves: yesterday’s topic waits a day', () => {
    const result = directEpisode({ ...BASE, candidates, yesterdayTopic: 'sql' });
    expect(result.episode?.topic).not.toBe('sql');
    expect(result.reasons.map((r) => r.code)).toContain('interleave');
  });

  it('only picks open episodes: with nothing open there is nothing to pick', () => {
    const states = unlockStates(TRAIL, new Map());
    const open = openActivities(states).map((a) =>
      episode(a.id, a.track === 'python' ? 'python' : 'sql'),
    );
    const result = directEpisode({ ...BASE, candidates: open });
    expect(['sql-1', 'py-1']).toContain(result.episode?.id);
    expect(directEpisode({ ...BASE, candidates: [] }).kind).toBe('nothing');
  });

  it('puts the unplugged session first on its weekday', () => {
    const result = directEpisode({
      ...BASE,
      today: '2027-01-08', // Friday
      candidates: [...candidates, episode('unplugged-1', 'sql', 'unplugged')],
    });
    expect(result.episode?.id).toBe('unplugged-1');
    expect(result.alternative).not.toBeNull();
  });

  it('highlights the weekend special until it is done', () => {
    const withSpecial = [...candidates, episode('arc1-special', 'sql', 'special')];
    const saturday = { ...BASE, today: '2027-01-09', candidates: withSpecial };
    expect(directEpisode(saturday).episode?.id).toBe('arc1-special');
    expect(directEpisode({ ...saturday, specialDoneThisWeek: true }).episode?.kind).toBe('regular');
  });

  it('makes room for English 3 times a week', () => {
    // Thursday Jan 7: Thu, Fri and Sat are left (Sunday is rest). No English yet.
    const input = {
      ...BASE,
      today: '2027-01-07',
      englishThisWeek: 0,
      candidates: [...candidates, episode('en-1', 'english')],
    };
    expect(studyDaysLeft(input)).toBe(3);
    const result = directEpisode(input);
    expect(result.episode?.id).toBe('en-1');
    expect(result.reasons[0]).toEqual({
      code: 'english-quota',
      params: { missing: 3, daysLeft: 3 },
    });
  });

  it('suggests resting on a planned rest day, with an option to study anyway', () => {
    const result = directEpisode({ ...BASE, today: '2027-01-10', candidates });
    expect(result.kind).toBe('rest');
    expect(result.alternative).not.toBeNull();
  });

  it('halves the episode in exam mode', () => {
    expect(sceneMinutes(40, true).minutes).toBe(15);
    expect(sceneMinutes(60, true).minutes).toBe(25);
    const result = directEpisode({ ...BASE, candidates, examMode: true });
    expect(result.reasons).toContainEqual({ code: 'exam-mode', params: { minutes: 15 } });
  });

  it('favors due cards, a late pace and a near milestone', () => {
    const review = { ...BASE.rhythm, '3': 'review' as const };
    const result = directEpisode({
      ...BASE,
      today: '2027-01-06',
      rhythm: review,
      mastery: { sql: 3, python: 3, git: 3 },
      dueCards: { git: 15 },
      candidates: [
        episode('py-2', 'python'),
        episode('sql-2', 'sql'),
        { ...episode('git-1', 'git'), daysBehind: 14, milestoneSoon: true },
      ],
    });
    expect(result.episode?.id).toBe('git-1');
    expect(result.reasons.map((r) => r.code)).toEqual(['due-cards', 'behind', 'milestone']);
  });
});
