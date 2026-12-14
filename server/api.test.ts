import { describe, expect, it } from 'vitest';
import {
  INTERN_PROFILE,
  SAMPLE_ONBOARDING,
  SWITCHER_PROFILE,
  THEME_PROFILE,
  freshDatabase,
  testApp,
} from './test-helpers.ts';
import type { Milestone, PlanResponse } from '../shared/schemas/api.ts';
import { DEFAULT_SETTINGS } from '../shared/schemas/profile.ts';

const byId = (list: Milestone[]) => Object.fromEntries(list.map((m) => [m.id, m]));

describe('onboarding', () => {
  it('starts with nobody and no active person', async () => {
    const { call } = await testApp();
    const { json } = await call('GET', '/api/state');
    expect(json).toEqual({ today: '2026-12-11', people: [], person: null });
  });

  it('rejects an invalid profile with readable messages', async () => {
    const { call } = await testApp();
    const bad = {
      ...SAMPLE_ONBOARDING,
      profile: { ...INTERN_PROFILE, internshipStart: '2026-02-30', preferredDays: [] },
    };
    const { status, json } = await call('POST', '/api/people', bad);
    expect(status).toBe(400);
    const paths = json.issues.map((i: { path: string }) => i.path);
    expect(paths).toEqual(
      expect.arrayContaining(['profile.internshipStart', 'profile.preferredDays']),
    );
  });

  it('checks the rules that depend on the situation', async () => {
    const { call } = await testApp();
    const bad = {
      ...SAMPLE_ONBOARDING,
      profile: { ...SWITCHER_PROFILE, mainGoal: 'get-hired', interests: ['other'] },
    };
    const { status, json } = await call('POST', '/api/people', bad);
    expect(status).toBe(400);
    expect(json.issues).toEqual(
      expect.arrayContaining([
        {
          path: 'profile.mainGoal',
          message: 'A efetivação vale para quem está estagiando. Escolha outro objetivo.',
        },
        { path: 'profile.otherTheme', message: 'Conte qual é o seu tema.' },
      ]),
    );
  });

  it('creates the first person and generates the plan with real dates', async () => {
    const { call } = await testApp();
    const created = await call('POST', '/api/people', SAMPLE_ONBOARDING);
    expect(created).toMatchObject({ status: 201, json: { id: 1 } });

    // With only one person, the header is optional.
    const state = await call('GET', '/api/state');
    expect(state.json.people).toEqual([{ id: 1, name: 'Gus' }]);
    expect(state.json.person).toMatchObject({ id: 1, name: 'Gus' });
    expect(state.json.person.profile.classGroup).toBe('4/MA');

    const { json } = await call('GET', '/api/plan');
    const plan = json as PlanResponse;
    expect(plan.planStart).toBe('2026-12-11');
    expect(plan.plan.seasons.map((s) => s.id)).toEqual(['s0', 's1', 's2', 's3', 's4']);
    expect(plan.plan.priorities[0]!.id).toBe('linux');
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
    const preview = await call('POST', '/api/plan/preview', { profile: INTERN_PROFILE });
    expect(preview.status).toBe(200);
    expect(preview.json.today).toBe('2026-12-11');
    expect(preview.json.plan.deadline).toMatchObject({ date: '2027-12-31', reason: 'graduation' });
    expect(preview.json.milestones.map((m: { id: string }) => m.id)).toContain('cs50-prazo');

    const state = await call('GET', '/api/state');
    expect(state.json.people).toEqual([]);
  });

  it('asks who is studying before any personal data', async () => {
    const { call } = await testApp();
    expect((await call('GET', '/api/plan')).json.error).toBe('no-person');
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    const unknown = await call('GET', '/api/plan', undefined, 42);
    expect(unknown).toMatchObject({ status: 404, json: { error: 'person-not-found' } });
  });
});

