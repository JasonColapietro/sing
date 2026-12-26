import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CENTRE_WINDOW_MS, createOffsetCentre, type OffsetCentre } from "@/lib/audio/centred-pitch";
import {
  READOUT_SETTLE_MS,
  centredReadoutCents,
  centsReadout,
  isScorableFrame,
  walkCapReached,
  ladderHeightPct,
  practicedDurationSec,
  repAscending,
  scoresEitherOctave,
  unsungRepAction,
  walkRep,
} from "./exercise-player";
import { MAX_FRAME_MS, STALE_FRAME_MS, frameDelta } from "@/lib/audio/frame-clock";
import { EXERCISES, computeRootLadder, ladderWalk } from "./exercises";
import {
  EMPTY_GUIDE_TRACE,
  bestRep,
  governedGuideAudible,
  guideHeard,
  mergeGuide,
  repAvgScore,
  sungReps,
  traceGuide,
  type GuideTrace,
  type RepResult,
} from "./lib";

const fiveNote = EXERCISES.find((e) => e.id === "five-note-scale")!;

const sungRep = (score: number, root = 52): RepResult => ({
  root,
  score,
  avgCentsErr: 18,
  skipped: false,
});

/** A skipped rung carries score 0 by convention — it was never sung. */
const skippedRep = (root = 52): RepResult => ({
  root,
  score: 0,
  avgCentsErr: 0,
  skipped: true,
});

describe("unsungRepAction", () => {
  it("keeps walking through a single silent rep — that's a breath, not an exit", () => {
    expect(unsungRepAction(1, 8)).toBe("continue");
  });

  it("ends and logs once the silence outlasts the threshold", () => {
    expect(unsungRepAction(2, 8)).toBe("finish");
    expect(unsungRepAction(9, 8)).toBe("finish");
  });

  it("exits without logging when nothing was ever sung", () => {
    expect(unsungRepAction(2, 0)).toBe("exit");
    expect(unsungRepAction(40, 0)).toBe("exit");
  });

  it("never ends a rep the singer actually sang (streak resets to 0)", () => {
    expect(unsungRepAction(0, 0)).toBe("continue");
    expect(unsungRepAction(0, 8)).toBe("continue");
  });

  it("logs the sung reps only, so an abandoned tab can't drag the average down", () => {
    // Eight reps at 85%, then the singer puts the phone down. The endless
    // walk would otherwise pour ~48 score-0 reps into the same average.
    const recorded = Array.from({ length: 8 }, () => sungRep(85));
    let streak = 0;
    let action = unsungRepAction(streak, recorded.length);
    let silentReps = 0;
    while (action === "continue" && silentReps < 48) {
      silentReps += 1;
      streak += 1;
      action = unsungRepAction(streak, recorded.length);
      // The walk records nothing for an unsung rep.
    }
    expect(action).toBe("finish");
    expect(silentReps).toBe(2);
    expect(recorded).toHaveLength(8);
    expect(repAvgScore(recorded)).toBe(85);
  });

  it("would have logged 12% if silent reps were scored — the bug this guards", () => {
    const withZeros = [
      ...Array.from({ length: 8 }, () => sungRep(85)),
      ...Array.from({ length: 48 }, () => sungRep(0)),
    ];
    expect(repAvgScore(withZeros)).toBe(12);
  });
});

describe("practicedDurationSec", () => {
  it("measures mount → the last scored rep, not mount → now", () => {
    const start = 1_000;
    // Sang for 95 s, then left the tab open for two hours.
    expect(practicedDurationSec(start, start + 95_000)).toBe(95);
  });

  it("ignores idle time entirely — the same session, ended much later", () => {
    const start = 1_000;
    const lastScored = start + 95_000;
    const wallClockNow = start + 2 * 60 * 60 * 1000;
    expect(practicedDurationSec(start, lastScored)).toBe(95);
    expect(practicedDurationSec(start, wallClockNow)).not.toBe(95);
  });

  it("stays under the coach's heavy-day trip wire when nothing was sung", () => {
    // coach.tsx treats >= 25 min as a heavy day; an idle tab must not qualify.
    const start = 0;
    expect(practicedDurationSec(start, null)).toBeLessThan(25 * 60);
  });

  it("floors at one second, never zero or negative", () => {
    expect(practicedDurationSec(1_000, null)).toBe(1);
    expect(practicedDurationSec(1_000, 1_000)).toBe(1);
    expect(practicedDurationSec(1_000, 1_400)).toBe(1);
    expect(practicedDurationSec(1_000, 500)).toBe(1);
  });

  it("rounds to the nearest second", () => {
    expect(practicedDurationSec(0, 12_400)).toBe(12);
    expect(practicedDurationSec(0, 12_600)).toBe(13);
  });
});

