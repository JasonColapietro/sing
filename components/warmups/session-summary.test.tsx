import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROGRESS, type ProgressState } from "@/lib/progress-shape";
import { localDay } from "@/lib/progress";
import { planDailyThree } from "@/lib/daily-three";
import { EXERCISES, PRO_PACKS, buildSegments } from "./exercises";
import { createRepScorer } from "./scoring";
import { targetMidiAt, type RepResult } from "./lib";
import { midiToFreq } from "@/lib/audio/notes";
import type { SessionSummaryData } from "./lib";

const stored = vi.hoisted(() => ({ progress: null as ProgressState | null }));
const guide = vi.hoisted(() => ({ pct: 70 }));

vi.mock("./prefs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./prefs")>();
  return {
    ...actual,
    useWarmupPrefs: () => ({ ...actual.DEFAULT_WARMUP_PREFS, guidePct: guide.pct }),
  };
});

vi.mock("@/lib/pro", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/pro")>(),
  useIsPro: () => false,
}));

vi.mock("@/lib/progress", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/progress")>();
  return {
    ...actual,
    useProgress: () => stored.progress ?? actual.useProgress(),
  };
});

import {
  CAP_STOPPED_LINE,
  SessionSummary,
  ladderBreakAlongWalk,
  offOnAverage,
  offWithDirection,
} from "./session-summary";

const plan = planDailyThree({ sessions: [], day: "2026-09-03" });
const noop = () => {};

function summaryFor(exerciseId: string): SessionSummaryData {
  const ex = EXERCISES.find((e) => e.id === exerciseId)!;
  const rep = { root: 50, score: 82, avgCentsErr: 12, skipped: false };
  return { ex, results: [rep], avgScore: 82, best: rep, xpGained: 20, newAchievements: [], mode: "sing-along" };
}

function render(
  data: SessionSummaryData,
  opts: { done?: boolean[]; capped?: boolean; daily?: boolean } = {},
): string {
  return renderToStaticMarkup(
    <SessionSummary
      data={data}
      daily={opts.daily === false ? null : { plan, done: opts.done ?? [true, false, false] }}
      capped={opts.capped}
      onDaily={noop}
      onNext={noop}
      onLibrary={noop}
    />,
  );
}

beforeEach(() => {
  stored.progress = null;
  guide.pct = 70;
});

