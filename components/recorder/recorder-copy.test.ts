import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const page = readFileSync(new URL("./recorder-page.tsx", import.meta.url), "utf8");
const route = readFileSync(new URL("../../app/recorder/page.tsx", import.meta.url), "utf8");

describe("recorder copy and the take limit", () => {
  it("states the five-minute take limit the record clock enforces", () => {
    // Every take stops at MAX_SEC. "No time limit" on a recorder reads as
    // recording length, so the free claim is about the day, not the take.
    expect(page).toMatch(/const MAX_SEC = 300;/);
    expect(page).toContain("Record yourself singing in takes of up to five minutes");
    expect(page).toContain("Takes stop automatically at 5:00.");
  });

  it("never promises no time limit in the subtitle or the search snippet", () => {
    expect(page).not.toMatch(/no time limit/i);
    expect(route).not.toMatch(/no time limit/i);
    expect(page).toContain("Free with no daily limit, and every take stays on this device.");
    expect(route).toContain("Free with no daily limit, and every take stays on your device.");
  });

  it("says why a silent take earned nothing, as the other mic rooms do", () => {
    // A take long enough to log that the mic heard nothing in is kept but not
    // logged; without a note the singer saw no XP and no reason.
    expect(page).toMatch(/setSilentTake\(!result && durationSec >= RECORDING_MIN_LOG_SEC\)/);
    expect(page).toContain("{NO_SOUND_TITLE}");
    expect(page.replace(/\s+/g, " ")).toContain(
      "The mic heard nothing in that take, so it was kept to play back but not logged.",
    );
  });

  it("names the R key only where there is a keyboard, and says tap where there is not", () => {
    const deck = page.replace(/\s+/g, " ");
    expect(deck).toMatch(/<span className="pointer-coarse:hidden"> Press REC or\{" "\} <kbd/);
    expect(deck).toContain('<span className="hidden pointer-coarse:inline">Tap REC to start.</span>');
    expect(page).not.toContain("(or R)");
  });

  it("plays the take back before it asks for a rating", () => {
    const order = ["{/* Record deck */}", "{/* Playback of selected take */}", "{/* Self-review prompt */}", "{/* A/B compare */}", "{/* Where a take goes next"];
    const at = order.map((marker) => page.indexOf(marker));
    expect(at.every((i) => i > -1)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });

  it("keeps Stop mic's place during a take, so REC does not move under the thumb", () => {
    expect(page).toContain('recPhase !== "idle" && "invisible"');
    expect(page).not.toMatch(/recPhase === "idle" && \(\s*<button/);
  });
});