describe("ladderHeightPct", () => {
  it("puts the bottom rung at 0 and the top rung at 100", () => {
    const roots = computeRootLadder(fiveNote, 48, 72); // nine rungs
    expect(roots).toHaveLength(9);
    expect(ladderHeightPct(0, roots.length)).toBe(0);
    expect(ladderHeightPct(8, roots.length)).toBe(100);
    expect(ladderHeightPct(4, roots.length)).toBe(50);
  });

  it("reports 0, not a permanently complete 100, on a one-rung ladder", () => {
    // A real case: a narrow saved range collapses the ladder to a single root.
    const roots = computeRootLadder(fiveNote, 48, 55);
    expect(roots).toEqual([48]);
    expect(ladderHeightPct(0, roots.length)).toBe(0);
    expect(ladderHeightPct(0, 0)).toBe(0);
  });

  it("tracks the walk up and back down without ever reading complete mid-climb", () => {
    const ladder = [48, 49, 50, 51];
    // Rounded the way ProgressBar's aria-valuenow reports it.
    const heights = Array.from({ length: 7 }, (_, rep) =>
      Math.round(ladderHeightPct(ladderWalk(ladder, rep).index, ladder.length)),
    );
    expect(heights).toEqual([0, 33, 67, 100, 67, 33, 0]);
  });
});

describe("repAscending", () => {
  const ladder = [48, 49, 50, 51];

  it("labels the direction that produced the rep being sung now", () => {
    const dirs = Array.from({ length: 8 }, (_, rep) => repAscending(ladder, rep));
    // Reps 0-3 were all reached by climbing — rep 3 is the top note, arrived
    // at from below. Reps 4-6 were reached by descending, rep 6 being the
    // bottom note. Rep 7 climbs again.
    expect(dirs).toEqual([true, true, true, true, false, false, false, true]);
  });

  it("differs from LadderStep.ascending by one rep, at both turns", () => {
    // ladderWalk's flag says where the walk heads *next*, which is why the
    // pill used to read "Descending" on a top note nobody had descended from.
    expect(ladderWalk(ladder, 3).ascending).toBe(false);
    expect(repAscending(ladder, 3)).toBe(true);
    expect(ladderWalk(ladder, 6).ascending).toBe(true);
    expect(repAscending(ladder, 6)).toBe(false);
  });

  it("starts the first rep climbing", () => {
    expect(repAscending(ladder, 0)).toBe(true);
    expect(repAscending([52], 0)).toBe(true);
  });

  it("keeps a one-rung ladder on its starting label, never flipping", () => {
    for (let rep = 0; rep < 6; rep++) {
      expect(repAscending([52], rep)).toBe(true);
    }
  });

  it("stays consistent with the rung it is labelling, cycle after cycle", () => {
    const period = 2 * ladder.length - 2;
    for (let rep = 1; rep < period * 4; rep++) {
      const prev = ladderWalk(ladder, rep - 1).index;
      const current = ladderWalk(ladder, rep).index;
      expect(repAscending(ladder, rep)).toBe(current > prev);
    }
  });
});

describe("walkRep", () => {
  // A "down" band as the player walks it: top note first.
  const down = [55, 54, 53, 52];
  const walk = (bounded: boolean, reps = 7) =>
    Array.from({ length: reps }, (_, rep) => walkRep(down, rep, { down: true, bounded }));

  it("takes a routine's descending step down once and rests at the bottom, never climbing", () => {
    const steps = walk(true);
    expect(steps.map((s) => s.root)).toEqual([55, 54, 53, 52, 52, 52, 52]);
    // The pill reads "Descending" on every rep, the resting ones included.
    expect(steps.every((s) => !s.climbing)).toBe(true);
  });

  it("keeps the endless deep-link walk's triangle, labelled by pitch", () => {
    const steps = walk(false);
    expect(steps.map((s) => s.root)).toEqual([55, 54, 53, 52, 53, 54, 55]);
    expect(steps.map((s) => s.climbing)).toEqual([false, false, false, false, true, true, true]);
  });

  it("leaves a routine's climbing step on the triangle", () => {
    const up = [52, 53, 54];
    const steps = Array.from({ length: 5 }, (_, rep) => walkRep(up, rep, { down: false, bounded: true }));
    expect(steps.map((s) => s.root)).toEqual([52, 53, 54, 53, 52]);
    expect(steps.map((s) => s.climbing)).toEqual([true, true, true, false, false]);
  });
});

