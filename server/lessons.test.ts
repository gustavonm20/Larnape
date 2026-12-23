import { describe, expect, it } from 'vitest';
import { SAMPLE_ONBOARDING, THEME_PROFILE, testApp } from './test-helpers.ts';
import { lessonExercises } from '../shared/schemas/content.ts';
import type {
  ExerciseView,
  LessonPage,
  PracticeRound,
  StudyToday,
  TopicPage,
} from '../shared/schemas/lesson.ts';
import type { DayReport } from '../shared/schemas/report.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';
import { loadContent } from './content/load.ts';
import { CONTENT_DIR } from './test-helpers.ts';

const content = await loadContent(CONTENT_DIR);
const LESSON = 'sql-select-where';

async function studyApp(onboarding = SAMPLE_ONBOARDING, now?: () => Date) {
  const app = await testApp(undefined, now);
  await app.call('POST', '/api/people', onboarding);
  const get = async <T>(path: string) => (await app.call('GET', path)).json as T;
  const start = async (activityId: string, kind = 'regular') =>
    ((await app.call('POST', '/api/sessions', { activityId, kind })).json as { id: number }).id;
  const answer = (
    exercise: Pick<ExerciseView, 'id' | 'topic' | 'type' | 'difficulty'>,
    correct: boolean,
    sessionId: number | null,
    activityId: string | null = LESSON,
  ) =>
    app.call('POST', '/api/attempts', {
      sessionId,
      exerciseId: exercise.id,
      activityId,
      topic: exercise.topic,
      exerciseType: exercise.type,
      difficulty: exercise.difficulty,
      correct,
      score: correct ? 1 : 0,
      confidence: null,
      aiUse: 'none',
      hintsUsed: 0,
      timeMs: 4000,
      firstTry: true,
      answer: null,
    });
  const finish = (id: number, completed = true, minutes = 15) =>
    app.call('POST', `/api/sessions/${id}/finish`, {
      minutes,
      scenesCompleted: completed ? 5 : 2,
      completed,
    });
  return { ...app, get, start, answer, finish };
}

describe('what to study today', () => {
  it('offers every topic with lessons and says which one is suggested, with the reason', async () => {
    const { get } = await studyApp();
    const study = await get<StudyToday>('/api/study');
    const topics = new Set(content.lessons.map((l) => l.topic));
    expect(new Set(study.topics.map((t) => t.topic))).toEqual(topics);
    expect(study.recommended).toBe(study.topics[0]!.topic);
    expect(study.topics[0]!.reasons.length).toBeGreaterThan(0);
    for (const topic of study.topics) {
      expect(topic.done).toBe(0);
      expect(topic.next).not.toBeNull();
    }
  });

  it('is open to a person whose theme is not technology too', async () => {
    const { get } = await studyApp({ ...SAMPLE_ONBOARDING, profile: THEME_PROFILE });
    expect((await get<StudyToday>('/api/study')).topics.length).toBeGreaterThan(0);
    expect((await get<LessonPage>(`/api/lessons/${LESSON}`)).lesson.id).toBe(LESSON);
  });

  it('puts a lesson already begun as the next one of its topic', async () => {
    const { get, start, finish } = await studyApp();
    const second = content.lessons.filter((l) => l.topic === 'sql')[1];
    if (!second) return;
    await finish(await start(second.id), false);
    const sql = (await get<StudyToday>('/api/study')).topics.find((t) => t.topic === 'sql')!;
    expect(sql.next).toMatchObject({ id: second.id, status: 'in-progress' });
    expect(sql.reasons.map((r) => r.code)).toContain('begun');
  });
});

describe('topics and lessons', () => {
  it('serves the page of a topic in the person’s language', async () => {
    const { get } = await studyApp({
      ...SAMPLE_ONBOARDING,
      settings: { ...DEFAULT_SETTINGS, language: 'en' },
    });
    const page = await get<TopicPage>('/api/topics/sql');
    expect(page.lessons[0]).toMatchObject({
      id: LESSON,
      group: 'Querying data',
      title: 'Get only what matters with SELECT and WHERE',
      status: 'not-started',
    });
    expect(page.lessons[0]!.minutes).toBeGreaterThanOrEqual(5);
    expect(page.videos.every((v) => typeof v.why === 'string')).toBe(true);
  });

  it('serves any lesson, in any order, and marks it as done when finished', async () => {
    const { get, start, finish } = await studyApp();
    const last = content.lessons.filter((l) => l.topic === 'sql').at(-1)!;
    expect((await get<LessonPage>(`/api/lessons/${last.id}`)).status).toBe('not-started');
    await finish(await start(last.id));
    const page = await get<LessonPage>(`/api/lessons/${last.id}`);
    expect(page.status).toBe('done');
    // The next one is one that is still to do, even if it comes before in the list.
    if (last.id !== LESSON) expect(page.next?.id).toBe(LESSON);
  });

  it('answers 404 for an unknown topic or lesson', async () => {
    const { call } = await studyApp();
    expect((await call('GET', '/api/topics/nada')).status).toBe(404);
    expect((await call('GET', '/api/lessons/nada')).status).toBe(404);
    expect((await call('GET', '/api/practice/nada')).status).toBe(404);
  });
});

