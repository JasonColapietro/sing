import { describe, expect, it } from "vitest";
import { SONGS, songBySlug } from "./data";
import {
  TENDENCY_MIN_FRAMES,
  addCentring,
  emptyCentring,
  hardestNotes,
  loopBoundaries,
  loopScoreTone,
  phraseLoopRange,
  pitchTendencyCents,
  pitchTendencyLine,
  songTotalBeats,
} from "./lib";
import type { Song } from "./types";

function tallyOf(cents: number[]) {
  const t = emptyCentring();
  for (const c of cents) addCentring(t, c);
  return t;
}

const steady = (c: number, n = 120) => Array.from({ length: n }, () => c);

describe("the flat or sharp line on a song summary", () => {
  it("says a run sat under the notes, by about how much, and which way to think", () => {
    expect(pitchTendencyLine(tallyOf(steady(-30)))).toBe(
      "You sat about 30 cents under the notes on average. Think slightly higher.",
    );
  });

  it("says a run sat over the notes", () => {
    expect(pitchTendencyLine(tallyOf(steady(18)))).toBe(
      "You sat about 18 cents over the notes on average. Think slightly lower.",
    );
  });

  it("says nothing for a run centred within 10 cents", () => {
    expect(pitchTendencyLine(tallyOf(steady(-9)))).toBeNull();
    expect(pitchTendencyCents(tallyOf(steady(-10)))).toBe(-10);
  });

  it("says nothing for vibrato that swings both ways around the note", () => {
    // A wide wobble whose mean leans 12 cents flat but whose frames fall
    // nearly evenly on both sides is not a tendency.
    const wobble = Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? 30 : -54));
    expect(Math.abs(wobble.reduce((a, b) => a + b, 0) / wobble.length)).toBeGreaterThanOrEqual(10);
    expect(pitchTendencyLine(tallyOf(wobble))).toBeNull();
  });

  it("says nothing on too little singing, or on a run with no tally", () => {
    expect(pitchTendencyLine(tallyOf(steady(-30, TENDENCY_MIN_FRAMES - 1)))).toBeNull();
    expect(pitchTendencyLine(undefined)).toBeNull();
  });
});

describe("trickiest notes", () => {
  const song: Song = {
    ...SONGS[0],
    notes: [
      { midi: 64, startBeat: 0, durBeats: 1, lyric: "night,", line: 0 },
      { midi: 62, startBeat: 1, durBeats: 1, lyric: "ho", line: 1 },
      { midi: 64, startBeat: 2, durBeats: 1, lyric: "night,", line: 1 },
      { midi: 60, startBeat: 3, durBeats: 1, lyric: "all", line: 2 },
    ],
  };

  it("lists a repeated pitch and syllable once, at its worst instance, with the count", () => {
    const hardest = hardestNotes(song.notes, [0.3, 0.5, 0.1, 0.6]);
    expect(hardest.map((n) => [n.index, n.repeats ?? 1])).toEqual([
      [2, 2],
      [1, 1],
      [3, 1],
    ]);
  });

  it("still caps the list after merging repeats", () => {
    expect(hardestNotes(song.notes, [0, 0, 0, 0], 2)).toHaveLength(2);
  });

  it("loops a note's lyric line, ending where the next line starts", () => {
    expect(phraseLoopRange(song, 2)).toEqual({ startBeat: 1, endBeat: 3 });
    expect(phraseLoopRange(song, 3)).toEqual({ startBeat: 3, endBeat: songTotalBeats(song) });
  });

  it("offers no phrase loop when the line is the whole song", () => {
    const onePhrase: Song = { ...song, notes: song.notes.map((n) => ({ ...n, line: 0 })) };
    expect(phraseLoopRange(onePhrase, 1)).toBeNull();
  });

  it("puts every phrase loop of every song on the loop handles' boundaries", () => {
    for (const s of SONGS) {
      const bounds = new Set(loopBoundaries(s));
      s.notes.forEach((_, i) => {
        const range = phraseLoopRange(s, i);
        if (!range) return;
        expect(bounds.has(range.startBeat), `${s.id} ${i}`).toBe(true);
        expect(bounds.has(range.endBeat), `${s.id} ${i}`).toBe(true);
        expect(range.endBeat).toBeGreaterThan(range.startBeat);
      });
    }
  });

  it("finds Silent Night's repeated 'night' as one note", () => {
    const silentNight = songBySlug("silent-night")!;
    const ratios = silentNight.notes.map((n) => (n.lyric.toLowerCase().startsWith("night") ? 0 : 1));
    const hardest = hardestNotes(silentNight.notes, ratios);
    // Both "night," on E4 (lines 1 and 2) merge into one entry.
    const e4 = hardest.filter((n) => n.midi === 64 && n.lyric === "night,");
    expect(e4).toHaveLength(1);
    expect(e4[0].repeats).toBe(2);
    const keys = hardest.map((n) => `${n.midi}|${n.lyric}`);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("running and per-loop score tone", () => {
  it("uses the per-loop split: ok at 80, violet at 50, quiet below", () => {
    expect(loopScoreTone(80)).toBe("ok");
    expect(loopScoreTone(79)).toBe("violet");
    expect(loopScoreTone(50)).toBe("violet");
    expect(loopScoreTone(9)).toBe("mut");
  });
});