describe("skipped reps are abstentions, not zeros", () => {
  it("keeps a skip out of the average instead of scoring it 0", () => {
    const results = [sungRep(90), skippedRep(), sungRep(80)];
    expect(repAvgScore(results)).toBe(85);
  });

  it("pins the old behavior it replaces, so the regression cannot return", () => {
    // Averaging every result, skips included, is what turned two good reps
    // into a 57% session: (90 + 0 + 80) / 3.
    const results = [sungRep(90), skippedRep(), sungRep(80)];
    const naive = Math.round(
      results.reduce((a, r) => a + r.score, 0) / results.length,
    );
    expect(naive).toBe(57);
    expect(repAvgScore(results)).not.toBe(naive);
  });

  it("does not let a heavily skipped ladder drag a steady voice down", () => {
    // The endless ladder spans the whole range, so stepping over rungs that
    // sit too high or too low is ordinary use.
    const results = [
      sungRep(88),
      ...Array.from({ length: 9 }, () => skippedRep()),
      sungRep(92),
    ];
    expect(repAvgScore(results)).toBe(90);
  });

  it("reports 0 only when nothing was sung at all", () => {
    expect(repAvgScore([skippedRep(), skippedRep()])).toBe(0);
    expect(repAvgScore([])).toBe(0);
  });

  it("never calls a skipped rung the best rep", () => {
    // Every sung rep scored under the skip's conventional 0.
    const results = [skippedRep(60), sungRep(0, 52), sungRep(0, 53)];
    const best = bestRep(results);
    expect(best?.skipped).toBe(false);
    expect(best?.root).toBe(52);
  });

  it("has no best rep when every rung was skipped", () => {
    expect(bestRep([skippedRep(), skippedRep()])).toBeNull();
  });

  it("keeps skips in the results so the summary can still list them", () => {
    const results = [sungRep(90), skippedRep(), sungRep(80)];
    expect(results).toHaveLength(3);
    expect(sungReps(results)).toHaveLength(2);
  });
});

describe("a session of nothing but skips is not a session", () => {
  it("leaves without logging, the way an all-silent session does", () => {
    // endExercise routes on the sung count, so an all-skipped ladder exits
    // rather than writing a 0% warmup for singing that never happened.
    const allSkipped = [skippedRep(), skippedRep(), skippedRep()];
    expect(sungReps(allSkipped)).toHaveLength(0);
    expect(unsungRepAction(2, sungReps(allSkipped).length)).toBe("exit");
  });

  it("still finishes a session that mixed skips with real singing", () => {
    const mixed = [skippedRep(), sungRep(84), skippedRep()];
    expect(unsungRepAction(2, sungReps(mixed).length)).toBe("finish");
    expect(repAvgScore(mixed)).toBe(84);
  });
});

describe("a hidden tab cannot score the rep it was away for", () => {
  // rAF stops while a tab is hidden; performance.now() does not. usePitch
  // publishes through a ref it only clears on stop, so the frame from before
  // the tab hid sits there looking current. See lib/audio/frame-clock.
  const now = 10_000;
  const singing = { freq: 220, volume: 0.05, t: now - 16 };

  it("scores a fresh, voiced, loud-enough frame", () => {
    expect(isScorableFrame(singing, now)).toBe(true);
  });

  it("refuses the frame left behind by a hidden tab", () => {
    const stale = { ...singing, t: now - 5_000 };
    expect(isScorableFrame(stale, now)).toBe(false);
  });

  it("draws the line at the shared staleness threshold", () => {
    expect(isScorableFrame({ ...singing, t: now - (STALE_FRAME_MS - 1) }, now)).toBe(true);
    expect(isScorableFrame({ ...singing, t: now - STALE_FRAME_MS }, now)).toBe(false);
  });

  it("refuses a frame with no timestamp at all", () => {
    // EMPTY_FRAME carries t: 0 — the state before the first analysis lands.
    expect(isScorableFrame({ ...singing, t: 0 }, now)).toBe(false);
  });

  it("still refuses silence and unvoiced frames", () => {
    expect(isScorableFrame({ ...singing, freq: null }, now)).toBe(false);
    expect(isScorableFrame({ ...singing, volume: 0.0001 }, now)).toBe(false);
  });

  it("keeps an unsung rep unsung, which is what the guard depends on", () => {
    // The singer tabs away mid-rep. Every frame the loop sees on return is the
    // stale one, so no frame is scorable, the rep records nothing, and the
    // walk ends itself rather than logging reps nobody sang.
    const stale = { ...singing, t: now - 30_000 };
    const scoredFrames = [stale, stale, stale].filter((f) => isScorableFrame(f, now));
    expect(scoredFrames).toHaveLength(0);
    expect(unsungRepAction(2, 0)).toBe("exit");
  });

  it("caps the returning frame's delta instead of banking the whole absence", () => {
    // Ten seconds away must not become ten seconds of credited hold time.
    expect(frameDelta(now, now - 10_000)).toBe(MAX_FRAME_MS);
    expect(frameDelta(now, now - 16)).toBe(16);
    // A clock that goes backwards contributes nothing rather than negative time.
    expect(frameDelta(now, now + 500)).toBe(0);
  });
});