describe('practice', () => {
  it('brings back what was wrong and changes from one round to the next', async () => {
    const { get, answer } = await studyApp();
    const first = await get<PracticeRound>('/api/practice/sql');
    expect(first.exercises).toHaveLength(10);
    expect(first.exercises.every((e) => e.topic === 'sql')).toBe(true);
    const [missed, ...rest] = first.exercises;
    await answer(missed!, false, null, null);
    for (const exercise of rest) await answer(exercise, true, null, null);
    const second = await get<PracticeRound>('/api/practice/sql');
    expect(second.exercises.map((e) => e.id)).toContain(missed!.id);
    expect(second.exercises.map((e) => e.id)).not.toEqual(first.exercises.map((e) => e.id));
  });

  it('mixes only what was studied, and a round marks no lesson as done', async () => {
    const { get, start, finish } = await studyApp();
    expect((await get<PracticeRound>('/api/practice/mixed')).exercises).toEqual([]);
    await finish(await start(LESSON));
    const own = new Set(
      lessonExercises(content.lessons.find((l) => l.id === LESSON)!).map((e) => e.id),
    );
    const mixed = await get<PracticeRound>('/api/practice/mixed');
    expect(mixed.exercises.length).toBeGreaterThan(0);
    expect(mixed.exercises.every((e) => own.has(e.id))).toBe(true);
    await finish(await start('treino-sql', 'reinforcement'));
    const activities = await get<Array<{ activityId: string }>>('/api/activities');
    expect(activities.map((a) => a.activityId)).toEqual([LESSON]);
  });
});

describe('the report of the day', () => {
  it('says what was studied and learned', async () => {
    const { get, start, answer, finish } = await studyApp();
    const { lesson } = await get<LessonPage>(`/api/lessons/${LESSON}`);
    const session = await start(LESSON);
    await answer(lesson.practice[0]!, true, session);
    await answer(lesson.practice[1]!, false, session);
    await finish(session);
    const { study } = await get<DayReport>('/api/report');
    expect(study).toMatchObject({
      minutes: 15,
      lessons: [{ id: LESSON, topic: 'sql', title: lesson.title, takeaways: lesson.takeaways }],
      started: [],
      exercises: { right: 1, total: 2, byTopic: [{ topic: 'sql', right: 1, total: 2 }] },
    });
    expect(study.xp).toBeGreaterThan(0);
  });

  it('does not call "in progress" a lesson finished on another day', async () => {
    let now = new Date('2026-12-10T15:00:00Z');
    const { get, start, finish } = await studyApp(SAMPLE_ONBOARDING, () => now);
    await finish(await start(LESSON), false);
    now = new Date('2026-12-11T15:00:00Z');
    await finish(await start(LESSON));
    now = new Date('2026-12-12T15:00:00Z');
    await finish(await start(LESSON), false);
    expect((await get<DayReport>('/api/report')).study).toMatchObject({ lessons: [], started: [] });
    const first = await get<DayReport>('/api/report?day=2026-12-10');
    expect(first.study.started.map((l) => l.id)).toEqual([LESSON]);
  });

  it('says what was done at work', async () => {
    const { get, call } = await studyApp();
    const ticket = async (title: string, room: string) =>
      ((await call('POST', '/api/work/tickets', { title, room })).json as { id: number }).id;
    const printer = await ticket('Impressora não puxa papel', 'Sala 12');
    await ticket('Monitor piscando', 'Recepção');
    await call('PATCH', `/api/work/tickets/${printer}`, { status: 'resolved', minutes: 20 });
    await call('POST', '/api/work/notes', {
      id: '0b8f4c1e-3a51-4f0e-9a57-0d1f6f1d2c3a',
      body: '- [ ] Pedir toner\nNo armário não tem.',
    });
    const { work } = await get<DayReport>('/api/report');
    expect(work.created.map((t) => [t.title, t.room, t.status])).toEqual([
      ['Impressora não puxa papel', 'Sala 12', 'resolved'],
      ['Monitor piscando', 'Recepção', 'new'],
    ]);
    expect(work.resolved.map((t) => t.id)).toEqual([printer]);
    expect(work.updated).toEqual([]);
    expect(work.notes.map((n) => n.title)).toEqual(['Pedir toner']);
    expect(work.minutes).toBe(20);
  });

  it('keeps each day apart and refuses a day that has not come', async () => {
    let now = new Date('2026-12-10T15:00:00Z');
    const { get, call } = await studyApp(SAMPLE_ONBOARDING, () => now);
    await call('POST', '/api/work/tickets', { title: 'De ontem', room: 'Sala 1' });
    now = new Date('2026-12-11T15:00:00Z');
    await call('POST', '/api/work/tickets/1/comments', { text: 'Troquei o cabo.' });
    const today = await get<DayReport>('/api/report');
    expect(today).toMatchObject({ day: '2026-12-11', work: { created: [] } });
    expect(today.work.updated.map((t) => t.title)).toEqual(['De ontem']);
    const before = await get<DayReport>('/api/report?day=2026-12-10');
    expect(before.work.created.map((t) => t.title)).toEqual(['De ontem']);
    expect((await call('GET', '/api/report?day=2026-12-12')).status).toBe(400);
    expect((await call('GET', '/api/report?day=ontem')).status).toBe(400);
  });
});
