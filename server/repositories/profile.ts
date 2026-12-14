import { eq } from 'drizzle-orm';
import type { Db } from '../db/database.ts';
import { settings, userProfile } from '../db/schema.ts';
import {
  DEFAULT_SETTINGS,
  profileSchema,
  settingsSchema,
  type Profile,
  type Settings,
} from '../../shared/schemas/profile.ts';

export interface StoredProfile {
  profile: Profile;
  onboardedAt: string | null;
}

export async function getProfile(db: Db): Promise<StoredProfile | null> {
  const row = await db.select().from(userProfile).where(eq(userProfile.id, 1)).get();
  if (!row) return null;
  // Parsing again guarantees the rest of the app only sees valid values.
  const profile = profileSchema.parse({
    displayName: row.displayName,
    course: row.course,
    semester: row.semester,
    classGroup: row.classGroup,
    graduationMonth: row.graduationMonth,
    internshipStart: row.internshipStart,
    internshipArea: row.internshipArea,
    internshipTeam: row.internshipTeam,
    internshipTasks: row.internshipTasks,
    workModel: row.workModel,
    internshipHoursPerWeek: row.internshipHoursPerWeek,
    studyHoursPerWeek: row.studyHoursPerWeek,
    preferredDays: row.preferredDays,
    preferredTime: row.preferredTime,
    english: {
      reading: row.englishReading,
      listening: row.englishListening,
      speaking: row.englishSpeaking,
      writing: row.englishWriting,
    },
    goals: row.goals,
    goalsNote: row.goalsNote,
  });
  return { profile, onboardedAt: row.onboardedAt };
}

export async function saveProfile(
  db: Db,
  profile: Profile,
  now: Date,
  options: { markOnboarded: boolean },
): Promise<void> {
  const values = {
    displayName: profile.displayName,
    course: profile.course,
    semester: profile.semester,
    classGroup: profile.classGroup,
    graduationMonth: profile.graduationMonth,
    internshipStart: profile.internshipStart,
    internshipArea: profile.internshipArea,
    internshipTeam: profile.internshipTeam,
    internshipTasks: profile.internshipTasks,
    workModel: profile.workModel,
    internshipHoursPerWeek: profile.internshipHoursPerWeek,
    studyHoursPerWeek: profile.studyHoursPerWeek,
    preferredDays: profile.preferredDays,
    preferredTime: profile.preferredTime,
    englishReading: profile.english.reading,
    englishListening: profile.english.listening,
    englishSpeaking: profile.english.speaking,
    englishWriting: profile.english.writing,
    goals: profile.goals,
    goalsNote: profile.goalsNote,
    updatedAt: now.toISOString(),
    ...(options.markOnboarded ? { onboardedAt: now.toISOString() } : {}),
  };
  await db
    .insert(userProfile)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: userProfile.id, set: values });
}

export async function getSettings(db: Db): Promise<Settings> {
  const row = await db.select().from(settings).where(eq(settings.id, 1)).get();
  if (!row) return DEFAULT_SETTINGS;
  const { id: _id, updatedAt: _updatedAt, ...rest } = row;
  return settingsSchema.parse(rest);
}

export async function saveSettings(db: Db, value: Settings, now: Date): Promise<void> {
  const values = { ...value, updatedAt: now.toISOString() };
  await db
    .insert(settings)
    .values({ id: 1, ...values })
    .onConflictDoUpdate({ target: settings.id, set: values });
}
