import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROGRESS, type ProgressState } from "@/lib/progress-shape";
import { localDay } from "@/lib/progress";
import { EXERCISES } from "./exercises";
import { routineById } from "./routines";
import type { SessionSummaryData } from "./lib";
import type { RoutineSummaryData } from "./routine-runner";

const stored = vi.hoisted(() => ({ progress: null as ProgressState | null }));

vi.mock("@/lib/pro", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/pro")>(),
  useIsPro: () => false,
  // Hydrated: the Pro nudges render as they do on a free singer's screen.
  useProReady: () => true,
}));

vi.mock("@/lib/progress", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/progress")>();
  return {
    ...actual,
    useProgress: () => stored.progress ?? actual.useProgress(),
  };
});

// The real results screen portals into document.body, which a server render
// has not got; this stand-in prints what the summary hands it.
vi.mock("@/components/practice/results-screen", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/components/practice/results-screen")>();
  return {
    ...actual,
    ResultsScreen: (props: {
      streakDays: number;
      score: number | null;
      xp: number;
      onAgain?: () => void;
      againLabel?: string;
      onPractice?: () => void;
      notice?: ReactNode;
      children?: ReactNode;
    }) => (
      <div>
        <span data-streak={props.streakDays} data-score={props.score ?? "none"} data-xp={props.xp} />
        <button type="button">Continue</button>
        {props.onAgain && <button type="button">{props.againLabel ?? "Play again"}</button>}
        {props.onPractice && <button type="button">Practice</button>}
        {props.notice}
        {props.children}
      </div>
    ),
  };
});

import { withStepResult } from "@/components/practice/step-results";
import { RoutineSummary, routineSummaryRows } from "./routine-summary";

const noop = () => {};
const routine = routineById("quick")!;

function sung(exerciseId: string, avgScore: number): SessionSummaryData {
  const ex = EXERCISES.find((e) => e.id === exerciseId)!;
  const rep = { root: 50, score: avgScore, avgCentsErr: 12, skipped: false };
  return { ex, results: [rep], avgScore, best: rep, xpGained: 20, newAchievements: [], mode: "sing-along" };
}

function render(data: RoutineSummaryData, capped?: boolean): string {
  return renderToStaticMarkup(
    <RoutineSummary data={data} onRepeat={noop} onHome={noop} onPractice={noop} capped={capped} />,
  );
}

const allSung: RoutineSummaryData = {
  routine,
  steps: routine.steps.map((s, i) => sung(s.exerciseId, 60 + i * 5)),
  completed: true,
};

beforeEach(() => {
  stored.progress = null;
});

describe("the routine summary", () => {
  it("offers another run and the weakest step while free practice is left", () => {
    const html = render(allSung);
    expect(html).toContain("Sing again");
    expect(html).toContain("Practice");
    expect(html).not.toContain("free minutes of guided practice");
  });

  it("never offers a start that does nothing once the free minutes are used", () => {
    const html = render(allSung, true);
    expect(html).not.toContain("Sing again");
    expect(html).not.toMatch(/>Practice</);
    expect(html).toContain("Continue");
    expect(html).toContain("That&#x27;s today&#x27;s 5 free minutes of guided practice.");
    expect(html).toContain("opens at midnight");
    // The way out names the limit just reached, as ear and breath's notes do.
    expect(html).toMatch(/<a[^>]*href="\/pro#buy"[^>]*>Keep practicing today with Pro, \$79 once<\/a>/);
  });

  it("shows no lapsed streak as alive when nothing was logged", () => {
    stored.progress = { ...DEFAULT_PROGRESS, streak: { current: 12, best: 12, lastDay: "2020-01-01" } };
    const skipped: RoutineSummaryData = { routine, steps: routine.steps.map(() => null), completed: false };
    const html = render(skipped);
    expect(html).toContain('data-streak="0"');
  });

  it("keeps a streak that is live today", () => {
    stored.progress = { ...DEFAULT_PROGRESS, streak: { current: 4, best: 6, lastDay: localDay() } };
    const html = render(allSung);
    expect(html).toContain('data-streak="4"');
  });

  it("says why nothing scored, and what to try, when every step closed unsung", () => {
    const silent: RoutineSummaryData = { routine, steps: routine.steps.map(() => null), completed: true };
    const html = render(silent);
    expect(html).toContain("Nothing was scored this run. If you were singing, the mic didn&#x27;t pick up a clear note");
    expect(html).toContain("then press Sing again.");
    expect(html).toContain("Sing again");
    // Not on a run that scored, and not once Sing again is gone at the cap.
    expect(render(allSung)).not.toContain("Nothing was scored this run");
    expect(render(silent, true)).not.toContain("Nothing was scored this run");
  });
});

