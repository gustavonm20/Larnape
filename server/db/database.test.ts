import { describe, expect, it } from 'vitest';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import * as schema from './schema.ts';
import { openDatabase, runMigrations, schemaVersion } from './database.ts';
import { getProfile, getSettings, saveProfile, saveSettings } from '../repositories/profile.ts';
import { FIXED_NOW, SAMPLE_ONBOARDING, freshDatabase } from '../test-helpers.ts';
import { DEFAULT_SETTINGS } from '../../shared/schemas/profile.ts';

describe('migrations', () => {
  it('apply once, in order, and record the version', () => {
    const database = openDatabase(':memory:');
    expect(runMigrations(database.sqlite)).toEqual(['0001']);
    expect(runMigrations(database.sqlite)).toEqual([]);
    expect(schemaVersion(database.sqlite)).toBe(1);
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

  it('enforce rules with CHECK constraints', () => {
    const { sqlite } = freshDatabase();
    expect(() =>
      sqlite.exec(
        `INSERT INTO streak_day (local_day, minutes, updated_at) VALUES ('2027-01-01', -5, 'x')`,
      ),
    ).toThrow(/CHECK/);
  });
});

describe('profile and settings through Drizzle + node:sqlite', () => {
  it('round-trips JSON columns and booleans', async () => {
    const { db } = freshDatabase();
    expect(await getProfile(db)).toBeNull();
    expect(await getSettings(db)).toEqual(DEFAULT_SETTINGS);

    await saveProfile(db, SAMPLE_ONBOARDING.profile, FIXED_NOW, { markOnboarded: true });
    const custom = {
      ...DEFAULT_SETTINGS,
      sound: false,
      dayRolloverHour: 3 as const,
      restWeekdays: [6, 7] as Array<6 | 7>,
    };
    await saveSettings(db, custom, FIXED_NOW);

    const stored = await getProfile(db);
    expect(stored?.profile).toEqual(SAMPLE_ONBOARDING.profile);
    expect(stored?.onboardedAt).toBe(FIXED_NOW.toISOString());
    expect(await getSettings(db)).toEqual(custom);
  });

  it('keeps the onboarding date when the profile is edited later', async () => {
    const { db } = freshDatabase();
    await saveProfile(db, SAMPLE_ONBOARDING.profile, FIXED_NOW, { markOnboarded: true });
    await saveProfile(
      db,
      { ...SAMPLE_ONBOARDING.profile, semester: 5 },
      new Date('2027-02-01T12:00:00Z'),
      {
        markOnboarded: false,
      },
    );
    const stored = await getProfile(db);
    expect(stored?.profile.semester).toBe(5);
    expect(stored?.onboardedAt).toBe(FIXED_NOW.toISOString());
  });
});
