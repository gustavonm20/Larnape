/**
 * What the player receives (Phase 2.4): an episode and its exercises already in
 * the person's language. Content files keep both languages (`{ pt, en }`); the
 * server picks one with `localize` before sending.
 */
import type { SceneMinutes } from '../domain/director.ts';
import type { Episode, Exercise } from './content.ts';

/** Replaces every `{ pt, en }` text by a plain string, deep inside a value. */
export type Localized<T> = T extends { pt: string; en: string }
  ? string
  : T extends readonly (infer U)[]
    ? Localized<U>[]
    : T extends object
      ? { [K in keyof T]: Localized<T[K]> }
      : T;

function isBilingual(value: object): value is { pt: string; en: string } {
  const keys = Object.keys(value);
  return (
    keys.length === 2 &&
    typeof (value as { pt?: unknown }).pt === 'string' &&
    typeof (value as { en?: unknown }).en === 'string'
  );
}

export function localize<T>(value: T, language: 'pt-BR' | 'en'): Localized<T> {
  if (Array.isArray(value)) {
    return value.map((item: unknown) => localize(item, language)) as Localized<T>;
  }
  if (value !== null && typeof value === 'object') {
    if (isBilingual(value)) return (language === 'en' ? value.en : value.pt) as Localized<T>;
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, localize(item, language)]),
    ) as Localized<T>;
  }
  return value as Localized<T>;
}

export type ExerciseView = Localized<Exercise>;

/** An episode ready to play: its exercises in place of their ids. */
export interface EpisodeView extends Omit<Localized<Episode>, 'rehearsal' | 'practice' | 'when'> {
  rehearsal: ExerciseView[];
  practice: ExerciseView[];
}

export interface PlayableEpisode {
  episode: EpisodeView;
  /** Planned length, from Settings (half in exam mode). */
  minutes: number;
  scenes: SceneMinutes;
  examMode: boolean;
}

export interface EpisodeSummary {
  id: string;
  topic: Episode['topic'];
  title: string;
  sample: boolean;
  exercises: number;
  status: 'not-started' | 'in-progress' | 'done' | 'mastered';
}
