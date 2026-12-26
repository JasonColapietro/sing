/**
 * Where the lane draws a voice while any octave counts. Display only: the
 * score picks its own octave for the whole rep (scoring.ts octaveShift) and
 * never reads this.
 *
 * Until the scorer has settled on an octave the lane folds the voice toward
 * the target (scoring.ts foldToOctaveOf). Folded frame by frame, a voice six
 * semitones from the target sits exactly between two octaves, so the few
 * cents of wobble in a steady A3 against a D#3 target threw the line from the
 * top of the lane to the bottom and back, many times a second.
 */

/** How much closer, in semitones, another octave has to be before the line moves to it. */
export const FOLD_HYSTERESIS_SEMIS = 2;

/** A silence this long, in ms, ends the hold: the next note starts in whichever octave is nearest. */
export const FOLD_SILENCE_MS = 200;

/** Neighbouring points further apart than this, in semitones, are two lines, not one. */
export const TRACE_BREAK_SEMIS = 7;

/**
 * The whole-octave shift to draw `midi` at (drawn pitch = midi - 12 * shift):
 * the nearest octave to `target`, unless `previousShift`, the last one drawn,
 * is within FOLD_HYSTERESIS_SEMIS of being as close. Pass null for
 * `previousShift` when nothing has been drawn, or after a silence.
 */
export function stickyFold(midi: number, target: number, previousShift: number | null): number {
  const nearest = Math.round((midi - target) / 12);
  if (previousShift === null || nearest === previousShift) return nearest;
  const away = (shift: number) => Math.abs(midi - 12 * shift - target);
  return away(previousShift) - away(nearest) >= FOLD_HYSTERESIS_SEMIS ? nearest : previousShift;
}

/**
 * Whether the trail lifts its pen between two neighbouring samples. A voice
 * does not cover more than TRACE_BREAK_SEMIS between two frames, so a gap that
 * wide is the line changing octave (the hold above giving way, or the scorer
 * settling), and drawn through it reads as a note nobody sang.
 */
export function traceBreaks(prevMidi: number | null, midi: number): boolean {
  return prevMidi === null || Math.abs(midi - prevMidi) > TRACE_BREAK_SEMIS;
}
