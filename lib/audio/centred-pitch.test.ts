import { describe, expect, it } from "vitest";
import {
  CENTRE_WINDOW_MS,
  SILENCE_RESET_MS,
  TENDENCY_MIN_MS,
  addTendency,
  createCentreTracker,
  createTendency,
  resetCentreTracker,
  tendencyCents,
  TENDENCY_WANDER_CENTS,
  createOffsetCentre,
  tendencyLine,
  tendencyReading,
  tendencySpread,
  trackCentre,
  trackOffset,
  type CentredPitch,
} from "./centred-pitch";
import { midiToFreq, tuneZone } from "./notes";

const FPS = 60;
const DT = 1000 / FPS;

/** Hz for a note `midi` with a fixed offset and a sine vibrato, at time t (ms). */
function voiceAt(midi: number, t: number, { offset = 0, depth = 0, rateHz = 5.5, phase = 0 } = {}) {
  const cents = offset + depth * Math.sin(2 * Math.PI * rateHz * (t / 1000) + phase);
  return midiToFreq(midi) * Math.pow(2, cents / 1200);
}

/** Run a held note through a fresh tracker, one frame per 60 fps tick. */
function hold(
  durationMs: number,
  freqAt: (t: number) => number | null,
  tracker = createCentreTracker(),
  start = 1000,
): Array<{ t: number; centre: CentredPitch | null; liveZone: string | null }> {
  const out = [];
  for (let t = start; t < start + durationMs; t += DT) {
    const f = freqAt(t);
    const centre = trackCentre(tracker, t, f);
    out.push({ t, centre, liveZone: centre ? tuneZone(centre.live) : null });
  }
  return out;
}

function inTuneShare(frames: ReturnType<typeof hold>, after = CENTRE_WINDOW_MS) {
  const start = frames[0].t;
  const warm = frames.filter((f) => f.t - start >= after);
  return warm.filter((f) => f.centre && tuneZone(f.centre.cents) === "in-tune").length / warm.length;
}

