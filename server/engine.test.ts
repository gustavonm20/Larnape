import { describe, expect, it } from 'vitest';
import { FIXED_NOW, SAMPLE_ONBOARDING, SWITCHER_PROFILE, testApp } from './test-helpers.ts';
import type { AttemptInput, ProgressSummary } from '../shared/schemas/engine.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';

/** Noon in São Paulo, `days` after FIXED_NOW (a Friday). */
const dayAfter = (days: number) => new Date(FIXED_NOW.getTime() + days * 86_400_000);

function answer(overrides: Partial<AttemptInput> = {}): AttemptInput {
  return {
    sessionId: null,
    exerciseId: 'sql-select-1',
    activityId: 's1-e01',
    topic: 'sql',
    exerciseType: 'multiple-choice',
    difficulty: 2,
    correct: true,
    score: 1,
    confidence: 4,
    aiUse: 'none',
    hintsUsed: 0,
    timeMs: 12_000,
    firstTry: true,
    answer: { choice: 'b' },
    ...overrides,
  };
}

async function engineApp() {
  let now = FIXED_NOW;
  const app = await testApp(undefined, () => now);
  await app.call('POST', '/api/people', SAMPLE_ONBOARDING);
  const setDay = (days: number) => {
    now = dayAfter(days);
  };
  /** Plays a whole session and returns its result. */
  const episode = async (
    activityId: string,
    answers: Array<Partial<AttemptInput>>,
    finish = { minutes: 40, scenesCompleted: 5, completed: true },
  ) => {
    const started = await app.call('POST', '/api/sessions', { activityId, kind: 'regular' });
    const sessionId = started.json.id as number;
    for (const a of answers) {
      const saved = await app.call(
        'POST',
        '/api/attempts',
        answer({ sessionId, activityId, ...a }),
      );
      expect(saved.status).toBe(201);
    }
    return app.call('POST', `/api/sessions/${sessionId}/finish`, finish);
  };
  return { ...app, setDay, episode };
}