describe("the loop's contracts with its extracted modules", () => {
  it("chains sing-along reps with no overlap between scored windows", async () => {
    // The rewrite schedules rep N+1 at rep N's t0 + repDur; if any scored
    // window could reach into the next rep's, one voice frame would be
    // fed to two scorers. Absolute times, five reps deep.
    const { planRep } = await import("./timeline");
    let t0 = 0.2;
    let prevSingEnd = -Infinity;
    for (let i = 0; i < 5; i++) {
      const plan = planRep({
        mode: "sing-along",
        repIndex: i,
        t0,
        patternSec: 5.14,
        noteDur: 0.5,
      });
      const singStart = plan.t0 + plan.singAt;
      expect(singStart).toBeGreaterThan(prevSingEnd);
      prevSingEnd = singStart + plan.singDur;
      t0 = plan.t0 + plan.repDur;
    }
  });

  it("routes a silent scorer through unsungRepAction exactly like a zero frame count", async () => {
    // The old loop asked "centsCount === 0"; the new one asks "result() ===
    // null". This pins that the two questions have the same answer, so the
    // walk still ends itself on silence and still exits without logging when
    // nothing was ever sung.
    const { createRepScorer } = await import("./scoring");
    const { buildSegments } = await import("./exercises");
    const { segs, totalSec } = buildSegments(fiveNote, 52, 1);
    const scorer = createRepScorer(segs);
    for (let t = 0; t < totalSec; t += 0.05) scorer.feed(t, null, 0.05);
    expect(scorer.result(52)).toBeNull();
    expect(unsungRepAction(1, 3)).toBe("continue");
    expect(unsungRepAction(2, 0)).toBe("exit");
  });
});

describe("a first-time singer without a saved range", () => {
  it("counts either octave only until a range is saved", () => {
    expect(scoresEitherOctave({})).toBe(true);
    expect(scoresEitherOctave({ lowMidi: 48 })).toBe(true);
    expect(scoresEitherOctave({ highMidi: 72 })).toBe(true);
    expect(scoresEitherOctave({ lowMidi: 48, highMidi: 72 })).toBe(false);
  });

  it("scores rep 0 sung an octave up instead of zeroing it", async () => {
    // The bug: with no range every ladder sat around C3, the scorer matched
    // the exact octave only, and a higher voice singing in her own octave
    // scored 0 on every rep.
    const { createRepScorer } = await import("./scoring");
    const { buildSegments } = await import("./exercises");
    const { midiToFreq } = await import("@/lib/audio/notes");
    const root = ladderWalk(computeRootLadder(fiveNote), 0).root;
    const { segs, totalSec } = buildSegments(fiveNote, root, 1);
    const scorer = createRepScorer(segs, { octaveAgnostic: scoresEitherOctave({}) });
    const dt = 1 / 60;
    for (let t = 0; t < totalSec; t += dt) {
      const seg = segs.find((s) => t >= s.t0 && t <= s.t0 + s.dur);
      scorer.feed(t, seg ? midiToFreq(seg.startMidi + 12) : null, dt);
    }
    expect(scorer.result(root)!.score).toBeGreaterThanOrEqual(95);
  });
});

