import { describe, expect, it } from 'vitest';
import { SAMPLE_ONBOARDING, THEME_PROFILE, testApp } from './test-helpers.ts';
import type { EpisodeSummary, PlayableEpisode } from '../shared/schemas/episode.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';

async function episodeApp(onboarding = SAMPLE_ONBOARDING) {
  const app = await testApp();
  await app.call('POST', '/api/people', onboarding);
  return app;
}

describe('episodes (Phase 2.4)', () => {
  it('lists the sample episodes with their status', async () => {
    const { call } = await episodeApp();
    const list = (await call('GET', '/api/episodes')).json as EpisodeSummary[];
    expect(list.map((e) => [e.id, e.status])).toEqual([
      ['amostra-sql-select', 'not-started'],
      ['amostra-git-commits', 'not-started'],
    ]);
    expect(list[0]).toMatchObject({ title: 'SELECT e WHERE, o primeiro filtro', sample: true });
  });

  it('serves an episode in the person’s language, with its exercises and scene lengths', async () => {
    const { call } = await episodeApp({
      ...SAMPLE_ONBOARDING,
      settings: { ...DEFAULT_SETTINGS, language: 'en', episodeMinutes: 25 },
    });
    const res = await call('GET', '/api/episodes/amostra-git-commits');
    expect(res.status).toBe(200);
    const { episode, minutes, scenes, examMode } = res.json as PlayableEpisode;
    expect(episode.title).toBe('The first commits');
    expect(episode.rehearsal.map((e) => e.id)).toEqual(['git-status-mostra']);
    expect(episode.practice).toHaveLength(7);
    expect(episode.practice[0]).toMatchObject({ type: 'true-false', answer: false });
    expect(minutes).toBe(25);
    expect(scenes).toEqual({ previously: 2, rehearsal: 4, content: 8, practice: 9, finalCut: 2 });
    expect(examMode).toBe(false);
  });

  it('marks a finished episode as done', async () => {
    const { call } = await episodeApp();
    const session = (
      await call('POST', '/api/sessions', {
        activityId: 'amostra-sql-select',
        kind: 'regular',
      })
    ).json as { id: number };
    await call('POST', `/api/sessions/${session.id}/finish`, {
      minutes: 40,
      scenesCompleted: 5,
      completed: true,
    });
    const list = (await call('GET', '/api/episodes')).json as EpisodeSummary[];
    expect(list[0]!.status).not.toBe('not-started');
  });

  it('hides tech episodes from a person studying another theme', async () => {
    const { call } = await episodeApp({ ...SAMPLE_ONBOARDING, profile: THEME_PROFILE });
    expect((await call('GET', '/api/episodes')).json).toEqual([]);
    expect((await call('GET', '/api/episodes/amostra-sql-select')).status).toBe(404);
  });

  it('answers 404 for an unknown episode', async () => {
    const { call } = await episodeApp();
    expect((await call('GET', '/api/episodes/nada')).status).toBe(404);
  });
});
