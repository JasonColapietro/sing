import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUITES, annotationBody, commandArgv } from "./suite.mjs";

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

  // Seconds per command in CI run 48209911431 (a state run is per viewport;
  // warmup-timing ran in audio then). Unlisted commands count as 30 s, so a
  // new command still moves the balance. The suites that run in parallel
  // with the heavy ones must stay under about 500 s each, and the three
  // layout-shift shards within 10 % of each other.
  const MEASURED_SEC = {
    "layout-shift": 238, "layout-shift-returning": 240, "layout-shift-singers-tall": 6,
    "layout-shift-deeplinks-desktop-1280": 27, "layout-shift-deeplinks-returning-desktop-1280": 27,
    capped: 37, program: 32, "program-capped": 32, "program-capped-open": 22, "program-capped-open-book": 22,
    "saved-range": 16, "rest-day": 22, finished: 21, "finished-*": 11,
    "mic-preferences": 6, "mic-startup": 15, "ear-mic-interruption": 36, "ear-keyboard": 17, "mic-release": 210,
    "pitch-precision": 73, "breath-gate": 94, "vibrato-drill": 28, "song-loop-scoring": 7, "warmup-timing": 51,
    "mobile-audit": 120, "desktop-audit": 120,
  };
  const seconds = (command) => {
    const state = command.args.find((a) => a.startsWith("--state="))?.slice("--state=".length);
    if (state) return MEASURED_SEC[state] ?? (state.startsWith("finished-") ? MEASURED_SEC["finished-*"] : 30);
    return MEASURED_SEC[command.label] ?? 30;
  };
  const suiteSec = (name) => SUITES[name].reduce((sum, c) => sum + seconds(c), 0);

  it("keep every shard under about 500 s and the layout-shift shards level", () => {
    for (const name of Object.keys(SUITES)) expect(suiteSec(name), name).toBeLessThan(500);
    const layout = Object.keys(SUITES).filter((n) => n.startsWith("layout-shift")).map(suiteSec);
    expect(layout).toHaveLength(3);
    expect(Math.max(...layout) / Math.min(...layout)).toBeLessThan(1.1);
  });

  // Each command's log and JSON land under its label, so two with one label
  // would overwrite each other's evidence.
  it("give every command of a suite its own label", () => {
    for (const commands of Object.values(SUITES)) {
      const labels = commands.map((c) => c.label);
      expect(new Set(labels).size).toBe(labels.length);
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
