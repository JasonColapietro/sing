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
 * How much of the end of the singing a miss reports on, in ms. A single last
 * frame is often the crack or drop of a breath released, a pitch never held,
 * which would name a note the singer was not on and could hide a note found
 * and lost. The median over this much of the last voiced singing is the pitch
 * they were actually on: a crack of a few frames cannot move it.
 */
export const LAST_SUNG_WINDOW_MS = 300;

/** One voiced frame of a round: its time on the round's clock (ms), pitch and offset. */
export interface SungFrame extends LastSung {
  t: number;
}

/**
 * Keep a frame in the round's recent singing, dropping frames more than
 * LAST_SUNG_WINDOW_MS older than it. Silence adds nothing, so after the
 * singer stops the buffer still holds the end of what they sang.
 */
export function recordSungFrame(frames: SungFrame[], frame: SungFrame): void {
  frames.push(frame);
  while (frames.length > 1 && frame.t - frames[0].t > LAST_SUNG_WINDOW_MS) frames.shift();
}

/**
 * Where the singer was at the end of the round: the median frame (by pitch)
 * of the last LAST_SUNG_WINDOW_MS of voiced singing, or null when nothing was
 * heard. The median frame's own pitch and offset are kept together, so the
 * note named and the distance given always agree.
 */
export function lastSungFrom(frames: readonly SungFrame[]): LastSung | null {
  if (frames.length === 0) return null;
  const end = frames[frames.length - 1].t;
  const recent = frames
    .filter((f) => end - f.t <= LAST_SUNG_WINDOW_MS)
    .sort((a, b) => a.midi - b.midi);
  const mid = recent[Math.floor((recent.length - 1) / 2)];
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
): string {
  if (last === null) {
    return `The note was ${targetLabel}. Find it, then hold it steady for ${holdSeconds} seconds before the timer runs out.`;
  }
  if (Math.abs(last.cents) <= tolerance) {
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
