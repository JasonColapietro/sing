import { describe, expect, it } from "vitest";
import { foldToOctaveOf } from "./scoring";
import { FOLD_HYSTERESIS_SEMIS, TRACE_BREAK_SEMIS, stickyFold, traceBreaks } from "./voice-fold";

const A3 = 57;
const DS3 = 51;

/** Draw `midis` one after another, as the player's loop does: the drawn pitches. */
function drawn(midis: number[], target: number): number[] {
  let shift: number | null = null;
  return midis.map((m) => {
    shift = stickyFold(m, target, shift);
    return m - 12 * shift;
  });
}

const breaks = (line: number[]) => line.filter((m, i) => i > 0 && traceBreaks(line[i - 1], m)).length;

describe("stickyFold", () => {
  it("draws a steady A3 against D#3 as one line, where the bare fold flips octaves", () => {
    // Six semitones off is the midpoint between two octaves: ten cents of
    // wobble either side of it is all a flip took.
    const steady = Array.from({ length: 120 }, (_, i) => A3 + 0.1 * Math.sin(i * 1.7));
    expect(breaks(steady.map((m) => foldToOctaveOf(m, DS3)))).toBeGreaterThan(20);
    const line = drawn(steady, DS3);
    expect(breaks(line)).toBe(0);
    expect(Math.max(...line) - Math.min(...line)).toBeLessThan(0.3);
  });

  it("starts in the octave nearest the target, the one the scorer's fold picks", () => {
    for (const midi of [40.3, 52, 57.5, 58.5, 64, 76]) {
      expect(midi - 12 * stickyFold(midi, 52, null)).toBeCloseTo(foldToOctaveOf(midi, 52), 9);
    }
  });

  it("moves to another octave once that one is closer by the hold's width", () => {
    // From the held octave the voice is `off` away, from the next 12 - off.
    const flipsAt = 6 + FOLD_HYSTERESIS_SEMIS / 2;
    expect(stickyFold(DS3 + flipsAt - 0.1, DS3, 0)).toBe(0);
    expect(stickyFold(DS3 + flipsAt, DS3, 0)).toBe(1);
    expect(stickyFold(DS3 - flipsAt + 0.1, DS3, 0)).toBe(0);
    expect(stickyFold(DS3 - flipsAt, DS3, 0)).toBe(-1);
  });

  it("does not hold an octave that is plainly the wrong one", () => {
    expect(stickyFold(64, 52, 0)).toBe(1);
    expect(stickyFold(52, 52, 3)).toBe(0);
  });

  it("starts over after a silence, which the player passes as null", () => {
    expect(stickyFold(DS3 + 6.5, DS3, 0)).toBe(0);
    expect(stickyFold(DS3 + 6.5, DS3, null)).toBe(1);
  });
});

describe("traceBreaks", () => {
  it("lifts the pen for an octave and never for a leap a voice makes between two frames", () => {
    expect(traceBreaks(51, 63)).toBe(true);
    expect(traceBreaks(63, 51)).toBe(true);
    expect(traceBreaks(51, 51 + TRACE_BREAK_SEMIS)).toBe(false);
    expect(traceBreaks(51, 51.4)).toBe(false);
  });

  it("opens a new line after an unvoiced sample", () => {
    expect(traceBreaks(null, 51)).toBe(true);
  });
});