describe("the single-exercise summary after one of today's three", () => {
  const first = plan.picks[0].exercise.id;

  it("offers the next unsung pick, not the next exercise in the catalogue", () => {
    const html = render(summaryFor(first));
    expect(html).toContain("Today&#x27;s three · 1 of 3 done");
    expect(html).toContain(plan.picks[1].exercise.title);
    expect(html).toContain("Sing it");
    expect(html).not.toContain("Next exercise");
  });

  it("says the three are done and when the next three arrive", () => {
    const html = render(summaryFor(first), { done: [true, true, true] });
    expect(html).toContain("Today&#x27;s three: done");
    expect(html).toContain("A new three is picked from your scores tomorrow.");
    expect(html).not.toContain("Sing it");
  });

  it("ends on the cap wall's ways forward once the free minutes are used, not a dead button", () => {
    const html = render(summaryFor(first), { capped: true });
    expect(html).not.toContain("Available tomorrow");
    expect(html).not.toContain("Sing it");
    expect(html).not.toContain("Next exercise");
    expect(html).toContain("That&#x27;s today&#x27;s 5 free minutes");
    expect(html).toContain("Free practice is used for today.");
    expect(html).toContain("Pro has no daily limit, and adds every step");
    // No dead button: running this ladder again is gone, not disabled.
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
    expect(html).not.toContain("Run this ladder again");
    // The cap card sits straight under the score card, before the
    // diagnosis, the share card and the saved card.
    const capAt = html.indexOf("That&#x27;s today&#x27;s 5 free minutes");
    expect(capAt).toBeGreaterThan(html.indexOf("Average score"));
    expect(capAt).toBeLessThan(html.indexOf("What that means"));
    expect(capAt).toBeLessThan(html.indexOf("Saved to your progress"));
    // The same set as every cap wall: the priced buy button first, then the
    // free studio, then the restore link.
    const buy = html.search(/<a[^>]*href="\/pro#buy"[^>]*><span class="inline-grid"><span[^>]*>Keep practicing today with Pro: \$79 once<\/span>/);
    const studio = html.indexOf('href="/studio"');
    const restore = html.indexOf('href="/pro#restore"');
    expect(buy).toBeGreaterThan(-1);
    expect(studio).toBeGreaterThan(buy);
    expect(restore).toBeGreaterThan(studio);
    // The library is still one tap away.
    expect(html).toContain("Back to library");
  });

  it("says when the walk stopped itself at the cap, with the score", () => {
    const html = render({ ...summaryFor(first), capStopped: true }, { capped: true });
    const line = html.indexOf(CAP_STOPPED_LINE.replace(/'/g, "&#x27;"));
    expect(line).toBeGreaterThan(html.indexOf("Average score"));
    // In the first card, ahead of the cap card's heading.
    expect(line).toBeLessThan(html.indexOf("That&#x27;s today&#x27;s 5 free minutes"));
    expect(html.split("The exercise stopped").length).toBe(2);
    expect(render(summaryFor(first), { capped: true })).not.toContain("The exercise stopped");
  });

  it("keeps running the ladder again for a singer under the cap", () => {
    const html = render(summaryFor(first));
    expect(html).toContain("Run this ladder again");
    expect(html).not.toContain("That&#x27;s today&#x27;s 5 free minutes");
  });

  it("keeps the catalogue's next exercise for one outside today's three", () => {
    const outside = EXERCISES.find((e) => !plan.picks.some((p) => p.exercise.id === e.id))!;
    const html = render(summaryFor(outside.id));
    expect(html).toContain("Keep going");
    expect(html).toContain("Next exercise");
    expect(html).not.toContain("Today&#x27;s three");
  });
});

describe("the saved card", () => {
  it("names the live streak and what singing tomorrow makes it", () => {
    stored.progress = { ...DEFAULT_PROGRESS, streak: { current: 4, best: 6, lastDay: localDay() } };
    const html = render(summaryFor(plan.picks[0].exercise.id), { daily: false });
    expect(html).toContain("4-day streak");
    expect(html).toContain("Sing tomorrow to make it 5.");
  });

  it("says tomorrow's three reads this score, once and only where it does", () => {
    const line = "Tomorrow&#x27;s three reads your recent scores, this one included.";
    expect(render(summaryFor(plan.picks[0].exercise.id), { daily: false })).toContain(line);
    // The done card below already says a new three is picked from the scores.
    expect(render(summaryFor(plan.picks[0].exercise.id), { done: [true, true, true] })).not.toContain(line);
    // Today's three is planned from the free catalogue: a pack score is not read.
    const pack = PRO_PACKS[0].exercises[0];
    const rep = { root: 50, score: 82, avgCentsErr: 12, skipped: false };
    const html = render(
      { ex: pack, results: [rep], avgScore: 82, best: rep, xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).not.toContain(line);
  });

  it("names no streak that has lapsed", () => {
    stored.progress = { ...DEFAULT_PROGRESS, streak: { current: 12, best: 12, lastDay: "2020-01-01" } };
    const html = render(summaryFor(plan.picks[0].exercise.id), { daily: false });
    expect(html).not.toContain("day streak");
    expect(html).not.toContain("Sing tomorrow");
  });
});

describe("the ladder diagnosis on a descending drill", () => {
  // tongue-trill-descent walks C4 down to F#3, and the low end came apart.
  const scores = [92, 90, 88, 85, 60, 40, 30];
  const reps = scores.map((score, i) => ({ root: 60 - i, score, avgCentsErr: 20, skipped: false }));

  it("finds the break along the descent, not only on a climb", () => {
    expect(ladderBreakAlongWalk(reps, true)).toEqual({ root: 56, heldAt: 92, score: 60, drop: 32 });
    // The climb-only reading resets on every falling root and finds nothing.
    expect(ladderBreakAlongWalk(reps, false)).toBeNull();
  });

  it("does not tell a singer whose low notes fell apart that the ladder held", () => {
    const ex = EXERCISES.find((e) => e.id === "tongue-trill-descent")!;
    const avgScore = Math.round(scores.reduce((a, s) => a + s, 0) / scores.length);
    const html = render(
      { ex, results: reps, avgScore, best: reps[0], xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).not.toContain("held together across the whole ladder");
    expect(html).toContain("The ladder held at 92% until");
    expect(html).toContain("then dropped 32 points");
  });

  it("names a low, level ladder by its average, never as sitting under the note", () => {
    // The score keeps absolute cents, so it cannot tell flat from sharp:
    // "under the target" would steer a sharp singer the wrong way.
    const ex = EXERCISES.find((e) => e.id === "tongue-trill-descent")!;
    const level = [40, 42, 38, 41, 39].map((score, i) => ({ root: 60 - i, score, avgCentsErr: 60, skipped: false }));
    expect(ladderBreakAlongWalk(level, true)).toBeNull();
    const html = render(
      { ex, results: level, avgScore: 40, best: level[1], xpGained: 5, newAchievements: [], mode: "sing-along" },
      { daily: false },
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("No single root came apart. Your average across the whole ladder stayed under 50% instead");
    expect(html).not.toContain("sat under the");
  });

  it("draws the practice rooms' three-star scale, not the songbook's five", () => {
    const html = render(summaryFor(plan.picks[0].exercise.id), { daily: false });
    // An 82 is two of three practice stars, as the library and /progress count it.
    expect(html).toContain('★★☆</span><span class="sr-only">2 of 3 stars</span>');
    // The share card on the same screen counts the same stars: an 82 is four
    // of five on the songbook's scale, which is the second rating this
    // screen used to show for one run.
    expect(html).not.toContain("of 5 stars");
    expect(html).not.toContain("★★★★☆");
    expect(html.match(/2 of 3 stars/g)?.length).toBe(2);
  });

  it("names the weakest note's share by the scoring window, never as in tune", () => {
    // The ±50-cent window passes a phrase sung clearly flat (book chapter 9);
    // the studio's ±15-cent green zone is what in tune means on this site.
    const ex = EXERCISES.find((e) => e.id === plan.picks[0].exercise.id)!;
    const notes = [{ midi: 52, hitSec: 1, possibleSec: 2, centsSum: 40 * 60, centsFrames: 60 }];
    const rep = { root: 50, score: 50, avgCentsErr: 40, skipped: false, notes };
    const html = render(
      { ex, results: [rep], avgScore: 50, best: rep, xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).toContain("was the shakiest note in the session: within 50 cents of the target for 50% of its scored time, about 40 cents off on average.");
    expect(html).not.toMatch(/in tune/i);
  });

  it("says a miss of a semitone or more in semitones, as the live readout does", () => {
    const ex = EXERCISES.find((e) => e.id === plan.picks[0].exercise.id)!;
    const notes = [{ midi: 53, hitSec: 0, possibleSec: 2, centsSum: 400.2 * 60, centsFrames: 60 }];
    const rep = { root: 53, score: 40, avgCentsErr: 400, skipped: false, notes };
    const html = render(
      { ex, results: [rep], avgScore: 40, best: rep, xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).toContain("for 0% of its scored time, about 4 semitones off on average.");
    expect(html).not.toContain("400.2");
    // The best rep names its root as a root, not a bare note beside the
    // shakiest one.
    expect(html).toContain("on root F3");
  });

  it("words the average miss like centsReadout", () => {
    expect(offOnAverage(40)).toBe("about 40 cents off on average");
    expect(offOnAverage(99.4)).toBe("about 99 cents off on average");
    expect(offOnAverage(99.6)).toBe("about 1 semitone off on average");
    expect(offOnAverage(149)).toBe("about 1 semitone off on average");
    expect(offOnAverage(150)).toBe("about 2 semitones off on average");
    expect(offOnAverage(-400.2)).toBe("about 4 semitones off on average");
  });
});

describe("what the summary says the score measured", () => {
  const ex = EXERCISES[0];
  const rep = { root: 50, score: 82, avgCentsErr: 12, skipped: false };
  const data = (mode: SessionSummaryData["mode"]): SessionSummaryData => ({
    ex, results: [rep], avgScore: 82, best: rep, xpGained: 20, newAchievements: [], mode,
  });

  it("says the guide was sounding in sing-along with the guide on", () => {
    const html = render(data("sing-along"), { daily: false });
    expect(html).toContain("The guide was sounding while you sang");
  });

  it("does not say the guide was sounding when it was set to Off", () => {
    // Off plays the pattern once at the start and nothing under the voice.
    guide.pct = 0;
    const html = render(data("sing-along"), { daily: false });
    expect(html).not.toContain("The guide was sounding while you sang");
    expect(html).toContain(
      "The guide was off while you sang (it played the pattern once at the start), so this score measures how well you held to notes you were carrying yourself.",
    );
  });

  it("keeps call and response's own line while the reference plays", () => {
    expect(render(data("call-response"), { daily: false })).toContain("The guide had stopped before you sang");
  });

  it("does not say a guide stopped in call and response when the reference was off", () => {
    // The level governs the reference itself there: at Off no pitch plays.
    guide.pct = 0;
    const html = render(data("call-response"), { daily: false });
    expect(html).not.toContain("The guide had stopped before you sang");
    expect(html).toContain(
      "The reference was off, so no note played before you sang, and this score measures how well you found and held each note on your own.",
    );
  });

  it("words what was heard during the reps, not the slider as it stands at End", () => {
    // Off for every rep, turned to 70% just before End.
    guide.pct = 70;
    const offThenUp = render({ ...data("sing-along"), guide: "off" }, { daily: false });
    expect(offThenUp).not.toContain("The guide was sounding while you sang");
    expect(offThenUp).toContain("The guide was off while you sang (it played the pattern once at the start)");
    // 70% for every rep, turned Off just before End.
    guide.pct = 0;
    const upThenOff = render({ ...data("sing-along"), guide: "on" }, { daily: false });
    expect(upThenOff).toContain("The guide was sounding while you sang");
    expect(render({ ...data("call-response"), guide: "on" }, { daily: false })).toContain(
      "The guide had stopped before you sang",
    );
  });

  it("says so when the guide changed partway through", () => {
    expect(render({ ...data("sing-along"), guide: "partly" }, { daily: false })).toContain(
      "The guide was sounding for part of the time you sang and off for the rest, so this score mixes notes you could hear with notes you were carrying yourself.",
    );
    expect(render({ ...data("call-response"), guide: "partly" }, { daily: false })).toContain(
      "The reference was on for part of the session and off for the rest, so this score mixes notes you heard first with notes you found on your own.",
    );
  });

  it("names no shakiest note when every scored note held for all of its time", () => {
    const notes = [{ midi: 52, hitSec: 2, possibleSec: 2, centsSum: 8 * 60, centsFrames: 60 }];
    const clean = { ...rep, score: 100, notes };
    const html = render(
      { ex, results: [clean], avgScore: 100, best: clean, xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).not.toContain("shakiest note");
  });

  it("names no shakiest note for an in-tune vibrato that held 97% of its time", () => {
    // A vibrato centred on the note swings ~17 cents either side of it: held
    // nearly all the time, yet averaging 17 cents away. That is not shaky.
    const notes = [{ midi: 51, hitSec: 1.94, possibleSec: 2, centsSum: 17 * 60, centsFrames: 60 }];
    const wobble = { ...rep, score: 97, notes };
    const html = render(
      { ex, results: [wobble], avgScore: 97, best: wobble, xpGained: 20, newAchievements: [], mode: "sing-along" },
      { daily: false },
    );
    expect(html).not.toContain("shakiest note");
  });

  it("sells Pro's per-note chart as a chart, not a view over time", () => {
    // Pro's 'Accuracy by note' is one tally across every kept session, one
    // bar per note with no time axis (components/progress/pro-charts.tsx).
    // The nudge renders only once Pro status is known, so the copy is read
    // from both warmup summaries' source.
    for (const file of ["session-summary.tsx", "routine-summary.tsx"]) {
      const src = readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8");
      expect(src, file).toContain("Pro adds the full daily coach plan, a per-note accuracy chart and no daily limit.");
      expect(src, file).not.toMatch(/accuracy over time|accuracy trends?/);
    }
  });
});

describe("the lean line", () => {
  const ex = EXERCISES[0];
  const rep = (centsSec: number, sec = 3) => ({ root: 50, score: 80, avgCentsErr: 15, skipped: false, lean: { sec, centsSec } });
  const data = (results: ReturnType<typeof rep>[]): SessionSummaryData => ({
    ex,
    results,
    avgScore: 80,
    best: results[0],
    xpGained: 10,
    newAchievements: [],
    mode: "sing-along",
  });

  it("says which side of the notes the singer sat on, and which way to think", () => {
    // Two reps, 6 s in tune, averaging 18 cents under.
    const html = render(data([rep(-54), rep(-54)]), { daily: false }).replace(/<!-- -->/g, "");
    expect(html).toContain("You sat about 18 cents under the notes on average. Think slightly higher.");
    const sharp = render(data([rep(36), rep(36)]), { daily: false }).replace(/<!-- -->/g, "");
    expect(sharp).toContain("You sat about 12 cents over the notes on average. Think slightly lower.");
  });

  it("stays quiet for a small lean or too little singing to judge", () => {
    expect(render(data([rep(-15), rep(-15)]), { daily: false })).not.toContain("You sat about");
    expect(render(data([rep(-60, 1.5)]), { daily: false })).not.toContain("You sat about");
  });
});

describe("a single warmup sung on a different note from the guide", () => {
  /** Reps of `id` sung a steady `semis` off the guide, through the real scorer. */
  function sungOff(id: string, semis: number, reps = 4): SessionSummaryData {
    const ex = EXERCISES.find((e) => e.id === id)!;
    const results: RepResult[] = [];
    for (let k = 0; k < reps; k++) {
      const root = 50 + k;
      const { segs } = buildSegments(ex, root, 1);
      const scorer = createRepScorer(segs);
      for (const seg of segs) {
        for (let t = seg.t0 + 1 / 120; t < seg.t0 + seg.dur; t += 1 / 60) {
          scorer.feed(t, midiToFreq(targetMidiAt(segs, t)! + semis), 1 / 60);
        }
      }
      results.push(scorer.result(root)!);
    }
    const avgScore = Math.round(results.reduce((a, r) => a + r.score, 0) / results.length);
    return { ex, results, avgScore, best: results[0], xpGained: 20, newAchievements: [], mode: "sing-along" };
  }

  it("says the ladder sat away from the guide, which way, and coaches, instead of 'repeat slower'", () => {
    const html = render(sungOff("five-note-scale", 4), { daily: false });
    expect(html).toContain(
      "No single root came apart: the whole ladder sat away from the guide, about 4 semitones high on average. That usually means the voice settled on a different note, not that it was badly sung.",
    );
    expect(html).not.toContain("repeating slower");
    // The weakest note says its direction too.
    expect(html).toMatch(/was the shakiest note in the session: [^<]*about 4 semitones high on average\./);
    // The routine's low-score coaching, under the score card.
    expect(html).toContain("What a low score usually means");
    expect(html).toContain('href="/ear-training"');
    expect(html.indexOf("What a low score usually means")).toBeLessThan(html.indexOf("What that means"));
  });

  it("keeps the coaching out at the cap, and off a good score", () => {
    expect(render(sungOff("five-note-scale", 4), { daily: false, capped: true })).not.toContain(
      "What a low score usually means",
    );
    expect(render(sungOff("five-note-scale", 0.1), { daily: false })).not.toContain(
      "What a low score usually means",
    );
  });

  it("words a direction like the live readout", () => {
    expect(offWithDirection(-400.2)).toBe("about 4 semitones low on average");
    expect(offWithDirection(120)).toBe("about 1 semitone high on average");
    expect(offWithDirection(-35)).toBe("about 35 cents under on average");
  });
});
