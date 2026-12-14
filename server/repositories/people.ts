/** People, their profiles and their settings (docs/adr/0011 and 0012). */
import { asc, eq } from 'drizzle-orm';
import type { Database, Db } from '../db/database.ts';
import { person, settings } from '../db/schema.ts';
import {
  DEFAULT_SETTINGS,
  settingsSchema,
  upgradeProfile,
  type Profile,
  type Settings,
} from '../../shared/schemas/profile.ts';
import type { PersonSummary } from '../../shared/schemas/api.ts';

export interface StoredPerson {
  id: number;
  name: string;
  profile: Profile;
  onboardedAt: string;
}

export async function listPeople(db: Db): Promise<PersonSummary[]> {
  const rows = await db
    .select({ id: person.id, name: person.name })
    .from(person)
    .orderBy(asc(person.name), asc(person.id));
  return rows;
}

export async function getPerson(db: Db, id: number): Promise<StoredPerson | null> {
  const row = await db.select().from(person).where(eq(person.id, id)).get();
  if (!row) return null;
  // Parsing again (and upgrading old versions) guarantees the app only sees valid profiles.
  return {
    id: row.id,
    name: row.name,
    profile: upgradeProfile(row.profile),
    onboardedAt: row.onboardedAt,
  };
}

export async function createPerson(db: Db, profile: Profile, now: Date): Promise<number> {
  const stamp = now.toISOString();
  const row = await db
    .insert(person)
    .values({
      name: profile.displayName,
      profile,
      onboardedAt: stamp,
      createdAt: stamp,
      updatedAt: stamp,
    })
    .returning({ id: person.id })
    .get();
  if (!row) throw new Error('The person was not created.');
  return row.id;
}

/** Saves an edited profile. The onboarding date (start of the plan) does not change. */
export async function updateProfile(
  db: Db,
  id: number,
  profile: Profile,
  now: Date,
): Promise<void> {
  await db
    .update(person)
    .set({ name: profile.displayName, profile, updatedAt: now.toISOString() })
    .where(eq(person.id, id));
}

/** Removes a person and, by cascade, their settings, milestones and study days. */
export async function deletePerson(db: Db, id: number): Promise<boolean> {
  const existing = await db.select({ id: person.id }).from(person).where(eq(person.id, id)).get();
  if (!existing) return false;
  await db.delete(person).where(eq(person.id, id));
  return true;
}

export async function getSettings(db: Db, personId: number): Promise<Settings> {
  const row = await db.select().from(settings).where(eq(settings.personId, personId)).get();
  if (!row) return DEFAULT_SETTINGS;
  const { personId: _personId, updatedAt: _updatedAt, ...rest } = row;
  return settingsSchema.parse(rest);
}

export async function saveSettings(
  db: Db,
  personId: number,
  value: Settings,
  now: Date,
): Promise<void> {
  const values = { ...value, updatedAt: now.toISOString() };
  await db
    .insert(settings)
    .values({ personId, ...values })
    .onConflictDoUpdate({ target: settings.personId, set: values });
}

/**
 * Runs `work` inside one SQLite transaction. Every query of this app is
 * synchronous under the hood, so nothing else runs between its steps.
 */
export async function inTransaction<T>(database: Database, work: () => Promise<T>): Promise<T> {
  database.sqlite.exec('BEGIN');
  try {
    const result = await work();
    database.sqlite.exec('COMMIT');
    return result;
  } catch (error) {
    database.sqlite.exec('ROLLBACK');
    throw error;
  }
}
