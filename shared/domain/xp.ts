/**
 * Experience points and levels (plan §6). The values are a starting point,
 * meant to be calibrated with use: with 6 to 8 hours a week, "Direção" arrives
 * in the second half of the plan, not in the first weeks.
 *
 * XP only ever goes up. Mistakes never take XP away (no lives, no hearts).
 */

export const XP_VALUES = {
  /** A scene finished. */
  scene: 10,
  /** Per item answered correctly on the first try. */
  firstTryItem: 2,
  /** A whole episode finished. */
  episode: 20,
  /** The full goal of the day reached. */
  dailyGoal: 15,
  /** An unplugged session finished. */
  unplugged: 30,
  /** An entry written in the Reel. */
  reelEntry: 25,
  /** A special episode (weekend project) finished. */
  special: 50,
  /** A season finale delivered. */
  finale: 100,
} as const;

export type XpEventType = keyof typeof XP_VALUES;

export interface XpEvent {
  type: XpEventType;
  amount: number;
}

/** Level names from a film crew, neutral and without hierarchy of worth. */
export const LEVELS: ReadonlyArray<{ name: string; min: number }> = [
  { name: 'Figuração', min: 0 },
  { name: 'Claquete', min: 500 },
  { name: 'Continuidade', min: 1_300 },
  { name: 'Som direto', min: 2_500 },
  { name: 'Câmera', min: 4_000 },
  { name: 'Montagem', min: 6_000 },
  { name: 'Roteiro', min: 8_500 },
  { name: 'Fotografia', min: 11_500 },
  { name: 'Produção', min: 15_500 },
  { name: 'Direção', min: 24_000 },
];

export interface LevelInfo {
  /** 1 to 10. */
  number: number;
  name: string;
  min: number;
  /** XP of the next level; null at the last one. */
  next: number | null;
  /** 0 to 1 inside the current level (1 at the last level). */
  progress: number;
}

export function levelFor(totalXp: number): LevelInfo {
  const xp = Math.max(0, totalXp);
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]!.min) index = i;
  const level = LEVELS[index]!;
  const next = LEVELS[index + 1]?.min ?? null;
  return {
    number: index + 1,
    name: level.name,
    min: level.min,
    next,
    progress: next === null ? 1 : (xp - level.min) / (next - level.min),
  };
}

export interface EpisodeResult {
  scenesCompleted: number;
  firstTryCorrect: number;
  /** Every scene of the episode was finished. */
  completed: boolean;
  kind: 'regular' | 'special' | 'unplugged';
  /** This episode made the day reach its full goal for the first time. */
  reachedDailyGoal: boolean;
}

/** The XP events an episode gives, in a stable order. */
export function xpForEpisode(result: EpisodeResult): XpEvent[] {
  const events: XpEvent[] = [];
  const add = (type: XpEventType, times = 1) => {
    if (times > 0) events.push({ type, amount: XP_VALUES[type] * times });
  };
  add('scene', result.scenesCompleted);
  add('firstTryItem', result.firstTryCorrect);
  if (result.completed) add('episode');
  if (result.completed && result.kind === 'special') add('special');
  if (result.completed && result.kind === 'unplugged') add('unplugged');
  if (result.reachedDailyGoal) add('dailyGoal');
  return events;
}

export function totalXp(events: readonly XpEvent[]): number {
  return events.reduce((sum, e) => sum + e.amount, 0);
}