describe("what the singer heard of the guide during the scored reps", () => {
  /** One rep's trace from the frames of its governed stretch. */
  function rep(frames: boolean[]): GuideTrace {
    return frames.reduce(traceGuide, EMPTY_GUIDE_TRACE);
  }

  it("reads the governed pass only where it plays", () => {
    // Sing-along: the guide under the voice, in the scored window. Rep 0's
    // teach pass plays at full level whatever the slider says.
    expect(governedGuideAudible({ underVoice: true, stage: "sing", scheduled: true, pct: 70 })).toBe(true);
    expect(governedGuideAudible({ underVoice: true, stage: "teach", scheduled: true, pct: 0 })).toBeNull();
    expect(governedGuideAudible({ underVoice: true, stage: "lead", scheduled: true, pct: 70 })).toBeNull();
    // Call-and-response: the reference before the count-in.
    expect(governedGuideAudible({ underVoice: false, stage: "teach", scheduled: true, pct: 40 })).toBe(true);
    expect(governedGuideAudible({ underVoice: false, stage: "sing", scheduled: true, pct: 40 })).toBeNull();
  });

  it("is silent when the pass was never scheduled, or the slider is down", () => {
    // Laid out at Off: raising the slider mid-rep has nothing to turn up.
    expect(governedGuideAudible({ underVoice: true, stage: "sing", scheduled: false, pct: 70 })).toBe(false);
    expect(governedGuideAudible({ underVoice: true, stage: "sing", scheduled: true, pct: 0 })).toBe(false);
  });

  it("words a session by every scored rep, not the slider at End", () => {
    const off = rep([false, false, false]);
    const on = rep([true, true]);
    expect(guideHeard([off, off, off].reduce(mergeGuide, EMPTY_GUIDE_TRACE))).toBe("off");
    expect(guideHeard([on, on].reduce(mergeGuide, EMPTY_GUIDE_TRACE))).toBe("on");
    expect(guideHeard([on, off].reduce(mergeGuide, EMPTY_GUIDE_TRACE))).toBe("partly");
    // Turned down part-way through one rep.
    expect(guideHeard(rep([true, false]))).toBe("partly");
    expect(guideHeard(EMPTY_GUIDE_TRACE)).toBeUndefined();
  });

  it("keeps the same trace when a frame adds nothing", () => {
    const on = rep([true]);
    expect(traceGuide(on, true)).toBe(on);
  });
});

describe("the live readout", () => {
  it("shows a dash, never 0, when there is no note to be off from", () => {
    expect(centsReadout(null)).toEqual({ label: "Cents off", value: "—", unit: "", hint: null });
    expect(centsReadout(0).value).toBe("0");
  });

  it("keeps cents under a semitone", () => {
    expect(centsReadout(12)).toEqual({ label: "Cents off", value: "+12", unit: "¢", hint: null });
    expect(centsReadout(-99)).toEqual({ label: "Cents off", value: "-99", unit: "¢", hint: null });
  });

  it("reads a big miss as semitones and the way to move", () => {
    expect(centsReadout(411)).toEqual({ label: "Off by", value: "4", unit: "semitones high", hint: "Sing lower" });
    expect(centsReadout(-100)).toEqual({ label: "Off by", value: "1", unit: "semitone low", hint: "Sing higher" });
    expect(centsReadout(-600).hint).toBe("Sing higher");
  });
});

describe("the endless walk at the free cap", () => {
  it("ends once the reps sung so far use up what was left when it started", () => {
    expect(walkCapReached(30, 29_000)).toBe(false);
    expect(walkCapReached(30, 30_000)).toBe(true);
    expect(walkCapReached(30, 107_000)).toBe(true);
  });

  it("never ends a Pro walk, or one where nothing has been sung yet", () => {
    expect(walkCapReached(Number.POSITIVE_INFINITY, 10_000_000)).toBe(false);
    expect(walkCapReached(30, null)).toBe(false);
  });

  it("bills what finalize would log, so the summary that follows is the capped one", () => {
    // practicedDurationSec rounds to whole seconds; the check reads the same.
    expect(walkCapReached(30, 29_600)).toBe(practicedDurationSec(0, 29_600) >= 30);
  });
});

