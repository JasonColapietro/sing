import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STATE_ROUTES, SUITES, annotationBody, commandArgv } from "./suite.mjs";

describe("the CI browser suites", () => {
  it("name only scripts that exist", () => {
    for (const [suite, commands] of Object.entries(SUITES)) {
      for (const command of commands) {
        expect(existsSync(command.script), `${suite}: ${command.script}`).toBe(true);
      }
    }
  });

  it("are exactly the matrix in .github/workflows/ci.yml", () => {
    const yml = readFileSync(".github/workflows/ci.yml", "utf8");
    const matrix = /suite:\s*\[([^\]]+)\]/.exec(yml);
    expect(matrix).toBeTruthy();
    expect(matrix[1].split(",").map((s) => s.trim()).sort()).toEqual(Object.keys(SUITES).sort());
  });

  // Each full-route phone pass takes about 240 s and every other run under
  // 40 s (CI run 40798206122), so two in one shard would set the PR's wall.
  it("put the two full-route layout-shift passes in different shards", () => {
    const full = (c) => c.script === "e2e/cls.mjs" && !c.args.some((a) => a.startsWith("--route="));
    const shards = Object.entries(SUITES).filter(([, commands]) => commands.some(full));
    expect(shards.map(([name, commands]) => [name, commands.filter(full).length])).toEqual([
      ["layout-shift", 1],
      ["layout-shift-returning", 1],
    ]);
  });

  // Median command seconds from eight complete PR matrices, Dec 19–26
  // 2026 (through run 51894473178). State times are per viewport. Charge
  // unknown commands 30 s until they have a measurement.
  const MEASURED_SEC = {
    "checkout-recovery": 21, "share-cards": 1, navigation: 44, "navigation-inputs": 35,
    "progress-reset": 13, "recorder-recovery": 5, "voice-tabs": 2, "mic-refusal": 70,
    programs: 19, "song-first-practice": 11, "songs-modes": 76, "song-visit-unlock": 8,
    "layout-shift": 238, "layout-shift-returning": 239, "layout-shift-singers-tall": 6,
    "layout-shift-deeplinks-desktop-1280": 27, "layout-shift-deeplinks-returning-desktop-1280": 27,
    capped: 37, program: 32, "program-capped": 32, "program-capped-open": 21, "program-capped-open-book": 22,
    "saved-range": 16, "rest-day": 21, finished: 21, "finished-*": 11,
    "mic-preferences": 5, "mic-startup": 14, "ear-mic-interruption": 35, "ear-keyboard": 16, "mic-release": 213,
    "pitch-precision": 69, "breath-gate": 93, "vibrato-drill": 27, "song-loop-scoring": 7, "warmup-timing": 50,
    "mobile-audit": 117, "desktop-audit": 130,
  };
  const seconds = (command) => {
    const state = command.args.find((a) => a.startsWith("--state="))?.slice("--state=".length);
    if (state) return MEASURED_SEC[state] ?? (state.startsWith("finished-") ? MEASURED_SEC["finished-*"] : 30);
    return MEASURED_SEC[command.label] ?? 30;
  };
  const suiteSec = (name) => SUITES[name].reduce((sum, c) => sum + seconds(c), 0);

  it("keep every shard under 380 s and the layout-shift shards level", () => {
    for (const name of Object.keys(SUITES)) expect(suiteSec(name), name).toBeLessThan(380);
    const layout = Object.keys(SUITES).filter((n) => n.startsWith("layout-shift")).map(suiteSec);
    expect(layout).toHaveLength(3);
    expect(Math.max(...layout) / Math.min(...layout)).toBeLessThan(1.1);
  });

  it("keep one copy of each command across the whole matrix", () => {
    const labels = Object.values(SUITES).flat().map((c) => c.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).toEqual(expect.arrayContaining(["mic-release", "warmup-timing"]));
  });

  it("measure every stored state on both viewports over the same routes", () => {
    const commands = Object.values(SUITES).flat();
    for (const [state, routes] of Object.entries(STATE_ROUTES)) {
      const pair = commands.filter((c) => c.args.includes(`--state=${state}`));
      const views = pair.map((c) => c.args.find((a) => a.startsWith("--viewport=")));
      expect(views.sort(), state).toEqual(["--viewport=desktop-1280", "--viewport=mobile-375"]);
      for (const command of pair) expect(command.args).toContain(`--route=${routes}`);
    }
  });

  it("pass the base URL first and the browser build only to scripts that take it", () => {
    const options = { baseUrl: "http://127.0.0.1:3100", executablePath: "/opt/chromium" };
    const [withBrowser, without] = SUITES.journeys;
    expect(commandArgv(withBrowser, options)).toEqual([
      "e2e/checkout-recovery.mjs",
      "http://127.0.0.1:3100",
      "--executable=/opt/chromium",
    ]);
    expect(commandArgv(without, options)).toEqual(["scripts/audit-share-cards.mjs", "http://127.0.0.1:3100"]);
    expect(commandArgv(withBrowser, { ...options, executablePath: null })).toEqual([
      "e2e/checkout-recovery.mjs",
      "http://127.0.0.1:3100",
    ]);
  });

  it("annotates a failure with its FAIL lines first, then the tail", () => {
    const log = ["ok 1", "FAIL: the case", "  detail 100%", "ok 2", "the end\r"].join("\n") + "\n";
    const body = annotationBody(log);
    expect(body.startsWith("FAIL: the case%0A  detail 100%25%0A")).toBe(true);
    expect(body).toContain("...%0A");
    expect(body.endsWith("the end%0D%0A")).toBe(true);
    expect(body).not.toContain("\n");
  });
});