describe("centred pitch verdict", () => {
  it("reads an in-tune note with ±35 cent, 5.5 Hz vibrato as in tune", () => {
    for (const phase of [0, 1, 2, 3]) {
      const frames = hold(6000, (t) => voiceAt(57, t, { depth: 35, phase }));
      expect(inTuneShare(frames), `phase ${phase}`).toBeGreaterThanOrEqual(0.9);
      // The per-frame offset, which the verdict used to be graded on, is out
      // of the green zone for much of each cycle: the needle still moves.
      const liveOut = frames.filter((f) => f.liveZone !== "in-tune").length / frames.length;
      expect(liveOut).toBeGreaterThan(0.3);
      // And it stays on the one note.
      expect(new Set(frames.map((f) => f.centre?.label))).toEqual(new Set(["A3"]));
    }
  });

  it("reads an operatic ±60 cent vibrato as in tune, on one note", () => {
    for (const [phase, rateHz] of [[0, 5.5], [1.5, 5.5], [3, 5.5], [0, 4.5], [1, 7]]) {
      const frames = hold(6000, (t) => voiceAt(69, t, { depth: 60, phase, rateHz }));
      expect(inTuneShare(frames), `phase ${phase}, ${rateHz} Hz`).toBeGreaterThanOrEqual(0.9);
      // The vibrato's peaks cross into G#4 and A#4 frame by frame; the
      // centred note never does.
      const after = frames.filter((f) => f.t - frames[0].t >= CENTRE_WINDOW_MS);
      expect(new Set(after.map((f) => f.centre?.label))).toEqual(new Set(["A4"]));
    }
  });

  it("reads a steady tone 30 cents flat as flat, never in tune", () => {
    const frames = hold(4000, (t) => voiceAt(60, t, { offset: -30 }));
    for (const f of frames) {
      expect(f.centre?.cents).toBe(-30);
      expect(tuneZone(f.centre!.cents)).toBe("close");
      expect(f.centre!.cents).toBeLessThan(0);
    }
  });

  it("still reads a vibrato centred 30 cents flat as flat", () => {
    const frames = hold(6000, (t) => voiceAt(57, t, { offset: -30, depth: 35 }));
    expect(inTuneShare(frames)).toBe(0);
  });

  it("starts over on a new note instead of averaging across it", () => {
    const tracker = createCentreTracker();
    hold(1000, (t) => voiceAt(57, t), tracker, 1000);
    const next = hold(1000, (t) => voiceAt(59, t, { depth: 35 }), tracker, 2000);
    // B3 within a tenth of a second or so, and from then on its window holds
    // only B3: never a blend of A3 and B3.
    const switched = next.findIndex((f) => f.centre?.label === "B3");
    expect(next[switched].t - 2000).toBeLessThan(150);
    for (const f of next.slice(switched)) expect(f.centre?.label).toBe("B3");
    expect(next[switched].centre?.settled).toBe(false);
    const settled = next.filter((f) => f.centre?.settled);
    expect(settled.length).toBeGreaterThan(0);
    for (const f of settled) expect(tuneZone(f.centre!.cents)).toBe("in-tune");
  });

  it("moves to the next semitone without naming a note in between", () => {
    const tracker = createCentreTracker();
    hold(1000, (t) => voiceAt(57, t, { depth: 35 }), tracker, 1000);
    const next = hold(1000, (t) => voiceAt(58, t, { depth: 35 }), tracker, 2000);
    const switched = next.findIndex((f) => f.centre?.label === "A#3");
    expect(next[switched].t - 2000).toBeLessThan(200);
    for (const f of next.slice(switched)) expect(f.centre?.label).toBe("A#3");
  });

  it("keeps a note sung 45 cents flat on that note, flat", () => {
    const frames = hold(3000, (t) => voiceAt(60, t, { offset: -45, depth: 20 }));
    for (const f of frames.filter((x) => x.centre?.settled)) {
      expect(f.centre).toMatchObject({ label: "C4" });
      expect(tuneZone(f.centre!.cents)).toBe("off");
      expect(f.centre!.cents).toBeLessThan(-35);
    }
  });

  it("does not start the window over while the note stays the same", () => {
    // A wide vibrato around a note sung about 55 cents off carries the
    // smoothed pitch toward NOTE_SWITCH_CENTS. The window may only start over
    // when the note named changes, or `settled` would keep dropping on a
    // steady hold. (It holds because the smoothed pitch only moves toward
    // the frame's own, so it can cross the line only on a frame that is
    // itself past it and so rounds to another note.)
    let unchangedResets = 0;
    for (const offset of [-55, -50, 50, 55]) {
      for (const depth of [40, 60, 80]) {
        for (const rateHz of [3, 4, 5.5]) {
          const frames = hold(4000, (t) => voiceAt(60, t, { offset, depth, rateHz }));
          for (let i = 1; i < frames.length; i++) {
            const a = frames[i - 1].centre;
            const b = frames[i].centre;
            if (a?.settled && b && !b.settled && b.midi === a.midi) unchangedResets++;
          }
        }
      }
    }
    expect(unchangedResets).toBe(0);
  });

  it("holds through detector jitter on top of vibrato", () => {
    let seed = 7;
    const noise = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5) * 20;
    const frames = hold(6000, (t) => voiceAt(57, t, { depth: 35, offset: noise() }));
    expect(inTuneShare(frames)).toBeGreaterThanOrEqual(0.9);
  });

  it("starts over after silence, but not on a dropped frame", () => {
    const tracker = createCentreTracker();
    hold(1000, (t) => voiceAt(57, t), tracker, 1000);
    // One unvoiced frame mid-note keeps the window.
    expect(trackCentre(tracker, 2000, null)).toBeNull();
    expect(trackCentre(tracker, 2000 + DT, voiceAt(57, 0))?.settled).toBe(true);
    // A breath longer than SILENCE_RESET_MS starts the next note fresh.
    const back = 2000 + DT + SILENCE_RESET_MS + 50;
    expect(trackCentre(tracker, back, voiceAt(57, 0))?.settled).toBe(false);
  });

  it("settles once the window has filled", () => {
    const frames = hold(800, (t) => voiceAt(57, t));
    const first = frames.findIndex((f) => f.centre?.settled);
    expect(frames[first].t - frames[0].t).toBeGreaterThanOrEqual(CENTRE_WINDOW_MS);
    expect(frames[first - 1].t - frames[0].t).toBeLessThan(CENTRE_WINDOW_MS);
  });

  it("reads the same frame twice without counting it twice", () => {
    const tracker = createCentreTracker();
    const a = trackCentre(tracker, 1000, voiceAt(57, 0, { offset: 10 }));
    const b = trackCentre(tracker, 1000, voiceAt(57, 0, { offset: 40 }));
    expect(b).toBe(a);
    expect(tracker.samples).toHaveLength(1);
    resetCentreTracker(tracker);
    expect(tracker.samples).toHaveLength(0);
    expect(trackCentre(tracker, 1000, voiceAt(57, 0, { offset: 40 }))?.cents).toBe(40);
  });
});

describe("held-note tendency", () => {
  function tendencyOf(freqAt: (t: number) => number | null, durationMs: number) {
    const tendency = createTendency();
    for (const f of hold(durationMs, freqAt)) addTendency(tendency, f.centre, DT);
    return tendencyCents(tendency);
  }

  it("names a flat tendency on a note held 25 cents flat", () => {
    const mean = tendencyOf((t) => voiceAt(60, t, { offset: -25, depth: 35 }), 4000);
    expect(mean).not.toBeNull();
    expect(tendencyLine(mean)).toBe(
      "You sat about 25 cents under the note on average. Think slightly higher.",
    );
  });

  it("names a sharp tendency the other way", () => {
    expect(tendencyLine(18)).toBe(
      "You sat about 18 cents over the note on average. Think slightly lower.",
    );
    expect(tendencyLine(-10)).toContain("about 10 cents under");
  });

  it("calls vibrato around the note centered", () => {
    const mean = tendencyOf((t) => voiceAt(57, t, { depth: 60 }), 4000);
    expect(Math.abs(mean!)).toBeLessThan(5);
    expect(tendencyLine(mean)).toBe(
      "Centered on the note: you averaged within 10 cents of it.",
    );
  });

  it("says nothing until enough has been held", () => {
    const tendency = createTendency();
    // Too short to settle, then not enough settled time.
    for (const f of hold(CENTRE_WINDOW_MS + TENDENCY_MIN_MS - 200, (t) => voiceAt(60, t, { offset: -30 }))) {
      addTendency(tendency, f.centre, DT);
    }
    expect(tendencyCents(tendency)).toBeNull();
    expect(tendencyLine(null)).toBeNull();
  });
});

