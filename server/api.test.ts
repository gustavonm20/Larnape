import { describe, expect, it } from 'vitest';
import { SAMPLE_ONBOARDING, freshDatabase, testApp } from './test-helpers.ts';
import type { Milestone, PlanResponse } from '../shared/schemas/api.ts';

const byId = (list: Milestone[]) => Object.fromEntries(list.map((m) => [m.id, m]));

describe('onboarding', () => {
  it('starts with no profile and default settings', async () => {
    const { call } = await testApp();
    const { json } = await call('GET', '/api/state');
    expect(json).toMatchObject({ onboarded: false, today: '2026-12-11', profile: null });
    expect(json.settings.theme).toBe('dark');
  });

  it('rejects an invalid profile with readable messages', async () => {
    const { call } = await testApp();
    const bad = {
      ...SAMPLE_ONBOARDING,
      profile: { ...SAMPLE_ONBOARDING.profile, internshipStart: '2026-02-30', preferredDays: [] },
    };
    const { status, json } = await call('POST', '/api/onboarding', bad);
    expect(status).toBe(400);
    const paths = json.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining(['profile.internshipStart', 'profile.preferredDays']),
    );
  });

  it('saves the profile and generates the plan with real dates', async () => {
    const { call } = await testApp();
    expect((await call('POST', '/api/onboarding', SAMPLE_ONBOARDING)).status).toBe(201);

    const state = await call('GET', '/api/state');
    expect(state.json.onboarded).toBe(true);
    expect(state.json.profile.classGroup).toBe('4/MA');

    const { json } = await call('GET', '/api/plan');
    const plan = json as PlanResponse;
    expect(plan.planStart).toBe('2026-12-11');
    expect(plan.plan.seasons.map((s) => s.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    const milestones = byId(plan.milestones);
    expect(milestones['cs50-prazo']).toMatchObject({
      date: '2027-06-30',
      reportStatus: 'verified',
      linkVerified: false,
    });
    expect(milestones['plano-b']).toMatchObject({ isEstimate: true });
  });

  it('previews the plan without saving anything', async () => {
    const { call } = await testApp();
    const preview = await call('POST', '/api/plan/preview', { profile: SAMPLE_ONBOARDING.profile });
    expect(preview.status).toBe(200);
    expect(preview.json.today).toBe('2026-12-11');
    expect(preview.json.plan.deadline).toMatchObject({ date: '2027-12-31', reason: 'graduation' });
    expect(preview.json.milestones.map((m: { id: string }) => m.id)).toContain('cs50-prazo');

    const state = await call('GET', '/api/state');
    expect(state.json.onboarded).toBe(false);
    expect((await call('GET', '/api/milestones')).json).toEqual([]);
  });

  it('answers 409 for the plan before onboarding', async () => {
    const { call } = await testApp();
    expect((await call('GET', '/api/plan')).status).toBe(409);
  });
});

describe('milestones', () => {
  it('keeps your edits and notes when the profile changes', async () => {
    const { call } = await testApp();
    await call('POST', '/api/onboarding', SAMPLE_ONBOARDING);

    const edited = await call('PATCH', '/api/milestones/conversa-criterios', {
      date: '2027-01-20',
      precision: 'day',
    });
    expect(edited.json).toMatchObject({ date: '2027-01-20', edited: true });
    await call('PATCH', '/api/milestones/plano-b', { notes: 'Separar 3 vagas por semana.' });

    // Graduation moves to mid-2028: the plan shifts and recalculates.
    const update = await call('PUT', '/api/profile', {
      profile: { ...SAMPLE_ONBOARDING.profile, graduationMonth: '2028-06' },
      recalculateMilestones: true,
    });
    expect(update.status).toBe(200);

    const { json } = await call('GET', '/api/plan');
    const milestones = byId(json.milestones);
    expect(milestones['formatura']!.date).toBe('2028-06-30');
    expect(milestones['conversa-criterios']!.date).toBe('2027-01-20'); // edited, kept
    expect(milestones['plano-b']).toMatchObject({
      date: '2028-02-29',
      notes: 'Separar 3 vagas por semana.',
    });
    expect(json.plan.seasons.map((s: { id: string }) => s.id)).toContain('bridge');
  });

  it('marks a milestone as done and back', async () => {
    const { call } = await testApp();
    await call('POST', '/api/onboarding', SAMPLE_ONBOARDING);
    const done = await call('PATCH', '/api/milestones/recesso', { done: true });
    expect(done.json.doneAt).toBe('2026-12-11T15:00:00.000Z');
    const undone = await call('PATCH', '/api/milestones/recesso', { done: false });
    expect(undone.json.doneAt).toBeNull();
    expect((await call('PATCH', '/api/milestones/nao-existe', { done: true })).status).toBe(404);
  });
});

describe('backup', () => {
  it('exports and re-imports everything without loss', async () => {
    const source = await testApp();
    await source.call('POST', '/api/onboarding', SAMPLE_ONBOARDING);
    await source.call('PATCH', '/api/milestones/recesso', { notes: 'Combinar com o gestor.' });
    const exported = await source.call('GET', '/api/backup');
    expect(exported.headers.get('content-disposition')).toContain('larnape-backup-2026-12-11.json');

    const target = await testApp(freshDatabase());
    const imported = await target.call('POST', '/api/backup', exported.json);
    expect(imported.status).toBe(200);
    expect(imported.json.rows).toBeGreaterThan(10);

    const again = await target.call('GET', '/api/backup');
    expect(again.json.tables).toEqual(exported.json.tables);
  });

  it('refuses unknown tables and changes nothing', async () => {
    const { call } = await testApp();
    await call('POST', '/api/onboarding', SAMPLE_ONBOARDING);
    const before = await call('GET', '/api/backup');
    const bad = { ...before.json, tables: { ...before.json.tables, hacker: [{ x: 1 }] } };
    const result = await call('POST', '/api/backup', bad);
    expect(result.status).toBe(422);
    const after = await call('GET', '/api/backup');
    expect(after.json.tables).toEqual(before.json.tables);
  });

  it('rolls back when a row breaks a constraint', async () => {
    const { call } = await testApp();
    await call('POST', '/api/onboarding', SAMPLE_ONBOARDING);
    const before = await call('GET', '/api/backup');
    const broken = structuredClone(before.json);
    broken.tables.settings[0].episode_minutes = 33; // CHECK fails
    expect((await call('POST', '/api/backup', broken)).status).toBe(422);
    expect((await call('GET', '/api/backup')).json.tables).toEqual(before.json.tables);
  });
});

describe('http basics', () => {
  it('sends security headers and JSON 404s', async () => {
    const { call } = await testApp();
    const result = await call('GET', '/api/nada');
    expect(result.status).toBe(404);
    expect(result.json.error).toBe('not-found');
    expect(result.headers.get('content-security-policy')).toContain(
      'frame-src https://www.youtube-nocookie.com',
    );
  });
});
