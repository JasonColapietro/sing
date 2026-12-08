import { describe, expect, it } from "vitest";
import { describeOffset } from "./note-catcher";
import { pitchMatchLiveLine, pitchMatchMissMessage, pitchMatchNoteLabel } from "./pitch-match";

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
