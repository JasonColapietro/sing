/**
 * What Pitch match says about the note the singer is on.
 *
 * The needle spans ±60 cents, so a beginner who answers a whole semitone or
 * more away sees it pinned at the edge and learns nothing about which way to
 * move. These lines name the sung note and the direction in words, live under
 * the needle and again when a round is missed.
 */
import { midiToLabel } from "@/lib/audio/notes";
import { describeOffset } from "./note-catcher";

const ABOVE_BELOW = { up: "above", down: "below" } as const;

/** A note name, without its octave when any octave counts (as the target is shown). */
export function pitchMatchNoteLabel(midi: number, octaveAgnostic: boolean): string {
  const label = midiToLabel(Math.round(midi));
  return octaveAgnostic ? label.replace(/-?\d+$/, "") : label;
}

/** Which way to slide from a sung offset: up when under the note, down when over it. */
function slideWord(cents: number): "up" | "down" {
  return cents > 0 ? "down" : "up";
}

/**
 * The live line under the needle: "You: A · 5 semitones above, slide down",
 * or "You: D · on the note, hold it" inside the band.
 */
export function pitchMatchLiveLine(
  sungMidi: number,
  cents: number,
  tolerance: number,
  octaveAgnostic: boolean,
): string {
  const sung = pitchMatchNoteLabel(sungMidi, octaveAgnostic);
  if (Math.abs(cents) <= tolerance) return `You: ${sung} · on the note, hold it`;
  return `You: ${sung} · ${describeOffset(cents, tolerance, ABOVE_BELOW)}, slide ${slideWord(cents)}`;
}

/** Where the singer was at the end of a round, and how far from the target. */
export interface LastSung {
  midi: number;
  cents: number;
}

/**
 * The fallback window, in ms, when no steady stretch is found (lastSungFrom):
 * the median over this much of the last voiced singing. A single last frame
 * is often the crack or drop of a breath released, a pitch never held; a
 * crack of a few frames cannot move a median.
 */
export const LAST_SUNG_WINDOW_MS = 300;

/**
 * How far back a miss looks for the note the singer held, in ms. 300 ms was
 * too short: a beginner who held a note for three seconds and sagged for a
 * quarter of a second on the way out was told about the sag.
 */
export const LAST_SUNG_LOOKBACK_MS = 1500;

/** A steady stretch stays within this many cents of its own running median. */
export const STEADY_RUN_CENTS = 50;

/** How long a steady stretch has to last to count as a note held, in ms. */
export const STEADY_RUN_MIN_MS = 250;

/**
 * A gap in the voiced frames longer than this (ms) ends a steady stretch:
 * the singer stopped, so what follows is a new attempt.
 */
const STEADY_RUN_GAP_MS = 150;

/**
 * A round whose longest hold inside the band reached this (ms) found the
 * note, whatever the release did after it: a crack a fifth up after a second
 * on the note is not "5 semitones below, slide up".
 */
export const FOUND_HOLD_MS = 500;

/** One voiced frame of a round: its time on the round's clock (ms), pitch and offset. */
export interface SungFrame extends LastSung {
  t: number;
}

/**
 * Keep a frame in the round's recent singing, dropping frames more than
 * LAST_SUNG_LOOKBACK_MS older than it. Silence adds nothing, so after the
 * singer stops the buffer still holds the end of what they sang.
 */
export function recordSungFrame(frames: SungFrame[], frame: SungFrame): void {
  frames.push(frame);
  while (frames.length > 1 && frame.t - frames[0].t > LAST_SUNG_LOOKBACK_MS) frames.shift();
}

/** The median frame by pitch, its own pitch and offset kept together. */
function medianFrame(frames: readonly SungFrame[]): SungFrame {
  const sorted = [...frames].sort((a, b) => a.midi - b.midi);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

/**
 * The frames split into steady stretches, oldest first: each frame joins the
 * stretch under way while it is within STEADY_RUN_CENTS of that stretch's
 * running median and follows it without a gap, else it starts a new one.
 */
export function steadyRuns(frames: readonly SungFrame[]): SungFrame[][] {
  const runs: SungFrame[][] = [];
  let run: SungFrame[] = [];
  for (const f of frames) {
    const prev = run[run.length - 1];
    const joins =
      prev !== undefined &&
      f.t - prev.t <= STEADY_RUN_GAP_MS &&
      Math.abs(f.midi - medianFrame(run).midi) * 100 <= STEADY_RUN_CENTS;
    if (joins) {
      run.push(f);
    } else {
      if (run.length > 0) runs.push(run);
      run = [f];
    }
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

/**
 * Where the singer was at the end of the round: the median of the latest
 * steady stretch of the last LAST_SUNG_LOOKBACK_MS that lasted at least
 * STEADY_RUN_MIN_MS, the note they actually held, so a sag or a flip as the
 * note is let go is not what gets reported. With no such stretch, the median
 * of the last LAST_SUNG_WINDOW_MS. Null when nothing was heard. The median
 * frame's own pitch and offset are kept together, so the note named and the
 * distance given always agree.
 */
export function lastSungFrom(frames: readonly SungFrame[]): LastSung | null {
  if (frames.length === 0) return null;
  const held = steadyRuns(frames)
    .reverse()
    .find((run) => run[run.length - 1].t - run[0].t >= STEADY_RUN_MIN_MS);
  if (held) {
    const mid = medianFrame(held);
    return { midi: mid.midi, cents: mid.cents };
  }
  const end = frames[frames.length - 1].t;
  const mid = medianFrame(frames.filter((f) => end - f.t <= LAST_SUNG_WINDOW_MS));
  return { midi: mid.midi, cents: mid.cents };
}

/**
 * Why a round was missed, in words that say where the singer was and which
 * way to go next. With nothing heard it keeps the plain instruction.
 */
export function pitchMatchMissMessage(
  targetLabel: string,
  last: LastSung | null,
  tolerance: number,
  octaveAgnostic: boolean,
  holdSeconds: number,
  /** The round's longest continuous hold inside the band, in ms. */
  bestHoldMs = 0,
): string {
  if (last === null && bestHoldMs < FOUND_HOLD_MS) {
    return `The note was ${targetLabel}. Find it, then hold it steady for ${holdSeconds} seconds before the timer runs out.`;
  }
  if (last === null || bestHoldMs >= FOUND_HOLD_MS || Math.abs(last.cents) <= tolerance) {
    return `You found ${targetLabel}, but the hold broke before ${holdSeconds} seconds. Once the needle settles in the middle, keep the note steady until the bar fills.`;
  }
  const distance = describeOffset(last.cents, tolerance, ABOVE_BELOW);
  // Under a semitone away, the nearest note name is often the target itself,
  // so only the distance is named.
  const where =
    Math.abs(last.cents) < 100
      ? `You were ${distance}`
      : `You were around ${pitchMatchNoteLabel(last.midi, octaveAgnostic)}, ${distance}`;
  return `${where}. The note was ${targetLabel}: press Hear again, hum it, then slide ${slideWord(last.cents)} until the needle settles in the middle.`;
}
