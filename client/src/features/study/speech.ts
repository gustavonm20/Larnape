/**
 * English read aloud by the browser itself (Web Speech API).
 *
 * - American English first, and a voice installed on this device before any other.
 *   Some browsers also offer voices that run on a server (Chrome's "Google US
 *   English", Edge's "Online" ones): the sentence would leave the device, so they
 *   are only used after the person turns them on (docs/adr/0023).
 * - Voices may load late, or never; a browser may have no speech at all. The
 *   screens ask `status` and always offer a way to go on without sound.
 * - Only one thing plays at a time, in the whole app, and only after a click.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export type VoiceStatus =
  | 'loading'
  | 'ready'
  /** There is an English voice, but only one that runs on someone else's server. */
  | 'remote-only'
  | 'none'
  | 'unsupported';

const REMOTE_KEY = 'larnape:remote-voice';
/** Some browsers never say that the list is ready: after this long, there is no voice. */
const VOICES_TIMEOUT_MS = 3_000;
const NORMAL_RATE = 0.95;
const SLOW_RATE = 0.65;
const BETWEEN_LINES_MS = 250;

/** The joke voices of macOS and iOS ("Bells", "Zarvox"), which come first in the list. */
const NOVELTY =
  /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|organ|pipe organ|ralph|superstar|trinoids|whisper|wobble|zarvox)\b/i;

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
    ? window.speechSynthesis
    : null;
}

/** The English voices that may be used, the best first. */
export function pickVoices(
  all: readonly SpeechSynthesisVoice[],
  allowRemote: boolean,
): SpeechSynthesisVoice[] {
  // Android writes "en_US" where the others write "en-US".
  const rank = (voice: SpeechSynthesisVoice) =>
    (voice.localService ? 0 : 4) +
    (NOVELTY.test(voice.name) ? 2 : 0) +
    (/^en[-_]us\b/i.test(voice.lang) ? 0 : 1);
  return all
    .filter((voice) => /^en([-_]|$)/i.test(voice.lang) && (voice.localService || allowRemote))
    .map((voice, index) => ({ voice, index }))
    .sort((a, b) => rank(a.voice) - rank(b.voice) || a.index - b.index)
    .map(({ voice }) => voice);
}

/** A voice for each person of a dialogue: another voice when there is one, or another pitch. */
export function voiceFor(
  voices: readonly SpeechSynthesisVoice[],
  speaker: number,
): { voice: SpeechSynthesisVoice | null; pitch: number } {
  const two = voices.slice(0, 2).filter((v) => v.localService === voices[0]?.localService);
  const pitches = two.length > 1 ? [1, 1, 0.8, 1.25] : [1, 0.75, 1.25, 0.9];
  return {
    voice: two[speaker % Math.max(1, two.length)] ?? null,
    pitch: pitches[speaker % pitches.length]!,
  };
}

/** How long to wait for the person to repeat a line: a bit longer than the line took. */
export function echoTime(text: string, spokenMs: number): number {
  return Math.max(1_200, spokenMs * 1.4, text.split(/\s+/).length * 350);
}

// ---- The voices of this browser -------------------------------------------

interface VoiceStore {
  all: readonly SpeechSynthesisVoice[];
  /** The list is final: it came, or it was waited for long enough. */
  settled: boolean;
  supported: boolean;
  allowRemote: boolean;
}

const EMPTY: VoiceStore = { all: [], settled: false, supported: true, allowRemote: false };
let store = EMPTY;
let engine: SpeechSynthesis | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function update(patch: Partial<VoiceStore>) {
  store = { ...store, ...patch };
  listeners.forEach((listener) => listener());
}

function readVoices() {
  const all = synth()?.getVoices() ?? [];
  if (all.length > 0) update({ all, settled: true });
}

function readAllowRemote(): boolean {
  try {
    return localStorage.getItem(REMOTE_KEY) === '1';
  } catch {
    return false;
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    const now = synth();
    if (now !== engine || !now) {
      engine = now;
      store = EMPTY;
    }
    update({ supported: now !== null, allowRemote: readAllowRemote() });
    now?.addEventListener?.('voiceschanged', readVoices);
    readVoices();
    if (!store.settled) timer = setTimeout(() => update({ settled: true }), VOICES_TIMEOUT_MS);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearTimeout(timer);
    engine?.removeEventListener?.('voiceschanged', readVoices);
  };
}

