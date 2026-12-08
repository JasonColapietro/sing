import { describe, expect, it } from "vitest";
import { describeOffset } from "./note-catcher";
import {
  LAST_SUNG_LOOKBACK_MS,
  STEADY_RUN_MIN_MS,
  lastSungFrom,
  steadyRuns,
  pitchMatchLiveLine,
  pitchMatchMissMessage,
  pitchMatchNoteLabel,
  recordSungFrame,
  type SungFrame,
} from "./pitch-match";

const A4 = 69;
const D_SHARP_4 = 63;

describe("Pitch match's words for where the singer is", () => {
  it("keeps sharp and flat for the screen-reader readout by default", () => {
    expect(describeOffset(-80, 50)).toBe("80 cents flat");
    expect(describeOffset(310, 50, { up: "above", down: "below" })).toBe("3 semitones above");
  });

  it("names the sung note, the distance and the way to slide past the needle's edge", () => {
    // Singing A against a D# target: six semitones over, the needle pinned.
    expect(pitchMatchLiveLine(A4, 600, 50, false)).toBe("You: A4 · 6 semitones above, slide down");
    expect(pitchMatchLiveLine(A4 - 0.2, -500, 50, true)).toBe("You: A · 5 semitones below, slide up");
    expect(pitchMatchLiveLine(D_SHARP_4 + 0.8, 80, 50, false)).toBe("You: E4 · 80 cents above, slide down");
  });

  it("says to hold once the voice is inside the band", () => {
    expect(pitchMatchLiveLine(D_SHARP_4 + 0.2, 20, 50, true)).toBe("You: D# · on the note, hold it");
  });

  it("drops the octave only when any octave counts", () => {
    expect(pitchMatchNoteLabel(60, true)).toBe("C");
    expect(pitchMatchNoteLabel(60, false)).toBe("C4");
  });

  it("tells a miss where the singer was and which way to go", () => {
    expect(pitchMatchMissMessage("D#", { midi: A4, cents: 600 }, 50, true, 1.5)).toBe(
      "You were around A, 6 semitones above. The note was D#: press Hear again, hum it, then slide down until the needle settles in the middle.",
    );
    expect(pitchMatchMissMessage("D#", { midi: D_SHARP_4 - 0.7, cents: -70 }, 50, true, 1.5)).toBe(
      "You were 70 cents below. The note was D#: press Hear again, hum it, then slide up until the needle settles in the middle.",
    );
  });

  it("tells a note found but not held what a match takes", () => {
    expect(pitchMatchMissMessage("D#", { midi: D_SHARP_4, cents: 5 }, 50, true, 1.5)).toContain(
      "You found D#, but the hold broke before 1.5 seconds.",
    );
  });

  it("keeps the plain instruction when nothing was heard", () => {
    expect(pitchMatchMissMessage("D#", null, 50, true, 1.5)).toBe(
      "The note was D#. Find it, then hold it steady for 1.5 seconds before the timer runs out.",
    );
  });
});

