import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createToolClock } from "./tool-clock";

const MIN = 60_000;
const CHUNK = 300;

/** Ticks the room's one-second interval from `from` to `to`, counting chunks logged. */
function tick(clock: ReturnType<typeof createToolClock>, from: number, to: number): number {
  let chunks = 0;
  for (let t = from; t <= to; t += 1000) if (clock.takeChunk(CHUNK, t)) chunks++;
  return chunks;
}

describe("tool time (R5)", () => {
  it("logs nothing for ten minutes with the drone on in a hidden tab", () => {
    const clock = createToolClock();
    clock.report("drone", true, 0);
    clock.setHidden(true, 0);
    expect(tick(clock, 0, 10 * MIN)).toBe(0);
    expect(clock.total(10 * MIN)).toBe(0);
  });

  it("does not log a chunk an hour hidden in the background, which used to be twelve", () => {
    const clock = createToolClock();
    clock.report("metronome", true, 0);
    clock.setHidden(true, 30_000);
    expect(tick(clock, 30_000, 60 * MIN)).toBe(0);
    clock.setHidden(false, 60 * MIN);
    // Only the thirty visible seconds before it was hidden are banked.
    expect(clock.takeRemainder(15, 60 * MIN)).toBe(30);
  });

  it("picks up again when the tab is shown with a tool still running", () => {
    const clock = createToolClock();
    clock.report("drone", true, 0);
    clock.setHidden(true, 2 * MIN);
    clock.setHidden(false, 50 * MIN);
    expect(tick(clock, 50 * MIN, 53 * MIN + 1000)).toBe(1);
  });

  it("logs a chunk every five visible minutes and a remainder once", () => {
    const clock = createToolClock();
    clock.report("piano", true, 0);
    expect(tick(clock, 0, 11 * MIN)).toBe(2);
    clock.report("piano", false, 11 * MIN);
    expect(clock.takeRemainder(15, 11 * MIN)).toBe(60);
    expect(clock.takeRemainder(15, 12 * MIN)).toBe(0);
  });

  it("starts paused on a page that opens hidden", () => {
    const clock = createToolClock(true);
    clock.report("drone", true, 0);
    expect(clock.total(5 * MIN)).toBe(0);
  });
});

describe("the tools room's timers (R7)", () => {
  it("clears the XP note's timer when the page goes", () => {
    const src = readFileSync(new URL("./tools-page.tsx", import.meta.url), "utf8");
    expect(src).toContain("useEffect(() => () => window.clearTimeout(noteTimer.current), []);");
    expect(src).toContain('document.addEventListener("visibilitychange", onVisibility);');
  });
});
