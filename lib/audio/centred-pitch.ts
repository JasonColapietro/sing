import { freqToMidiFloat, midiToLabel } from "./notes";

/**
 * How much recent pitch the verdict averages, in ms. A healthy vibrato swings
 * at about 4.5–7 Hz (140–220 ms a cycle), and grading each frame read every
 * swing past ±15 cents as "A little flat" or "A little sharp": an in-tune A3
 * with ±35 cent vibrato read "In tune" on only half the frames, and an
 * operatic ±60 cent one on a quarter. 350 ms holds at least one full cycle
 * of any vibrato from 4 Hz up, so the (triangle-weighted) mean sits on the
 * centre of the wobble, which is the pitch a listener hears. A slower, wide
 * wobble (3 Hz, ±60 cents) still shows through, as it should: that is a
 * pitch that wanders, not vibrato.
 */
export const CENTRE_WINDOW_MS = 350;

/**
 * Time constant, in ms, of the smoothed pitch that decides which note is
 * being held. It damps a 5.5 Hz vibrato to about a fifth of its width and a
 * 3 Hz wobble to about two fifths, while a real step to the next semitone
 * carries it across within about a tenth of a second.
 */
export const NOTE_SMOOTH_MS = 120;

/**
 * How far, in cents, the smoothed pitch must move from the held note before
 * the verdict moves to another note. Past the half-semitone line, so a note
 * sung 45 cents flat reads as that note, flat, and does not flip between it
 * and the one below.
 */
export const NOTE_SWITCH_CENTS = 60;

/**
 * Unvoiced time the window survives, in ms. The detector drops the odd frame
 * mid-note (a consonant, a breathy instant), and starting over on each one
 * would bring back the flicker this exists to remove. Longer than this is a
 * breath or silence, and the next note starts fresh.
 */
export const SILENCE_RESET_MS = 150;

/** The verdict for the note being held, from the window's mean. */
export interface CentredPitch {
  /** The note being held. */
  midi: number;
  /** e.g. "A4". */
  label: string;
  /** Mean offset from `midi` over the window, rounded. */
  cents: number;
  /** This frame's own offset from `midi`, rounded: for the needle and trace. */
  live: number;
  /** The window has filled (CENTRE_WINDOW_MS on this note). */
  settled: boolean;
}

type Sample = { t: number; m: number };

export interface CentreTracker {
  /** Recent voiced frames on the held note: time (ms) and midi float. */
  samples: Sample[];
  /** The note being held, or null before a voiced frame. */
  note: number | null;
  /** Smoothed pitch (midi float) that decides `note`. */
  smooth: number;
  /** When the held note's window started. */
  since: number;
  /** Time of the last voiced frame, or null before any. */
  lastVoiced: number | null;
  /** Time of the last frame read, so a frame read twice is not counted twice. */
  lastT: number | null;
  /** What the last read returned, for a repeated frame. */
  last: CentredPitch | null;
}

export function createCentreTracker(): CentreTracker {
  return { samples: [], note: null, smooth: 0, since: 0, lastVoiced: null, lastT: null, last: null };
}

export function resetCentreTracker(tracker: CentreTracker): void {
  Object.assign(tracker, createCentreTracker());
}

/**
 * Read one frame into the tracker and return the centred verdict, or null
 * when the frame is unvoiced (`freq` null). Keep the needle and trace on the
 * frame's own pitch (`live`), and take the word, its colour and the large
 * cents number from `cents`, so a steady vibrato reads as the note it is
 * centred on. The window starts over on a new note (the smoothed pitch
 * NOTE_SWITCH_CENTS from the held one) and after silence (SILENCE_RESET_MS).
 */