describe('learning engine', () => {
  it('turns a finished episode into XP, a study day, progress and mastery', async () => {
    const { call, episode } = await engineApp();
    const result = await episode('s1-e01', [
      { exerciseId: 'a', score: 1, answer: null },
      { exerciseId: 'b', score: 1 },
      { exerciseId: 'c', correct: false, score: 0.5 },
      { exerciseId: 'c', correct: true, score: 1, firstTry: false },
    ]);
    expect(result.status).toBe(200);
    // 5 scenes (50) + 2 first tries (4) + episode (20) + full goal of the day (15).
    expect(result.json.xp.map((g: { type: string }) => g.type)).toEqual([
      'scene',
      'firstTryItem',
      'episode',
      'dailyGoal',
    ]);
    expect(result.json).toMatchObject({ totalXp: 89, activityDone: true, mastered: true });
    expect(result.json.level).toMatchObject({ number: 1, name: 'Figuração' });

    const progress = (await call('GET', '/api/progress')).json as ProgressSummary;
    expect(progress.today).toBe('2026-12-11');
    expect(progress.xp.total).toBe(89);
    expect(progress.daily).toMatchObject({ current: 1, today: 'met' });
    expect(progress.daily.recent.at(-1)).toEqual({ day: '2026-12-11', kind: 'met', minutes: 40 });
    expect(progress.weekly.thisWeek.minutes).toBe(40);
    expect(progress.mastery).toEqual([
      expect.objectContaining({ topic: 'sql', evidence: 4, lastPractice: '2026-12-11' }),
    ]);

    const activities = await call('GET', '/api/activities');
    expect(activities.json).toEqual([
      expect.objectContaining({ activityId: 's1-e01', status: 'done', mastered: true }),
    ]);
  });

  it('gives the full-goal XP once a day and never undoes a finished activity', async () => {
    const { call, episode } = await engineApp();
    await episode('s1-e01', [{}]);
    const second = await episode('s1-e01', [{ score: 0.2, correct: false }], {
      minutes: 10,
      scenesCompleted: 1,
      completed: false,
    });
    expect(second.json.xp).toEqual([{ type: 'scene', amount: 10 }]);
    expect(second.json).toMatchObject({ activityDone: true, mastered: true });
    const [activity] = (await call('GET', '/api/activities')).json;
    expect(activity.bestScore).toBe(1);
  });

  it('pays the scenes of a lesson once, even when it is left and resumed', async () => {
    const { episode } = await engineApp();
    const left = { minutes: 1, scenesCompleted: 2, completed: false };
    const sceneXp = (r: { json: { xp: { type: string; amount: number }[] } }) =>
      r.json.xp.find((g) => g.type === 'scene')?.amount ?? 0;
    expect(sceneXp(await episode('s1-e01', [], left))).toBe(20);
    expect(sceneXp(await episode('s1-e01', [], left))).toBe(0);
    const finish = { minutes: 1, scenesCompleted: 5, completed: true };
    expect(sceneXp(await episode('s1-e01', [], finish))).toBe(30);
    // Finished: doing the whole lesson again is worth the points again.
    expect(sceneXp(await episode('s1-e01', [], finish))).toBe(50);
  });

  it('looks at every visit of a lesson before saying it is mastered', async () => {
    const { episode } = await engineApp();
    const wrong = { correct: false, score: 0 };
    await episode(
      's1-e01',
      [
        { exerciseId: 'a', ...wrong },
        { exerciseId: 'b', ...wrong },
      ],
      {
        minutes: 5,
        scenesCompleted: 2,
        completed: false,
      },
    );
    const resumed = await episode('s1-e01', [{ exerciseId: 'c' }]);
    expect(resumed.json).toMatchObject({ activityDone: true, mastered: false });
    const again = await episode('s1-e01', [{ exerciseId: 'a' }, { exerciseId: 'b' }]);
    expect(again.json.mastered).toBe(true);
  });

  it('keeps answers solved by an AI out of mastery and first-try XP', async () => {
    const { call, episode } = await engineApp();
    const result = await episode('s1-e01', [{ aiUse: 'solution' }], {
      minutes: 15,
      scenesCompleted: 1,
      completed: false,
    });
    expect(result.json.xp).toEqual([{ type: 'scene', amount: 10 }]);
    expect((await call('GET', '/api/progress')).json.mastery).toEqual([]);
  });

  it('counts the streak over days, with Sunday as planned rest', async () => {
    const { call, episode, setDay } = await engineApp();
    await episode('s1-e01', [{}], { minutes: 12, scenesCompleted: 0, completed: false }); // Fri
    setDay(1);
    await episode('s1-e01', [{}], { minutes: 0, scenesCompleted: 1, completed: false }); // Sat
    setDay(3); // Sunday was rest; Monday has nothing yet
    let progress = (await call('GET', '/api/progress')).json as ProgressSummary;
    expect(progress.daily).toMatchObject({ current: 2, today: 'pending' });
    expect(progress.daily.recent.map((d) => d.kind)).toEqual(['met', 'met', 'rest', 'pending']);

    setDay(4); // Monday was missed
    progress = (await call('GET', '/api/progress')).json as ProgressSummary;
    expect(progress.daily).toMatchObject({ current: 0, best: 2 });
    expect(progress.today).toBe('2026-12-15');
  });

  it('refuses unknown, finished and other people’s sessions', async () => {
    const { call, episode } = await engineApp();
    const finished = await episode('s1-e01', []);
    expect(finished.status).toBe(200);
    const again = await call('POST', '/api/sessions/1/finish', {
      minutes: 1,
      scenesCompleted: 0,
      completed: false,
    });
    expect(again).toMatchObject({ status: 409, json: { error: 'finished' } });
    const late = await call('POST', '/api/attempts', answer({ sessionId: 1 }));
    expect(late.status).toBe(409);
    const unknown = await call('POST', '/api/sessions/99/finish', {
      minutes: 1,
      scenesCompleted: 0,
      completed: false,
    });
    expect(unknown.status).toBe(404);

    await call('POST', '/api/people', { ...SAMPLE_ONBOARDING, profile: SWITCHER_PROFILE });
    const open = await call('POST', '/api/sessions', { activityId: 'x', kind: 'regular' }, 1);
    const stolen = await call(
      'POST',
      `/api/sessions/${open.json.id}/finish`,
      { minutes: 1, scenesCompleted: 0, completed: false },
      2,
    );
    expect(stolen.status).toBe(404);
    expect((await call('GET', '/api/progress', undefined, 2)).json.xp.total).toBe(0);
  });

  it('validates answers', async () => {
    const { call } = await engineApp();
    const bad = await call(
      'POST',
      '/api/attempts',
      answer({ score: 2, exerciseType: 'essay' as never }),
    );
    expect(bad.status).toBe(400);
    const paths = bad.json.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(expect.arrayContaining(['score', 'exerciseType']));
  });

  it('skips an activity, unless it is already finished', async () => {
    const { call, episode } = await engineApp();
    const skipped = await call('POST', '/api/activities/s0-e01/skip');
    expect(skipped.json).toEqual([
      expect.objectContaining({ activityId: 's0-e01', status: 'skipped', mastered: false }),
    ]);
    await episode('s1-e01', [{}]);
    const after = await call('POST', '/api/activities/s1-e01/skip');
    expect(after.json[1]).toMatchObject({ activityId: 's1-e01', status: 'done' });
  });

  it('keeps the progress in the backup', async () => {
    const { call, episode } = await engineApp();
    await episode('s1-e01', [{}]);
    const backup = (await call('GET', '/api/backup')).json;
    expect(Object.keys(backup.tables)).toEqual(
      expect.arrayContaining(['study_session', 'attempt', 'activity_progress', 'xp_event']),
    );
    await call('DELETE', '/api/people/1');
    expect((await call('GET', '/api/state')).json.people).toEqual([]);
    expect((await call('POST', '/api/backup', backup)).status).toBe(200);
    expect((await call('GET', '/api/progress')).json.xp.total).toBe(87);
  });

  it('counts a review sitting for the day, without episode XP or activity progress', async () => {
    const { call } = await engineApp();
    const started = await call('POST', '/api/sessions', { activityId: 'ensaios', kind: 'review' });
    const result = await call('POST', `/api/sessions/${started.json.id}/finish`, {
      minutes: 12,
      scenesCompleted: 3,
      completed: true,
    });
    expect(result.json).toMatchObject({ xp: [], activityDone: false, mastered: false });
    expect((await call('GET', '/api/activities')).json).toEqual([]);
    const progress = (await call('GET', '/api/progress')).json as ProgressSummary;
    expect(progress.daily).toMatchObject({ current: 1, today: 'met' });
  });

  it('uses the half goal on exam days', async () => {
    const { call, episode } = await engineApp();
    await call('PUT', '/api/settings', {
      ...DEFAULT_SETTINGS,
      examPeriods: [{ start: '2026-12-10', end: '2026-12-12', label: 'Provas' }],
    });
    const result = await episode('s1-e01', [], {
      minutes: 20,
      scenesCompleted: 0,
      completed: false,
    });
    expect(result.json.xp).toEqual([{ type: 'dailyGoal', amount: 15 }]);
  });
});
