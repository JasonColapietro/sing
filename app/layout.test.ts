/**
 * The email card (public/email-signup.js) opens 20 seconds after any control
 * is pressed, so it covered a third of a phone in the middle of a warmup. The
 * layout keeps it out of the practice rooms through the script's data-skip,
 * which replaces the script's own list rather than adding to it.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layout = readFileSync(new URL("./layout.tsx", import.meta.url), "utf8");
const script = readFileSync(new URL("../public/email-signup.js", import.meta.url), "utf8");

const skip = [.../const EMAIL_CARD_SKIP =([\s\S]*?);/.exec(layout)![1].matchAll(/"([^"]*)"/g)]
  .map((m) => m[1])
  .join("");
/** The script's own matching (globs in email-signup.js). */
const patterns = skip
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean)
  .map((item) => new RegExp("^" + item.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$", "i"));
const skipped = (path: string) => patterns.some((p) => p.test(path));

describe("an email card that was already open", () => {
  it("waits while a session, a dialog or a live room is on screen", () => {
    const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
    const rule = /((?:body:has\([^\n]*\) > \[data-email-signup\],?\s*)+)\{\s*display: none !important;/.exec(css)![1];
    for (const open of ["[data-session-shell]", '[role="dialog"][aria-modal="true"]', "[data-live-room]"]) {
      expect(rule).toContain(`body:has(${open}) > [data-email-signup]`);
    }
    // The other half: the script still marks its host this way, on <body>.
    expect(script).toContain('"data-email-signup": ""');
    expect(script).toContain("document.body.appendChild(ui.host)");
  });
});

describe("where the email card stays away", () => {
  it("is what the script tag passes", () => {
    expect(layout).toContain("data-skip={EMAIL_CARD_SKIP}");
  });

  it("keeps every page the script skips by itself", () => {
    const own = /cfg\.skip != null \? cfg\.skip :\s*"([^"]+)"/.exec(script)![1];
    for (const item of own.split(",").map((s) => s.trim())) {
      expect(skip.split(",").map((s) => s.trim())).toContain(item);
    }
  });

  it.each(["/range", "/studio", "/warmups", "/songs", "/ear-training", "/breath", "/recorder", "/analyze", "/tools"])(
    "covers the practice room %s",
    (path) => expect(skipped(path)).toBe(true),
  );

  it.each(["/", "/guides", "/learn", "/singers/freddie-mercury", "/songs/amazing-grace", "/pro"])(
    "leaves the card on %s",
    (path) => expect(skipped(path)).toBe(false),
  );
});
