import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { planDailyThree, type DailyPick } from "@/lib/daily-three";
import { DailyThreeCard } from "./daily-three-card";

const plan = planDailyThree({ sessions: [], day: "2026-09-03" });
const render = (move: Partial<DailyPick>) =>
  renderToStaticMarkup(
    <DailyThreeCard
      plan={{ ...plan, picks: plan.picks.map((p) => ({ ...p, ...move })) }}
      done={[false, false, false]}
      onStart={() => {}}
      errorExerciseId={null}
      error={null}
    />,
  );

describe("the tempo on today's three", () => {
  it("is said to a screen reader only while it is the usual one", () => {
    const html = render({ tempo: 1, step: "hold" });
    expect(html.match(/<span class="sr-only">Starting tempo 1×<\/span>/g)).toHaveLength(3);
    expect(html).not.toMatch(/stepped up|slowed down/);
  });

  it("is shown once it has moved", () => {
    expect(render({ tempo: 1.25, step: "up" })).toContain("</span>1.25× · stepped up");
    expect(render({ tempo: 0.75, step: "down" })).toContain("</span>0.75× · slowed down");
  });
});