describe("how steadily held notes sat", () => {
  function readingOf(freqAt: (t: number) => number | null, durationMs: number) {
    const tendency = createTendency();
    for (const f of hold(durationMs, freqAt)) addTendency(tendency, f.centre, DT);
    return { tendency, reading: tendencyReading(tendency) };
  }

  it("names a slow wander that averages on the note", () => {
    // ±40 cents at 0.25 Hz around A3: Flat, In tune and Sharp in turn.
    const { reading } = readingOf((t) => voiceAt(57, t, { depth: 40, rateHz: 0.25 }), 8000);
    expect(Math.abs(reading!.cents)).toBeLessThan(10);
    expect(reading!.spread).toBeGreaterThan(TENDENCY_WANDER_CENTS);
    expect(tendencyLine(reading)).toBe(
      `You averaged close to the note, but wandered about ±${Math.round(reading!.spread)} cents around it. Keep the breath steady and the vowel still as you hold.`,
    );
    expect(Math.round(reading!.spread)).toBeGreaterThanOrEqual(25);
  });

  it("does not call a normal vibrato a wander", () => {
    for (const [depth, rateHz] of [
      [35, 5],
      [60, 5.5],
      [45, 6],
    ]) {
      const { reading } = readingOf((t) => voiceAt(57, t, { depth, rateHz }), 4000);
      expect(reading!.spread, `±${depth} at ${rateHz} Hz`).toBeLessThan(TENDENCY_WANDER_CENTS);
      expect(tendencyLine(reading)).toBe("Centered on the note: you averaged within 10 cents of it.");
    }
  });

  it("keeps a flat line plain for a flat singer with vibrato", () => {
    const { reading } = readingOf((t) => voiceAt(57, t, { offset: -30, depth: 60 }), 4000);
    expect(tendencyLine(reading)).toBe(
      "You sat about 30 cents under the note on average. Think slightly higher.",
    );
  });

  it("measures the spread around each note, and says the notes when there were several", () => {
    // Two notes, one held steadily 12 cents sharp and one 12 cents flat: a
    // mean of 0 and no wander, not a ±12 wobble.
    const tracker = createCentreTracker();
    const tendency = createTendency();
    for (const f of hold(3000, (t) => voiceAt(57, t, { offset: 12 }), tracker, 1000)) {
      addTendency(tendency, f.centre, DT);
    }
    for (const f of hold(3000, (t) => voiceAt(62, t, { offset: -12 }), tracker, 5000)) {
      addTendency(tendency, f.centre, DT);
    }
    expect(tendencySpread(tendency)).toBeLessThan(2);
    const reading = tendencyReading(tendency)!;
    expect(reading.notes).toBe(2);
    expect(tendencyLine(reading)).toBe("Centered on the notes: you averaged within 10 cents of them.");
    expect(tendencyLine({ cents: -20, spread: 4, notes: 3 })).toBe(
      "You sat about 20 cents under the notes on average. Think slightly higher.",
    );
    expect(tendencyLine({ cents: 22, spread: 24, notes: 1 })).toBe(
      "You sat about 22 cents over the note on average, and wandered about ±24 cents around that. Think slightly lower, and keep the breath steady as you hold.",
    );
  });
});

describe("an offset centred against the caller's own target", () => {
  it("follows the centre of a vibrato and starts over on a new target", () => {
    const centre = createOffsetCentre();
    let last: { cents: number; sungMs: number } | null = null;
    for (let t = 0; t < 1000; t += DT) {
      last = trackOffset(centre, 0, t, -15 + 45 * Math.sin(2 * Math.PI * 5.5 * (t / 1000)));
    }
    expect(Math.abs(last!.cents + 15)).toBeLessThan(5);
    expect(last!.sungMs).toBeGreaterThan(900);
    const next = trackOffset(centre, 1, 1000, 30);
    expect(next).toEqual({ cents: 30, sungMs: 0 });
    // Unvoiced frames read null; a gap past SILENCE_RESET_MS starts over.
    expect(trackOffset(centre, 1, 1020, null)).toBeNull();
    expect(trackOffset(centre, 1, 1000 + SILENCE_RESET_MS + 50, -10)).toEqual({ cents: -10, sungMs: 0 });
  });
});
