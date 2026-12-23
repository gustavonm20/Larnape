/**
 * How long the person was really here: the time between two signs of activity
 * (a touch, a key, a scroll) counts up to a limit, so a page left open during
 * the night does not become hours of study.
 */
const SIGNS = ['pointerdown', 'pointermove', 'keydown', 'scroll', 'visibilitychange'] as const;
/** Reading or thinking without touching anything. */
const QUIET_LIMIT_MS = 10 * 60_000;
/** Inside a video the page receives no signs: the pause can be as long as the video. */
const VIDEO_LIMIT_MS = 60 * 60_000;
/** The most the API accepts for one session. */
const MAX_MINUTES = 600;

export interface ActiveClock {
  minutes: () => number;
  stop: () => void;
}

export function startActiveClock(): ActiveClock {
  let total = 0;
  let last = Date.now();
  let inVideo = false;
  const note = () => {
    const now = Date.now();
    const videoNow = document.activeElement?.tagName === 'IFRAME';
    inVideo ||= videoNow;
    total += Math.min(Math.max(0, now - last), inVideo ? VIDEO_LIMIT_MS : QUIET_LIMIT_MS);
    last = now;
    inVideo = videoNow;
  };
  // A click inside the video only shows here as the window losing the focus.
  const signs = [...SIGNS, 'blur', 'focus'];
  for (const sign of signs) window.addEventListener(sign, note, { passive: true, capture: true });
  return {
    minutes: () => {
      note();
      return Math.min(MAX_MINUTES, Math.round(total / 60_000));
    },
    stop: () => {
      for (const sign of signs) window.removeEventListener(sign, note, { capture: true });
    },
  };
}