export function trackCentre(
  tracker: CentreTracker,
  t: number,
  freq: number | null,
): CentredPitch | null {
  if (tracker.lastT !== null && t <= tracker.lastT) return tracker.last;
  tracker.lastT = t;
  if (freq === null || !Number.isFinite(freq) || freq <= 0) {
    tracker.last = null;
    return null;
  }
  const m = freqToMidiFloat(freq);
  const gap = tracker.lastVoiced === null ? Infinity : t - tracker.lastVoiced;
  tracker.lastVoiced = t;
  if (tracker.note === null || gap > SILENCE_RESET_MS) {
    tracker.smooth = m;
    tracker.note = Math.round(m);
    tracker.samples = [];
    tracker.since = t;
  } else {
    tracker.smooth += (m - tracker.smooth) * (1 - Math.exp(-gap / NOTE_SMOOTH_MS));
    if (Math.abs(tracker.smooth - tracker.note) * 100 > NOTE_SWITCH_CENTS) {
      // The voice has left the note: name the one it is on now. The smoothed
      // pitch is still on its way there, and after a leap of a tone or more
      // would name a note in between for a frame or two.
      tracker.note = Math.round(m);
      tracker.smooth = m;
      tracker.samples = [];
      tracker.since = t;
    }
  }
  tracker.samples.push({ t, m });
  while (tracker.samples.length > 1 && t - tracker.samples[0].t > CENTRE_WINDOW_MS) {
    tracker.samples.shift();
  }
  // A triangular weight across the window: it cancels a vibrato whose cycle
  // does not fit the window a whole number of times (a box-weighted mean of
  // a 4.5 Hz vibrato over 350 ms keeps a fifth of its width; this keeps
  // about a sixteenth), with the same lag as a plain mean.
  let sum = 0;
  let weights = 0;
  for (const sample of tracker.samples) {
    const age = t - sample.t;
    const w = Math.min(age, CENTRE_WINDOW_MS - age) + 1;
    sum += sample.m * w;
    weights += w;
  }
  const midi = tracker.note;
  const result: CentredPitch = {
    midi,
    label: midiToLabel(midi),
    cents: Math.round((sum / weights - midi) * 100),
    live: Math.round((m - midi) * 100),
    settled: t - tracker.since >= CENTRE_WINDOW_MS,
  };
  tracker.last = result;
  return result;
}

/**
 * The line under the meter's gauge in both rooms, so a singer with vibrato
 * knows why the word holds still while the needle moves.
 */
export const VIBRATO_NOTE = "With vibrato, the reading follows the center of the wobble.";

/** Held-note time, in ms, before the stopped meter names a tendency. */
export const TENDENCY_MIN_MS = 2000;
/** A mean offset under this many cents is centred, not a tendency. */
export const TENDENCY_CENTS = 10;

/** Signed cents on held notes, weighted by time: where a singer tends to sit. */
export interface Tendency {
  /** Sum of cents × ms over settled frames. */
  weighted: number;
  /** Settled ms counted. */
  ms: number;
}

export function createTendency(): Tendency {
  return { weighted: 0, ms: 0 };
}

/**
 * Count one frame toward the tendency: only a settled window (a note held
 * past CENTRE_WINDOW_MS), so scoops into a note and slides between notes are
 * left out, and only its centred cents, so vibrato cancels.
 */
export function addTendency(tendency: Tendency, centre: CentredPitch | null, dtMs: number): void {
  if (!centre || !centre.settled || !(dtMs > 0)) return;
  tendency.weighted += centre.cents * dtMs;
  tendency.ms += dtMs;
}

/** Mean signed cents on held notes, or null under TENDENCY_MIN_MS of them. */
export function tendencyCents(tendency: Tendency): number | null {
  return tendency.ms >= TENDENCY_MIN_MS ? tendency.weighted / tendency.ms : null;
}

/**
 * One encouraging line on where held notes sat, or null when too little was
 * held to say. Worded as the warmup and song summaries word theirs
 * (components/warmups/lib.ts leanLine, components/songs/lib.ts), so the rooms
 * agree.
 */
export function tendencyLine(meanCents: number | null): string | null {
  if (meanCents === null || !Number.isFinite(meanCents)) return null;
  if (Math.abs(meanCents) < TENDENCY_CENTS) {
    return "Centered on the note: your held notes averaged within 10 cents of it.";
  }
  const n = Math.round(Math.abs(meanCents));
  return meanCents < 0
    ? `You sat about ${n} cents under the note on average. Think slightly higher.`
    : `You sat about ${n} cents over the note on average. Think slightly lower.`;
}
