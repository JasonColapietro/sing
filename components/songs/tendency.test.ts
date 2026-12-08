import { describe, expect, it } from "vitest";
import { SONGS, songBySlug } from "./data";
import {
  CENTRING_MAX_DT_SEC,
  LEAN_ONSET_MS,
  LEAN_WINDOW_CENTS,
  TENDENCY_MIN_SECONDS,
  addCentring,
  addLeanFrame,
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
import { createOffsetCentre } from "@/lib/audio/centred-pitch";

/** A tally of frames at a fixed rate (60 Hz unless given). */
function tallyOf(cents: number[], hz = 60) {
  const t = emptyCentring();
  for (const c of cents) addCentring(t, c, 1 / hz);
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
    expect(pitchTendencyCents(tallyOf(steady(-10)))).toBeCloseTo(-10);
  });

  it("says nothing for vibrato that swings both ways around the note", () => {
    // A wide wobble whose mean leans 12 cents flat but whose frames fall
    // nearly evenly on both sides is not a tendency.
    const wobble = Array.from({ length: 200 }, (_, i) => (i % 2 === 0 ? 30 : -54));
    expect(Math.abs(wobble.reduce((a, b) => a + b, 0) / wobble.length)).toBeGreaterThanOrEqual(10);
    expect(pitchTendencyLine(tallyOf(wobble))).toBeNull();
  });

  it("says nothing on too little singing, or on a run with no tally", () => {
    expect(pitchTendencyLine(tallyOf(steady(-30, 60 * TENDENCY_MIN_SECONDS - 1)))).toBeNull();
    expect(pitchTendencyLine(undefined)).toBeNull();
  });

  it("reads seconds of singing, not frames, whatever the display rate", () => {
    // A second and a third at 30 Hz is enough to read…
    expect(pitchTendencyCents(tallyOf(steady(-30, 40), 30))).toBeCloseTo(-30);
    // …and 100 frames at 120 Hz, under a second, is not.
    expect(pitchTendencyCents(tallyOf(steady(-30, 100), 120))).toBeNull();
    expect(pitchTendencyCents(tallyOf(steady(-30, 130), 120))).toBeCloseTo(-30);
  });

  it("weighs the sides by time, so a lean on long frames is not outvoted by short ones", () => {
    // Half the frames sit 30 cents flat on long (100 ms) frames, half 20
    // cents sharp on short (10 ms) ones: by frames an even wobble, by time
    // the voice sat flat.
    const t = emptyCentring();
    for (let i = 0; i < 40; i++) {
      addCentring(t, -30, 0.1);
      addCentring(t, 20, 0.01);
    }
    expect(t.under / t.seconds).toBeGreaterThan(0.65);
    expect(pitchTendencyCents(t)).toBeLessThan(-10);
  });

  it("caps one frame's time, so a stalled frame cannot fill the minimum alone", () => {
    const t = emptyCentring();
    addCentring(t, -30, 5);
    expect(t.seconds).toBe(CENTRING_MAX_DT_SEC);
    expect(pitchTendencyCents(t)).toBeNull();
    // A frame with no time adds nothing.
    addCentring(t, -30, 0);
    expect(t.seconds).toBe(CENTRING_MAX_DT_SEC);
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

describe("the lean of a song sung with vibrato", () => {
  /** Notes of `noteMs` each, frames at 60 Hz, `cents(t)` off the written note. */
  function run(cents: (tMs: number) => number, notes = 12, noteMs = 800) {
    const tally = emptyCentring();
    const centre = createOffsetCentre();
    for (let n = 0; n < notes; n++) {
      for (let k = 0; k < (noteMs * 60) / 1000; k++) {
        const t = n * noteMs + (k * 1000) / 60;
        addLeanFrame(tally, centre, n, t, cents(t), 1 / 60);
      }
    }
    return tally;
  }
  const vibrato = (offset: number, depth: number, hz = 5.5) => (t: number) =>
    offset + depth * Math.sin(2 * Math.PI * hz * (t / 1000));

  it("reads -15 cents with ±45 cents of vibrato as about 15 under, as the pitch meter does", () => {
    const tally = run(vibrato(-15, 45));
    expect(pitchTendencyLine(tally)).toBe(
      "You sat about 15 cents under the notes on average. Think slightly higher.",
    );
  });

  it("reads -20 with ±45 at its full size", () => {
    expect(Math.round(pitchTendencyCents(run(vibrato(-20, 45)))!)).toBe(-20);
  });

  it("calls in-tune vibrato nothing", () => {
    expect(pitchTendencyLine(run(vibrato(0, 60)))).toBeNull();
  });

  it("leaves out a wrong note and the scoop into each note", () => {
    expect(run(() => -(LEAN_WINDOW_CENTS + 50)).seconds).toBe(0);
    // A scoop from 90 under for the first 100 ms of each note, then on it.
    const scoop = run((t) => (t % 800 < 100 ? -90 : 0));
    expect(Math.abs(pitchTendencyCents(scoop) ?? 0)).toBeLessThan(1);
    expect(LEAN_ONSET_MS).toBeGreaterThan(100);
  });
});