describe("where a missed round ended", () => {
  /** Frames at 60 Hz from `from` ms for `ms`, at a steady pitch against a D#4 target. */
  function sing(frames: SungFrame[], from: number, ms: number, midi: number) {
    for (let t = from; t < from + ms; t += 1000 / 60) {
      recordSungFrame(frames, { t, midi, cents: Math.round((midi - D_SHARP_4) * 100) });
    }
  }

  it("is null when nothing was heard", () => {
    expect(lastSungFrom([])).toBeNull();
  });

  it("ignores a breath-release crack in the last frames", () => {
    const frames: SungFrame[] = [];
    // Held 40 cents under the target, then the voice cracks down five
    // semitones for three frames as the breath runs out.
    sing(frames, 0, 2000, D_SHARP_4 - 0.4);
    sing(frames, 2000, 50, D_SHARP_4 - 5);
    const last = lastSungFrom(frames);
    expect(last).toEqual({ midi: D_SHARP_4 - 0.4, cents: -40 });
    // Inside a 50-cent band, so the miss says the note was found and the
    // hold broke, not "You were around A#, 5 semitones below".
    expect(pitchMatchMissMessage("D#", last, 50, true, 1.5)).toContain(
      "You found D#, but the hold broke",
    );
  });

  it("reports the end of the singing, not the start", () => {
    const frames: SungFrame[] = [];
    sing(frames, 0, 1000, D_SHARP_4);
    sing(frames, 1000, 1000, A4);
    expect(lastSungFrom(frames)).toEqual({ midi: A4, cents: 600 });
  });

  it("keeps the last singing through a silence before time ran out", () => {
    const frames: SungFrame[] = [];
    sing(frames, 0, 800, A4);
    // Nothing voiced for the next three seconds: no frames recorded.
    expect(lastSungFrom(frames)).toEqual({ midi: A4, cents: 600 });
  });

  it("holds only the lookback of frames", () => {
    const frames: SungFrame[] = [];
    sing(frames, 0, 3000, A4);
    expect(frames[frames.length - 1].t - frames[0].t).toBeLessThanOrEqual(LAST_SUNG_LOOKBACK_MS);
    expect(frames.length).toBeLessThanOrEqual(Math.ceil((LAST_SUNG_LOOKBACK_MS * 60) / 1000) + 1);
  });

  /** A slide at 60 Hz from one pitch to another over `ms`. */
  function slide(frames: SungFrame[], from: number, ms: number, fromMidi: number, toMidi: number) {
    for (let t = 0; t < ms; t += 1000 / 60) {
      const midi = fromMidi + ((toMidi - fromMidi) * t) / ms;
      recordSungFrame(frames, { t: from + t, midi, cents: Math.round((midi - D_SHARP_4) * 100) });
    }
  }

  it("names the note held, not a sag as it was let go", () => {
    // Three seconds held 3 semitones under, then a 240 ms sag to 6.2 under.
    const frames: SungFrame[] = [];
    sing(frames, 0, 3000, D_SHARP_4 - 3);
    slide(frames, 3000, 240, D_SHARP_4 - 3, D_SHARP_4 - 6.2);
    const last = lastSungFrom(frames);
    expect(last).toEqual({ midi: D_SHARP_4 - 3, cents: -300 });
    expect(pitchMatchMissMessage("D#", last, 50, true, 1.5)).toBe(
      "You were around C, 3 semitones below. The note was D#: press Hear again, hum it, then slide up until the needle settles in the middle.",
    );
  });

  it("says the note was found when a hold of half a second broke into a crack", () => {
    // 1.2 s on the target, then 300 ms cracked a fifth up: long enough to be
    // the latest steady stretch, but the round had found the note.
    const frames: SungFrame[] = [];
    sing(frames, 0, 1200, D_SHARP_4);
    sing(frames, 1200, 300, D_SHARP_4 + 7);
    const last = lastSungFrom(frames);
    expect(last?.cents).toBe(700);
    expect(pitchMatchMissMessage("D#", last, 50, true, 1.5, 1200)).toContain(
      "You found D#, but the hold broke",
    );
    // Under half a second in the band is not a note found.
    expect(pitchMatchMissMessage("D#", last, 50, true, 1.5, 400)).toContain("7 semitones above");
  });

  it("ignores a short crack after a wrong note", () => {
    const frames: SungFrame[] = [];
    sing(frames, 0, 3000, D_SHARP_4 - 3);
    sing(frames, 3000, 150, D_SHARP_4 + 2);
    expect(lastSungFrom(frames)).toEqual({ midi: D_SHARP_4 - 3, cents: -300 });
  });

  it("falls back to the last moment of singing when nothing was held steadily", () => {
    // A glissando the whole way: no 250 ms stretch within 50 cents.
    const frames: SungFrame[] = [];
    slide(frames, 0, 1500, D_SHARP_4 - 6, D_SHARP_4 + 6);
    expect(steadyRuns(frames).every((r) => r[r.length - 1].t - r[0].t < STEADY_RUN_MIN_MS)).toBe(true);
    const last = lastSungFrom(frames)!;
    // The median of the last 300 ms of a rise to +6 semitones.
    expect(last.cents).toBeGreaterThan(450);
    expect(last.cents).toBeLessThan(600);
  });
});
