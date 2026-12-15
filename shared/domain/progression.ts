/**
 * What is open to study: activities unlock when the ones before them are done,
 * not when a date arrives (docs/adr/0013).
 *
 * - Each activity lists what it needs (`requires`). Without a list, it needs the
 *   activity before it in the same track (one track per fundamental or series).
 * - "Done" and "skipped by the placement test" both unlock what comes next.
 * - Dates stay as a suggested pace: they say if you are ahead or behind, and the
 *   Director uses that, but a date never opens or closes anything.
 */
import { daysBetween, type IsoDate } from './calendar.ts';

export interface Activity {
  id: string;
  /** The line it belongs to, like "sql" or "english". */
  track: string;
  /** Ids that must be done first. When missing: the previous activity of the same track. */
  requires?: readonly string[];
  /** Suggested day to have it done, from the plan. Only used for the pace. */
  plannedBy?: IsoDate;
}

export type ActivityStatus = 'not-started' | 'in-progress' | 'done' | 'skipped';

export interface ActivityProgress {
  status: ActivityStatus;
  /** Done with a high score: shown as "dominado". */
  mastered?: boolean;
}

export type UnlockState = 'locked' | 'available' | 'in-progress' | 'done' | 'mastered' | 'skipped';

export interface ActivityState {
  activity: Activity;
  state: UnlockState;
  /** For a locked activity: what still has to be done, in order. */
  waitingFor: string[];
}

/** The requirements of each activity, filling in "the previous one in the track". */
export function resolveRequirements(activities: readonly Activity[]): Map<string, string[]> {
  const previousInTrack = new Map<string, string>();
  const result = new Map<string, string[]>();
  for (const activity of activities) {
    const previous = previousInTrack.get(activity.track);
    result.set(activity.id, [...(activity.requires ?? (previous ? [previous] : []))]);
    previousInTrack.set(activity.track, activity.id);
  }
  return result;
}

const finished = (progress: ActivityProgress | undefined) =>
  progress?.status === 'done' || progress?.status === 'skipped';

export function unlockStates(
  activities: readonly Activity[],
  progress: ReadonlyMap<string, ActivityProgress>,
): ActivityState[] {
  const requirements = resolveRequirements(activities);
  const known = new Set(activities.map((a) => a.id));
  return activities.map((activity) => {
    const own = progress.get(activity.id);
    // A requirement that does not exist (a typo in the content) never blocks forever.
    const waitingFor = (requirements.get(activity.id) ?? []).filter(
      (id) => known.has(id) && !finished(progress.get(id)),
    );
    let state: UnlockState;
    if (own?.status === 'skipped') state = 'skipped';
    else if (own?.status === 'done') state = own.mastered ? 'mastered' : 'done';
    else if (waitingFor.length > 0) state = 'locked';
    else state = own?.status === 'in-progress' ? 'in-progress' : 'available';
    return { activity, state, waitingFor };
  });
}

/** Only what can be studied now: the input of the Director. */
export function openActivities(states: readonly ActivityState[]): Activity[] {
  return states
    .filter((s) => s.state === 'available' || s.state === 'in-progress')
    .map((s) => s.activity);
}

export interface Pace {
  /** Positive: days behind the suggested pace. Negative: days ahead. */
  daysBehind: number;
  done: number;
  plannedSoFar: number;
}

/**
 * How the person is doing compared with the suggested dates of one track:
 * the oldest activity still open that should already be done says how late it is.
 */
export function paceOf(states: readonly ActivityState[], track: string, today: IsoDate): Pace {
  const inTrack = states.filter((s) => s.activity.track === track);
  const isFinished = (s: ActivityState) =>
    s.state === 'done' || s.state === 'mastered' || s.state === 'skipped';
  const done = inTrack.filter(isFinished).length;
  const planned = inTrack.filter((s) => s.activity.plannedBy && s.activity.plannedBy <= today);
  const late = planned.find((s) => !isFinished(s));
  if (late?.activity.plannedBy) {
    return {
      daysBehind: daysBetween(late.activity.plannedBy, today),
      done,
      plannedSoFar: planned.length,
    };
  }
  const next = inTrack.find((s) => !isFinished(s) && s.activity.plannedBy);
  return {
    daysBehind: next?.activity.plannedBy ? -daysBetween(today, next.activity.plannedBy) : 0,
    done,
    plannedSoFar: planned.length,
  };
}
