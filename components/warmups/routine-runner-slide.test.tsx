import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// SessionShell is a portal and renders nothing on the server, so the slide's
// contents are rendered in place here.
vi.mock("@/components/practice/session-shell", () => ({
  SESSION_FOCUS: "",
  SessionShell: ({ children, bottom }: { children: ReactNode; bottom?: ReactNode }) => (
    <div>
      {children}
      {bottom}
    </div>
  ),
}));

import type { UsePitchResult } from "@/lib/audio/use-pitch";
import type { VocalRange } from "@/lib/progress";
import { RoutineRunner, WARM_IN_MAX_REPS, warmInStep } from "./routine-runner";
import { ROUTINES, SKIP_INTRO_SEC, STEP_INTRO_SEC, isFreeExercise, routineById, stepExercise } from "./routines";

/** Quick's third step is the N run, a twelfth. */
function slide(range: VocalRange): string {
  const html = renderToStaticMarkup(
    <RoutineRunner
      routine={routineById("quick")!}
      startStep={2}
      pitch={{} as UsePitchResult}
      range={range}
      onDone={() => {}}
      onQuit={() => {}}
    />,
  );
  // Adjacent text nodes may carry empty comment separators; read the text.
  return html.replace(/<!-- -->/g, "");
}

describe("the slide for a step the saved range cannot hold", () => {
  it("says why it is skipped, in place of the how-to, and offers only Next", () => {
    const html = slide({ lowMidi: 45, highMidi: 62 });
    expect(html).toContain("Skipping");
    expect(html).toContain("N run");
    expect(html).toContain("every rep would reach the highest note your range test found and start below the lowest");
    // The step is never sung: no tip, no rep count, no Start or Skip.
    expect(html).not.toContain("tongue on the roof of the mouth");
    expect(html).not.toContain("13 reps");
    expect(html).not.toContain("</svg> Start</button>");
    expect(html).not.toContain("</svg> Skip</button>");
    expect(html).toContain("</svg> Next</button>");
    expect(html).toContain(`Next step in ${SKIP_INTRO_SEC}<`);
  });

  it("is the usual intro when the range holds the run", () => {
    const html = slide({ lowMidi: 45, highMidi: 69 });
    // A `?step=3` link with no warm-in opens on this step: it is first up (R4).
    expect(html).toContain("First up");
    expect(html).not.toContain("Up next");
    expect(html).toContain("13 reps");
    expect(html).toContain("</svg> Start</button>");
    expect(html).toContain("</svg> Skip</button>");
    expect(html).not.toContain("Skipping");
    expect(html).toContain(`Starting in ${STEP_INTRO_SEC}<`);
  });
});

/** Daily's third step is the Octave siren; its first is the Lip-trill arpeggio. */
function dailyFromStep3(warmIn: boolean, range: VocalRange = {}): string {
  return renderToStaticMarkup(
    <RoutineRunner
      routine={routineById("daily")!}
      startStep={2}
      warmIn={warmIn}
      pitch={{} as UsePitchResult}
      range={range}
      onDone={() => {}}
      onQuit={() => {}}
    />,
  ).replace(/<!-- -->/g, "");
}

describe("a routine opened part-way through on a cold day", () => {
  it("warms in on a few reps of its first exercise before the linked step", () => {
    const html = dailyFromStep3(true);
    expect(html).toContain("Warm-in: Lip-trill arpeggio");
    expect(html).toContain(`${WARM_IN_MAX_REPS} reps`);
    expect(html).toContain("No warmup yet today, so a few easy reps come first. Then step 3.");
    expect(html).not.toContain("Octave siren");
  });

  it("opens on the linked step when the voice is already warm", () => {
    const html = dailyFromStep3(false);
    expect(html).toContain("Octave siren");
    expect(html).not.toContain("Warm-in");
  });

  it("is never longer than the routine's own first step", () => {
    expect(warmInStep(routineById("daily")!)).toEqual({ exerciseId: "lip-trill-scale", reps: 6 });
    expect(warmInStep(routineById("high-notes")!)).toEqual({ exerciseId: "lip-trill-scale", reps: 6 });
    expect(warmInStep(routineById("morning")!).reps).toBe(6);
    expect(warmInStep(routineById("recovery")!).reps).toBe(6);
  });

  it("keeps a free routine's own first exercise when it is a free beginner one", () => {
    for (const r of ROUTINES) {
      const first = r.steps[0];
      if (!isFreeExercise(first.exerciseId) || stepExercise(first).tier !== "beginner") continue;
      expect(warmInStep(r)).toEqual({ exerciseId: first.exerciseId, reps: Math.min(WARM_IN_MAX_REPS, first.reps) });
    }
    expect(warmInStep(routineById("morning")!).exerciseId).toBe("morning-hum");
  });

  it("warms a Pro routine in on lip trills, never its first exercise through the break", () => {
    const mix = routineById("mix")!;
    expect(mix.steps[0].exerciseId).toBe("mix-ng-slide");
    expect(warmInStep(mix)).toEqual({ exerciseId: "lip-trill-scale", reps: WARM_IN_MAX_REPS });
    // Any first exercise that is not a free beginner one falls back too.
    expect(warmInStep(routineById("full")!).exerciseId).toBe("lip-trill-scale");
    const fallback = stepExercise(warmInStep(mix));
    expect(fallback.tier).toBe("beginner");
    expect(isFreeExercise(fallback.id)).toBe(true);

    const html = renderToStaticMarkup(
      <RoutineRunner
        routine={mix}
        startStep={2}
        warmIn
        pitch={{} as UsePitchResult}
        range={{}}
        onDone={() => {}}
        onQuit={() => {}}
      />,
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Warm-in: Lip-trill arpeggio");
    expect(html).not.toContain("Ng slide through the break");
  });

  it("skips the warm-in when the step it resumes is the warm-in's own exercise", () => {
    // Full opens on the Ng siren (not beginner), so it warms in on lip trills,
    // which are its step 2: resuming there is already the gentle start.
    const full = routineById("full")!;
    expect(full.steps[1].exerciseId).toBe(warmInStep(full).exerciseId);
    const html = renderToStaticMarkup(
      <RoutineRunner
        routine={full}
        startStep={1}
        warmIn
        pitch={{} as UsePitchResult}
        range={{}}
        onDone={() => {}}
        onQuit={() => {}}
      />,
    ).replace(/<!-- -->/g, "");
    expect(html).not.toContain("Warm-in:");
    expect(html).toContain("Lip-trill arpeggio");
  });
});

describe("the first slide of a resumed warmup run (R4)", () => {
  it("is First up with no warm-in, and the step after a warm-in is Up next", () => {
    const html = dailyFromStep3(false);
    expect(html).toMatch(/aria-label="First up: /);
    expect(dailyFromStep3(true)).toMatch(/aria-label="First up: Warm-in/);
  });
});