/** Turns the voices that run on a server on or off, on this device. */
export function setAllowRemoteVoice(allow: boolean): void {
  try {
    if (allow) localStorage.setItem(REMOTE_KEY, '1');
    else localStorage.removeItem(REMOTE_KEY);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
  if (!allow) stopCurrent();
  update({ allowRemote: allow });
}

export interface Voices {
  status: VoiceStatus;
  voices: readonly SpeechSynthesisVoice[];
  /** The name of the server voice in use or on offer; null when the voice is on this device. */
  remoteName: string | null;
}

export function useVoices(): Voices {
  const { all, settled, supported, allowRemote } = useSyncExternalStore(subscribe, () => store);
  const voices = pickVoices(all, allowRemote);
  const best = voices[0] ?? pickVoices(all, true)[0];
  const status: VoiceStatus = !supported
    ? 'unsupported'
    : voices.length > 0
      ? 'ready'
      : best
        ? 'remote-only'
        : settled
          ? 'none'
          : 'loading';
  return { status, voices, remoteName: best && !best.localService ? best.name : null };
}

// ---- Playing ---------------------------------------------------------------

interface Handle {
  stopped: boolean;
  /** Lets go of whatever is being waited for (a line or a pause). */
  release: () => void;
  /** Chrome forgets the events of an utterance that nobody holds. */
  utterance?: SpeechSynthesisUtterance;
}

let current: Handle | null = null;

function stopCurrent() {
  const handle = current;
  current = null;
  if (!handle) return;
  handle.stopped = true;
  synth()?.cancel();
  handle.release();
}

export interface Line {
  text: string;
  slow?: boolean;
  /** Which person of the dialogue says it, from 0. */
  speaker?: number;
  /** Leaves a pause after the line, for the person to repeat it. */
  echo?: boolean;
}

/** Says a line; false when the browser could not. */
function say(handle: Handle, line: Line, voices: readonly SpeechSynthesisVoice[]) {
  return new Promise<boolean>((resolve) => {
    const speech = synth();
    if (!speech) return resolve(false);
    const { voice, pitch } = voiceFor(voices, line.speaker ?? 0);
    const utterance = new SpeechSynthesisUtterance(line.text);
    utterance.lang = voice?.lang.replace('_', '-') ?? 'en-US';
    utterance.voice = voice;
    utterance.pitch = pitch;
    utterance.rate = line.slow ? SLOW_RATE : NORMAL_RATE;
    // A browser that neither speaks nor fails must not leave the button on "stop" forever.
    const giveUp = setTimeout(() => done(false), 8_000 + line.text.length * 200);
    const done = (ok: boolean) => {
      clearTimeout(giveUp);
      resolve(ok);
    };
    utterance.onend = () => done(true);
    utterance.onerror = () => done(false);
    handle.release = () => done(true);
    handle.utterance = utterance;
    speech.resume();
    speech.speak(utterance);
  });
}

function pause(handle: Handle, ms: number) {
  return new Promise<void>((resolve) => {
    const id = setTimeout(resolve, ms);
    handle.release = () => {
      clearTimeout(id);
      resolve();
    };
  });
}

export interface Playing {
  /** What is playing, as given to `play`. */
  key: string;
  /** Which of its lines. */
  index: number;
  /** "you": the pause for the person to repeat the line. */
  turn: 'app' | 'you';
}

export interface Speaker extends Voices {
  playing: Playing | null;
  /** The last try did not play. */
  failed: boolean;
  play: (key: string, lines: readonly Line[]) => void;
  stop: () => void;
}

/** Plays lines in order. Whatever is playing stops when the component goes away. */
export function useSpeaker(): Speaker {
  const voices = useVoices();
  const [playing, setPlaying] = useState<Playing | null>(null);
  const [failed, setFailed] = useState(false);
  const mine = useRef<Handle | null>(null);

  useEffect(
    () => () => {
      if (mine.current && current === mine.current) stopCurrent();
    },
    [],
  );

  async function run(key: string, lines: readonly Line[]) {
    stopCurrent();
    const handle: Handle = { stopped: false, release: () => {} };
    current = handle;
    mine.current = handle;
    setFailed(false);
    for (const [index, line] of lines.entries()) {
      setPlaying({ key, index, turn: 'app' });
      const startedAt = Date.now();
      const ok = await say(handle, line, voices.voices);
      if (handle.stopped) break;
      if (!ok) {
        setFailed(true);
        break;
      }
      if (line.echo) {
        setPlaying({ key, index, turn: 'you' });
        await pause(handle, echoTime(line.text, Date.now() - startedAt));
      } else if (index < lines.length - 1) {
        await pause(handle, BETWEEN_LINES_MS);
      }
      if (handle.stopped) break;
    }
    if (current === handle) current = null;
    // Another `play` of this same component already took over the state.
    if (mine.current === handle) setPlaying(null);
  }

  return {
    ...voices,
    playing,
    failed,
    play: (key, lines) => void run(key, lines),
    stop: () => {
      if (current === mine.current) stopCurrent();
    },
  };
}

/** Stops whatever is being read, whoever started it (when the step of a lesson changes). */
export function stopSpeaking(): void {
  stopCurrent();
}