describe("the player's wiring", () => {
  // The loop runs on rAF and the audio clock, which a unit test has not got,
  // so the two call sites are read from the source.
  const source = readFileSync(join(__dirname, "exercise-player.tsx"), "utf8");

  it("asks the cap as each rep closes, on the endless walk only, and ends into the capped summary", () => {
    const close = source.slice(source.indexOf("function closeRep()"), source.indexOf("// The one loop."));
    expect(close).toContain("if (!bounded && walkCapReached(capLeftRef.current, lastScoredActiveMsRef.current)) {");
    expect(close).toContain("finalize(resultsRef.current, { capStopped: true });");
  });

  it("measures the readout against the note, never the voice against itself", () => {
    expect(source).not.toMatch(/\?\?\s*liveMidiFloat\)/);
    expect(source).toContain("const readout = centsReadout(currentCents);");
    // Centred against the guide's own note, per rep and segment.
    expect(source).toMatch(/centredReadoutCents\(\s*readoutCentreRef\.current,\s*`\$\{repIndexRef\.current\}:\$\{segmentIndexAt\(segsRef\.current, drawSec\)\}`/);
  });
});

describe("the player's control strip on desktop", () => {
  it("starts at the bar's own edge, because the Light / Dark / AI tab is hidden while a session is open", () => {
    const src = readFileSync(join(__dirname, "exercise-player.tsx"), "utf8");
    // The tab folds over the bottom-left corner from 641px up, 54px in, and
    // used to be dodged with padding. The session hides it instead, so
    // Reference is never under it.
    expect(src).toMatch(/<div className="flex items-center gap-2 [^"]*">\s*<SessionButton\s+label="Reference"/);
    expect(src).not.toContain("sm:pl-12");
    const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");
    expect(css).toMatch(/body:has\(\[data-session-shell\]\) suede-agent-view[^}]*display: none !important;/);
  });

  it("lets the lane shrink to the space it has, so the bar never covers its lowest notes", () => {
    const src = readFileSync(join(__dirname, "exercise-player.tsx"), "utf8");
    expect(src).toContain('className="block w-full min-h-0 flex-1"');
  });
});

describe("the live readout centred on the note", () => {
  /** Frames at 60 Hz on one note, `cents(t)` off a reference of 57, from t0 ms. */
  function sing(centre: OffsetCentre, key: string, t0: number, ms: number, cents: (t: number) => number) {
    const out: (number | null)[] = [];
    for (let t = t0; t < t0 + ms; t += 1000 / 60) {
      out.push(centredReadoutCents(centre, key, t, 57 + cents(t) / 100, 57));
    }
    return out;
  }

  it("reads an in-tune ±35 cent vibrato near 0, not -20 to +43", () => {
    const readings = sing(createOffsetCentre(), "0:0", 0, 1500, (t) => 35 * Math.sin(2 * Math.PI * 5.5 * (t / 1000)));
    const settled = readings.slice(Math.ceil((CENTRE_WINDOW_MS * 60) / 1000));
    expect(settled.every((c) => c !== null && Math.abs(c) <= 6)).toBe(true);
  });

  it("shows a dash for the first moment of each note, then the offset", () => {
    const centre = createOffsetCentre();
    const first = sing(centre, "0:0", 0, 600, () => 400);
    expect(first[0]).toBeNull();
    expect(first[Math.floor((READOUT_SETTLE_MS * 60) / 1000) - 1]).toBeNull();
    expect(first[first.length - 1]).toBe(400);
    // A new note starts over, with no carry from the last one.
    const next = sing(centre, "0:1", 600, 300, () => -30);
    expect(next[0]).toBeNull();
    expect(next[next.length - 1]).toBe(-30);
  });

  it("starts over when the lane redraws the voice in another octave, so the two never average", () => {
    // Drawn 7 semitones high, then 5 low: averaged, that read "1 semitone
    // low" while the line sat a fourth under the note.
    const carried = createOffsetCentre();
    sing(carried, "0:0", 0, 180, () => 700);
    const blended = sing(carried, "0:0", 180, 180, () => -500).at(-1)!;
    expect(blended).toBeGreaterThan(-200);
    const next = sing(createOffsetCentre(), "0:0", 180, 180, () => -500);
    expect(next[0]).toBeNull();
    expect(next.at(-1)).toBe(-500);
    const src = readFileSync(join(__dirname, "exercise-player.tsx"), "utf8");
    expect(src).toMatch(/if \(fold\.shift !== null && fold\.shift !== shift\) \{\s*readoutCentreRef\.current = createOffsetCentre\(\);/);
  });

  it("is a dash with no voice or between notes", () => {
    const centre = createOffsetCentre();
    expect(centredReadoutCents(centre, "0:0", 0, null, 57)).toBeNull();
    expect(centredReadoutCents(centre, "0:-1", 0, 57, null)).toBeNull();
  });
});
