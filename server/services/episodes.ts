/**
 * Episodes for the player (Phase 2.4): the list a person can watch and one
 * episode ready to play, in their language, with the scene lengths from their
 * Settings (half in exam mode, plan §6).
 */
import type { Content } from '../content/load.ts';
import { sceneMinutes } from '../../shared/domain/director.ts';
import type { IsoDate } from '../../shared/domain/calendar.ts';
import { matchesWhen, type PersonContext } from '../../shared/domain/personalize.ts';
import { isExamDay } from '../../shared/domain/streak.ts';
import type { ActivityState } from '../../shared/schemas/engine.ts';
import {
  localize,
  type EpisodeSummary,
  type ExerciseView,
  type PlayableEpisode,
} from '../../shared/schemas/episode.ts';
import type { Language, Settings } from '../../shared/schemas/profile.ts';

function statusOf(progress: ActivityState | undefined): EpisodeSummary['status'] {
  if (!progress) return 'not-started';
  if (progress.mastered) return 'mastered';
  return progress.status === 'in-progress' ? 'in-progress' : 'done';
}

/** The episodes written for this person (by their `when`), with how far they got. */
export function episodeList(
  content: Content,
  person: PersonContext,
  language: Language,
  progress: readonly ActivityState[],
): EpisodeSummary[] {
  return content.episodes
    .filter((episode) => matchesWhen(episode.when, person))
    .map((episode) => ({
      id: episode.id,
      topic: episode.topic,
      title: localize(episode.title, language),
      sample: episode.sample,
      exercises: episode.rehearsal.length + episode.practice.length,
      status: statusOf(progress.find((p) => p.activityId === episode.id)),
    }));
}

/** One episode, ready to play; null when it does not exist or is not written for this person. */
export function playableEpisode(
  content: Content,
  id: string,
  person: PersonContext,
  settings: Settings,
  today: IsoDate,
): PlayableEpisode | null {
  const episode = content.episodes.find((e) => e.id === id);
  if (!episode || !matchesWhen(episode.when, person)) return null;
  const language = settings.language;
  const exercise = (ref: string): ExerciseView => {
    const found = content.exercises.find((e) => e.id === ref);
    // The loader checks every reference, so this only fails on a broken build.
    if (!found) throw new Error(`Exercise ${ref} is missing.`);
    return localize(found, language);
  };
  const examMode = isExamDay(today, settings.examPeriods);
  const { minutes, scenes } = sceneMinutes(settings.episodeMinutes, examMode);
  const { when: _when, rehearsal, practice, ...rest } = episode;
  return {
    episode: {
      ...localize(rest, language),
      rehearsal: rehearsal.map(exercise),
      practice: practice.map(exercise),
    },
    minutes,
    scenes,
    examMode,
  };
}
