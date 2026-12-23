import { mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as schema from './schema.ts';
import { MIGRATIONS_DIR, openDatabase, runMigrations, schemaVersion } from './database.ts';
import { listMilestones } from '../repositories/milestones.ts';
import {
  createPerson,
  deletePerson,
  getPerson,
  getSettings,
  saveSettings,
  updateProfile,
} from '../repositories/people.ts';
import { FIXED_NOW, INTERN_PROFILE, freshDatabase } from '../test-helpers.ts';
import { DEFAULT_SETTINGS } from '../../shared/schemas/profile.ts';

const tempDirs: string[] = [];
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('migrations', () => {
  it('apply once, in order, and record the version', () => {
    const database = openDatabase(':memory:');
    expect(runMigrations(database.sqlite)).toEqual([
      '0001',
      '0002',
      '0003',
      '0004',
      '0005',
      '0006',
      '0007',
      '0008',
      '0009',
      '0010',
    ]);
    expect(runMigrations(database.sqlite)).toEqual([]);
    expect(schemaVersion(database.sqlite)).toBe(10);
  });

  it('match the Drizzle schema column by column', () => {
    const { sqlite } = freshDatabase();
    const tables = Object.values(schema) as SQLiteTable[];
    for (const table of tables) {
      const config = getTableConfig(table);
      const sqlColumns = sqlite
        .prepare('SELECT name FROM pragma_table_info(?)')
        .all(config.name)
        .map((row) => String(row.name))
        .sort();
      const drizzleColumns = config.columns.map((c) => c.name).sort();
      expect(drizzleColumns, `table ${config.name}`).toEqual(sqlColumns);
    }
  });

  it('enforce rules with CHECK constraints and foreign keys', async () => {
    const { sqlite, db } = freshDatabase();
    expect(() =>
      sqlite.exec(
        `INSERT INTO streak_day (person_id, local_day, updated_at) VALUES (99, '2027-01-01', 'x')`,
      ),
    ).toThrow(/FOREIGN KEY/);
    const id = await createPerson(db, INTERN_PROFILE, FIXED_NOW);
    expect(() =>
      sqlite.exec(
        `INSERT INTO streak_day (person_id, local_day, minutes, updated_at)
         VALUES (${id}, '2027-01-01', -5, 'x')`,
      ),
    ).toThrow(/CHECK/);
  });

  it('keep a Phase 1 profile as the first person', async () => {
    // A database that only has migration 0001, with the single-profile tables filled in.
    const onlyFirst = mkdtempSync(join(tmpdir(), 'larnape-migrations-'));
    tempDirs.push(onlyFirst);
    copyFileSync(
      join(fileURLToPath(MIGRATIONS_DIR), '0001_initial.sql'),
      join(onlyFirst, '0001_initial.sql'),
    );
    const database = openDatabase(':memory:');
    runMigrations(database.sqlite, onlyFirst);
    database.sqlite.exec(`
      INSERT INTO user_profile VALUES (1, '', 'ADS', 4, '4/MA', '2027-12', '2026-08-01', 'helpdesk',
        'Infra', '', 'hybrid', 30, 7, '[1,2,3,4,5,6]', 'evening', 3, 2, 1, 2,
        '["conversion","portfolio"]', '', '2026-12-11T15:00:00.000Z', '2026-12-11T15:00:00.000Z');
      INSERT INTO settings VALUES (1, 'light', 0, 'system', 3, 5, '[7]', '[]', 25,
        '{"1":"python-cs50","2":"sql","3":"cs50-python","4":"git-linux","5":"review","6":"special","7":"rest"}',
        1, 0, 'x');
      INSERT INTO milestone (id, rule_id, title, kind, date, precision, source, report_status,
        notes, created_at, updated_at)
        VALUES ('recesso', 'recesso', 'Recesso', 'internship', '2027-08-01', 'day', 'Lei', 'cited',
        'Combinar com o gestor.', 'x', 'x');
    `);

    expect(runMigrations(database.sqlite)).toEqual([
      '0002',
      '0003',
      '0004',
      '0005',
      '0006',
      '0007',
      '0008',
      '0009',
      '0010',
    ]);
    const person = await getPerson(database.db, 1);
    expect(person).toMatchObject({ id: 1, name: 'Você', onboardedAt: '2026-12-11T15:00:00.000Z' });
    expect(person!.profile).toMatchObject({
      version: 2,
      studyStatus: 'higher-ed',
      classGroup: '4/MA',
      workStatus: 'internship',
      workArea: 'helpdesk',
      workHoursPerWeek: 30,
      mainGoal: 'get-hired',
      interests: ['helpdesk'],
      goals: ['portfolio'],
    });
    expect(await getSettings(database.db, 1)).toMatchObject({
      theme: 'light',
      textSize: 'normal',
      episodeMinutes: 25,
    });
    expect((await listMilestones(database.db, 1))[0]).toMatchObject({
      id: 'recesso',
      notes: 'Combinar com o gestor.',
    });
  });
});

describe('people through Drizzle + node:sqlite', () => {
  it('round-trips the profile document and the settings', async () => {
    const { db } = freshDatabase();
    const id = await createPerson(db, INTERN_PROFILE, FIXED_NOW);
    expect(await getSettings(db, id)).toEqual(DEFAULT_SETTINGS);

    const custom = {
      ...DEFAULT_SETTINGS,
      sound: false,
      textSize: 'larger' as const,
      dayRolloverHour: 3 as const,
      restWeekdays: [6, 7] as Array<6 | 7>,
    };
    await saveSettings(db, id, custom, FIXED_NOW);

    const stored = await getPerson(db, id);
    expect(stored).toMatchObject({ name: 'Gus', onboardedAt: FIXED_NOW.toISOString() });
    expect(stored?.profile).toEqual(INTERN_PROFILE);
    expect(await getSettings(db, id)).toEqual(custom);
  });

  it('keeps the onboarding date when the profile is edited later', async () => {
    const { db } = freshDatabase();
    const id = await createPerson(db, INTERN_PROFILE, FIXED_NOW);
    await updateProfile(
      db,
      id,
      { ...INTERN_PROFILE, displayName: 'Gustavo', semester: 5 },
      new Date('2027-02-01T12:00:00Z'),
    );
    const stored = await getPerson(db, id);
    expect(stored).toMatchObject({ name: 'Gustavo', onboardedAt: FIXED_NOW.toISOString() });
    expect(stored?.profile.semester).toBe(5);
  });

  it('removes a person with everything that belongs to them', async () => {
    const { db, sqlite } = freshDatabase();
    const id = await createPerson(db, INTERN_PROFILE, FIXED_NOW);
    await saveSettings(db, id, DEFAULT_SETTINGS, FIXED_NOW);
    expect(await deletePerson(db, id)).toBe(true);
    expect(await getPerson(db, id)).toBeNull();
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM settings').get()?.n).toBe(0);
    expect(await deletePerson(db, id)).toBe(false);
  });
});
