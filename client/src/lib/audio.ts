/**
 * Original sounds, synthesized with the Web Audio API (no audio files, nothing
 * borrowed). Each cue is a short sequence of soft tones.
 */

export type Cue = 'correct' | 'wrong' | 'sceneEnd' | 'streak' | 'finale';

interface Note {
  /** Frequency in Hz. */
  f: number;
  /** Start, in seconds from now. */
  at: number;
  /** Length in seconds. */
  len: number;
  type?: OscillatorType;
  gain?: number;
}

const CUES: Record<Cue, Note[]> = {
  // Two rising notes: a light "got it".
  correct: [
    { f: 660, at: 0, len: 0.09 },
    { f: 990, at: 0.08, len: 0.14 },
  ],
  // One low, soft note. A mistake is part of learning, not an alarm.
  wrong: [{ f: 220, at: 0, len: 0.22, type: 'triangle', gain: 0.06 }],
  // Three-note arpeggio: end of a scene.
  sceneEnd: [
    { f: 523, at: 0, len: 0.1 },
    { f: 659, at: 0.09, len: 0.1 },
    { f: 784, at: 0.18, len: 0.18 },
  ],
  // A bell-like chime: the streak was kept.
  streak: [
    { f: 1046, at: 0, len: 0.25, type: 'triangle' },
    { f: 1568, at: 0.02, len: 0.3, type: 'sine', gain: 0.04 },
  ],
  // Arpeggio into a chord: season finale.
  finale: [
    { f: 392, at: 0, len: 0.12 },
    { f: 523, at: 0.11, len: 0.12 },
    { f: 659, at: 0.22, len: 0.12 },
    { f: 523, at: 0.36, len: 0.6, gain: 0.05 },
    { f: 659, at: 0.36, len: 0.6, gain: 0.05 },
    { f: 784, at: 0.36, len: 0.6, gain: 0.05 },
  ],
};

let context: AudioContext | null = null;

export function playCue(cue: Cue, enabled: boolean): void {
  if (!enabled || typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  const now = context.currentTime;
  for (const note of CUES[cue]) {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.value = note.f;
    const start = now + note.at;
    const peak = note.gain ?? 0.08;
    // Short attack and exponential release avoid clicks.
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + note.len);
    osc.connect(amp).connect(context.destination);
    osc.start(start);
    osc.stop(start + note.len + 0.02);
  }
}