describe('several people', () => {
  async function twoPeople() {
    const app = await testApp();
    await app.call('POST', '/api/people', SAMPLE_ONBOARDING);
    await app.call('POST', '/api/people', {
      profile: THEME_PROFILE,
      settings: { ...DEFAULT_SETTINGS, theme: 'light' },
    });
    return app;
  }

  it('keeps each person apart', async () => {
    const { call } = await twoPeople();

    // With two people, nobody is chosen until the request says who.
    const nobody = await call('GET', '/api/state');
    expect(nobody.json.people.map((p: { name: string }) => p.name)).toEqual(['Bia', 'Gus']);
    expect(nobody.json.person).toBeNull();
    expect((await call('GET', '/api/plan')).status).toBe(400);

    const bia = await call('GET', '/api/state', undefined, 2);
    expect(bia.json.person).toMatchObject({ name: 'Bia', settings: { theme: 'light' } });
    const biaPlan = await call('GET', '/api/plan', undefined, 2);
    expect(biaPlan.json.milestones.map((m: Milestone) => m.id)).toEqual(['revisao-do-plano']);
    expect(biaPlan.json.plan.notes[0].code).toBe('no-catalog');

    await call('PATCH', '/api/milestones/recesso', { notes: 'Só do Gus.' }, 1);
    expect((await call('PATCH', '/api/milestones/recesso', { done: true }, 2)).status).toBe(404);
    const gusPlan = await call('GET', '/api/plan', undefined, 1);
    expect(byId(gusPlan.json.milestones)['recesso']!.notes).toBe('Só do Gus.');
  });

  it('removes one person and keeps the other', async () => {
    const { call } = await twoPeople();
    expect((await call('DELETE', '/api/people/2')).status).toBe(200);
    expect((await call('DELETE', '/api/people/2')).status).toBe(404);
    const state = await call('GET', '/api/state');
    expect(state.json.people).toEqual([{ id: 1, name: 'Gus' }]);
    expect(state.json.person.name).toBe('Gus');
  });
});

describe('milestones', () => {
  it('keeps your edits and notes when the profile changes', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);

    const edited = await call('PATCH', '/api/milestones/conversa-criterios', {
      date: '2027-01-20',
      precision: 'day',
    });
    expect(edited.json).toMatchObject({ date: '2027-01-20', edited: true });
    await call('PATCH', '/api/milestones/plano-b', { notes: 'Separar 3 vagas por semana.' });

    // Graduation moves to mid-2028: the plan shifts and recalculates.
    const update = await call('PUT', '/api/profile', {
      profile: { ...INTERN_PROFILE, graduationMonth: '2028-06' },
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

  it('follows a change of situation: internship milestones go, new ones come', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    await call('PUT', '/api/profile', { profile: SWITCHER_PROFILE, recalculateMilestones: true });
    const ids = (await call('GET', '/api/milestones')).json.map((m: Milestone) => m.id);
    expect(ids).toContain('candidaturas');
    expect(ids).toContain('meta');
    expect(ids).not.toContain('recesso');
  });

  it('marks a milestone as done and back', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    const done = await call('PATCH', '/api/milestones/recesso', { done: true });
    expect(done.json.doneAt).toBe('2026-12-11T15:00:00.000Z');
    const undone = await call('PATCH', '/api/milestones/recesso', { done: false });
    expect(undone.json.doneAt).toBeNull();
    expect((await call('PATCH', '/api/milestones/nao-existe', { done: true })).status).toBe(404);
  });
});

describe('backup', () => {
  it('exports and re-imports everyone without loss', async () => {
    const source = await testApp();
    await source.call('POST', '/api/people', SAMPLE_ONBOARDING);
    await source.call('POST', '/api/people', {
      profile: THEME_PROFILE,
      settings: DEFAULT_SETTINGS,
    });
    await source.call('PATCH', '/api/milestones/recesso', { notes: 'Combinar com o gestor.' }, 1);
    const exported = await source.call('GET', '/api/backup');
    expect(exported.headers.get('content-disposition')).toContain('larnape-backup-2026-12-11.json');
    expect(exported.json.tables.person).toHaveLength(2);

    const target = await testApp(freshDatabase());
    const imported = await target.call('POST', '/api/backup', exported.json);
    expect(imported.status).toBe(200);
    expect(imported.json.rows).toBeGreaterThan(10);

    const again = await target.call('GET', '/api/backup');
    expect(again.json.tables).toEqual(exported.json.tables);
    expect((await target.call('GET', '/api/state', undefined, 2)).json.person.name).toBe('Bia');
  });

  it('refuses unknown tables and changes nothing', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    const before = await call('GET', '/api/backup');
    const bad = { ...before.json, tables: { ...before.json.tables, hacker: [{ x: 1 }] } };
    const result = await call('POST', '/api/backup', bad);
    expect(result.status).toBe(422);
    const after = await call('GET', '/api/backup');
    expect(after.json.tables).toEqual(before.json.tables);
  });

  it('rolls back when a row breaks a constraint', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    const before = await call('GET', '/api/backup');
    const broken = structuredClone(before.json);
    broken.tables.settings[0].episode_minutes = 33; // CHECK fails
    expect((await call('POST', '/api/backup', broken)).status).toBe(422);
    expect((await call('GET', '/api/backup')).json.tables).toEqual(before.json.tables);
  });

  it('rolls back when a milestone points to a person that is not in the file', async () => {
    const { call } = await testApp();
    await call('POST', '/api/people', SAMPLE_ONBOARDING);
    const before = await call('GET', '/api/backup');
    const broken = structuredClone(before.json);
    broken.tables.person = [];
    broken.tables.settings = [];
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
