/**
 * Focused song-range journeys against a running local app:
 *   node e2e/song-first-practice.mjs http://localhost:3100 [--executable=path]
 * Seeds saved ranges; a fake microphone verifies handoffs, not singing accuracy.
 */
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

const argv = process.argv.slice(2);
const base = (argv.find((a) => !a.startsWith("--")) ?? "http://localhost:3100").replace(/\/$/, "");
/** A browser build Playwright did not install, e.g. `/opt/pw-browsers/chromium` in a cloud container. */
const executable = argv.find((a) => a.startsWith("--executable="))?.slice("--executable=".length);
const path = "/can-you-sing/espresso";
const progressKey = "suede-sing:progress:v1";
const proKey = "suede-sing:pro:v2";
const record = (range) => ({
  xp: 0, sessions: [], range, rangeHistory: [], achievements: [],
  streak: { current: 0, best: 0, lastDay: null },
});
const cases = [
  { name: "fits", range: { lowMidi: 52, highMidi: 72 }, href: "/songs?song=silent-night", title: "Silent Night" },
  { name: "high", range: { lowMidi: 48, highMidi: 64 }, href: "/warmups?exercise=ng-siren-fifth", title: "Ng siren to the fifth" },
  { name: "low", range: { lowMidi: 58, highMidi: 76 }, href: "/warmups?exercise=descending-five", title: "Descending five" },
  { name: "wide", range: { lowMidi: 60, highMidi: 73 }, href: "/warmups?exercise=humming-thirds", title: "Humming thirds" },
  { name: "narrow", range: { lowMidi: 60, highMidi: 64 }, href: "/studio", title: "Pitch training studio" },
];
const browser = await chromium.launch({
  ...(executable ? { executablePath: executable } : { channel: "chrome" }), headless: true,
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});

async function session(viewport, range = {}, pro = false) {
  const context = await browser.newContext({ viewport, permissions: ["microphone"] });
  await context.addInitScript(({ progressKey, proKey, initial, pro }) => {
    if (!localStorage.getItem(progressKey)) localStorage.setItem(progressKey, JSON.stringify(initial));
    if (pro) localStorage.setItem(proKey, JSON.stringify({ active: true }));
  }, { progressKey, proKey, initial: record(range), pro });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}${path}`);
  // The H1 asks the question (pinned by lib/on-page-headings.test.tsx).
  await page.getByRole("heading", { level: 1, name: "Can you sing “Espresso”?" }).waitFor();
  return { context, page, errors };
}

try {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 812 }]) {
    for (const test of cases) {
      const { context, page, errors } = await session(viewport, test.range);
      try {
        const practice = page.getByRole("region", { name: "Your first practice" });
        await practice.waitFor();
        const first = practice.getByRole("link").first();
        assert.equal(await first.getAttribute("href"), test.href);
        await practice.getByRole("link", { name: /^Unlock with Pro(: \$[\d.]+ once|, from \$[\d.]+\/month)$/ }).waitFor();
        assert.equal(await page.getByRole("dialog", { name: "Go Pro", exact: true }).count(), 0);
        assert.equal(await page.evaluate(() => localStorage.getItem("suede-sing:coach-intro:v1")), null);
        assert.match(await practice.innerText(), /not this popular song’s audio or melody/);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
        if (viewport.width === 375 && test.name === "high") {
          await practice.scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(tmpdir(), "sing-song-funnel-mobile.png"), fullPage: true });
        }

        await first.click();
        await page.waitForURL(`${base}${test.href}`);
        if (test.href.startsWith("/warmups")) {
          await page.getByRole("heading", { name: `Turn on your mic to start “${test.title}”`, exact: true }).waitFor();
          // Scoped to the gate: the Continue card's own "Enable mic and start"
          // comes first in the DOM and would start its pick, not the link's.
          await page.locator("#warmup-gate").getByRole("button", { name: "Enable mic and start", exact: true }).click();
          await page.getByRole("dialog", { name: test.title, exact: true }).waitFor();
        } else if (test.href.startsWith("/songs")) {
          await page.getByRole("heading", { name: `Enable your microphone to sing “${test.title}”`, exact: true }).waitFor();
          await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
          await page.getByRole("heading", { level: 1, name: test.title, exact: true }).waitFor();
          // With a saved range the song opens fitted; no button press needed.
          await page.getByText("Fitted to your saved range", { exact: true }).waitFor();
          await page.getByRole("button", { name: "Play", exact: true }).first().click();
          await page.getByRole("button", { name: "Pause", exact: true }).first().waitFor();
        } else {
          await page.getByRole("heading", { level: 1, name: test.title, exact: true }).waitFor();
        }
        assert.deepEqual(errors, []);
        console.log(`PASS ${viewport.width}px ${test.name}: ${test.href}`);
      } finally { await context.close(); }
    }
  }

  const { context, page, errors } = await session({ width: 375, height: 812 });
  try {
    assert.equal(await page.getByRole("region", { name: "Your first practice" }).count(), 0);
    // The page's action sits in the header, on the first screen above the
    // fixed tab bar, and lands the range test on its start button.
    const headerAction = page.getByRole("link", { name: "Test my range for this song", exact: true });
    assert.equal(await headerAction.getAttribute("href"), "/range?mode=range&check=espresso#start");
    const box = await headerAction.boundingBox();
    assert.ok(box && box.y + box.height <= 812 - 80, `header action at ${JSON.stringify(box)}`);
    await page.getByRole("link", { name: "See if “Espresso” fits my voice", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Vocal range test & pitch meter" }).waitFor();
    // Another tab saving a range must update the comparison on return.
    const other = await context.newPage();
    await other.goto(`${base}/range`);
    await other.evaluate(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)),
      { key: progressKey, value: record(cases[0].range) });
    await other.close();
    // A cold load of /range opens no result dialog: no test has finished
    // there yet (components/pro/moments.tsx mounts its gate on /progress only).
    await page.reload();
    await page.getByRole("heading", { level: 1, name: "Vocal range test & pitch meter" }).waitFor();
    await page.waitForLoadState("networkidle");
    assert.equal(await page.getByRole("dialog", { name: "Go Pro", exact: true }).count(), 0);
    await page.goBack();
    const practice = page.getByRole("region", { name: "Your first practice" });
    await practice.waitFor();
    assert.equal(await page.getByRole("dialog", { name: "Go Pro", exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => document.body.style.overflow === "hidden"), false);
    assert.equal(await page.evaluate(() => localStorage.getItem("suede-sing:coach-intro:v1")), null);
    assert.equal(await practice.getByRole("link").first().getAttribute("href"), cases[0].href);
    await practice.getByRole("link", { name: /^Unlock with Pro(: \$[\d.]+ once|, from \$[\d.]+\/month)$/ }).click();
    // The gate's ask lands on the buy card (was #plans).
    await page.waitForURL(`${base}/pro#buy`);
    await page.locator("#buy").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS no range → range test → saved range → recommendation → Pro plans");
  } finally { await context.close(); }

  const member = await session({ width: 1280, height: 900 }, cases[0].range, true);
  try {
    const practice = member.page.getByRole("region", { name: "Your first practice" });
    await practice.waitFor();
    assert.equal(await practice.getByRole("link").first().getAttribute("href"), cases[0].href);
    assert.equal(await practice.getByRole("link", { name: /^Unlock with Pro(: \$[\d.]+ once|, from \$[\d.]+\/month)$/ }).count(), 0);
    assert.deepEqual(member.errors, []);
    console.log("PASS existing Pro member retains free recommendation without upsell");
  } finally { await member.context.close(); }
} finally { await browser.close(); }