describe("the Pro nudge under a routine's result", () => {
  // An even session count after the one-time Pro moment: the full card, whose
  // body says these scores feed tomorrow's plan.
  const cardProgress = (): ProgressState => ({
    ...DEFAULT_PROGRESS,
    sessions: [{ id: "s2" }, { id: "s1" }] as unknown as ProgressState["sessions"],
  });

  it("pitches Pro on a run that scored", () => {
    stored.progress = cardProgress();
    const html = render(allSung);
    expect(html).toContain("these included");
    // Tagged so a purchase records that a practice result asked (lib/pro-source.ts).
    expect(html).toMatch(/href="\/pro\?from=practice#buy"/);
  });

  it("is left off a run where nothing was sung, which scored and logged nothing", () => {
    stored.progress = cardProgress();
    const silent: RoutineSummaryData = { routine, steps: routine.steps.map(() => null), completed: true };
    const html = render(silent);
    expect(html).toContain("Nothing was scored this run");
    expect(html).toContain("Sing again");
    expect(html).not.toContain("these included");
    expect(html).not.toContain('href="/pro');
    // Nor the quiet one-line form on an odd count.
    stored.progress = { ...cardProgress(), sessions: cardProgress().sessions.slice(1) };
    expect(render(silent)).not.toContain('href="/pro');
    expect(render(allSung)).toContain("/pro#buy");
  });
});

describe("a run that warmed in before a later step", () => {
  // Quick from step 3 on a cold day: a few reps of step 1's exercise, then 3 on.
  const first = routine.steps[0].exerciseId;
  const third = routine.steps[2].exerciseId;
  const steps = [sung(first, 70), null, sung(third, 64), ...routine.steps.slice(3).map((s) => sung(s.exerciseId, 66))];

  it("names the warm-in row, and leaves the step it skipped past out of this run", () => {
    const rows = routineSummaryRows({ routine, steps, completed: true, startStep: 2, warmIn: true });
    expect(rows[0]).toMatchObject({ label: `Warm-in: ${EXERCISES.find((e) => e.id === first)!.title}`, score: 70 });
    expect(rows[1]).toMatchObject({ score: null, note: "not in this run" });
    expect(rows[2]).toMatchObject({ score: 64 });
  });

  it("keeps the plain title when there was no warm-in, or it was skipped", () => {
    const title = EXERCISES.find((e) => e.id === first)!.title;
    expect(routineSummaryRows(allSung)[0].label).toBe(title);
    const skippedWarmIn = routineSummaryRows({ routine, steps: [null, ...steps.slice(1)], completed: true, startStep: 2, warmIn: true });
    expect(skippedWarmIn[0]).toMatchObject({ label: title, score: null, note: "not in this run" });
  });
});

describe("a Pro routine that warmed in before a later step", () => {
  // Mix opens on an octave slide through the break, so its warm-in is lip trills.
  const mix = routineById("mix")!;
  const steps = [sung("lip-trill-scale", 72), null, ...mix.steps.slice(2).map((s) => sung(s.exerciseId, 66))];

  it("names the warm-in exercise actually sung, not the routine's first step", () => {
    const rows = routineSummaryRows({ routine: mix, steps, completed: true, startStep: 2, warmIn: true });
    expect(rows[0]).toMatchObject({ label: "Warm-in: Lip-trill arpeggio", score: 72 });
    expect(rows[0].label).not.toContain("Ng slide");
  });
});

describe("a routine resumed part-way by a program row", () => {
  // Morning reset carried on from step 4, the cap having stopped it at step 3
  // the day before; the warm-in is off, so steps 1–3 were never written.
  const morning = routineById("morning")!;
  const n = morning.steps.length;
  const resumed = () => {
    let steps: (SessionSummaryData | null)[] = [];
    for (let i = 3; i < n; i++) steps = withStepResult(steps, i, sung(morning.steps[i].exerciseId, 70 + i), n);
    return steps;
  };

  it("reaches its summary with a score, not the room's error screen", () => {
    const data: RoutineSummaryData = { routine: morning, steps: resumed(), completed: true, startStep: 3 };
    const html = render(data);
    const expected = Math.round(morning.steps.slice(3).reduce((a, _, k) => a + 73 + k, 0) / (n - 3));
    expect(html).toContain(`data-score="${expected}"`);
    expect(html).toContain(`data-xp="${20 * (n - 3)}"`);
    const rows = routineSummaryRows(data);
    expect(rows.slice(0, 3).every((r) => r.note === "not in this run" && r.score === null)).toBe(true);
    expect(rows.slice(3).every((r) => r.score !== null)).toBe(true);
  });

  it("reads an array with holes or undefined entries without dereferencing them", () => {
    // The shape the old copy-and-assign produced: holes before step 4, then
    // explicit undefined after the next spread.
    const holey = [undefined, undefined, undefined, sung(morning.steps[3].exerciseId, 80), sung(morning.steps[4].exerciseId, 60)] as unknown as (SessionSummaryData | null)[];
    const html = render({ routine: morning, steps: holey, completed: false, startStep: 3 });
    expect(html).toContain('data-score="70"');
  });
});

describe("a routine the free minutes stopped", () => {
  const steps = [sung(routine.steps[0].exerciseId, 90), ...routine.steps.slice(1).map(() => null)];
  const stopped: RoutineSummaryData = { routine, steps, completed: false, capStoppedAt: 1 };

  it("calls the steps it never reached not reached, not skipped", () => {
    const rows = routineSummaryRows(stopped);
    expect(rows[0]).toMatchObject({ score: 90 });
    expect(rows.slice(1).every((r) => r.note === "not reached")).toBe(true);
    // A step skipped by hand before the cap still reads skipped.
    const skippedFirst = routineSummaryRows({ ...stopped, steps: [steps[0], null, ...steps.slice(2)], capStoppedAt: 2 });
    expect(skippedFirst[1].note).toBe("skipped");
    expect(skippedFirst[2].note).toBe("not reached");
  });

  it("says how many steps the minutes ran out before, ahead of the rows", () => {
    const html = render(stopped, true);
    expect(html).toContain(`ran out before the last ${routine.steps.length - 1} steps of this run.`);
    expect(html).not.toContain("That&#x27;s today&#x27;s 5 free minutes");
    expect(html).toMatch(/<a[^>]*href="\/pro#buy"[^>]*>Keep practicing today with Pro, \$79 once<\/a>/);
  });
});

describe("a low routine result", () => {
  const low: RoutineSummaryData = {
    routine,
    steps: routine.steps.map((s) => sung(s.exerciseId, 13)),
    completed: true,
  };

  it("says what a low score usually means and what to do, above the Pro pitch", () => {
    const html = render(low).replace(/<!-- -->/g, "");
    expect(html).toContain("What a low score usually means");
    expect(html).toContain("press Reference and hum its first note");
    expect(html).toMatch(/<a[^>]*href="\/ear-training"[^>]*>Pitch match in ear training<\/a>/);
    expect(html.indexOf("What a low score usually means")).toBeLessThan(html.indexOf("full daily plan"));
    // The practice button stays.
    expect(html).toContain(">Practice<");
  });

  it("keeps the note to low scores, and off a capped run, where ear training is closed too", () => {
    expect(render(allSung)).not.toContain("What a low score usually means");
    expect(render(low, true)).not.toContain("What a low score usually means");
  });
});

describe("the routine's lean", () => {
  const leaning = (centsSec: number): RoutineSummaryData => ({
    routine,
    steps: routine.steps.map((s) => {
      const step = sung(s.exerciseId, 70);
      const rep = { ...step.results[0], lean: { sec: 3, centsSec } };
      return { ...step, results: [rep], best: rep };
    }),
    completed: true,
  });

  it("names a lean across every step's in-tune singing", () => {
    const html = render(leaning(-45)).replace(/<!-- -->/g, "");
    expect(html).toContain("You sat about 15 cents under the notes on average. Think slightly higher.");
    expect(render(leaning(45)).replace(/<!-- -->/g, "")).toContain("15 cents over the notes on average. Think slightly lower.");
  });

  it("says nothing about a lean too small to act on", () => {
    expect(render(leaning(-9))).not.toContain("You sat about");
  });
});
