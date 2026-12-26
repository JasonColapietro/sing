/**
 * Songs room: rehearsal and performance modes, against a running local app:
 *   node e2e/songs-modes.mjs http://localhost:3011 [--executable=path]
 * The fake microphone plays a sung A3 in short bursts, a quarter of a second
 * out of every 1.25 s, so the mic hears a voice on the song's notes (a run the
 * mic hears nothing of is neither graded nor logged: runHearing in
 * components/songs/lib.ts) while every loop still scores far under Auto
 * tempo's step-down line and the mastery bar. That is what makes Auto tempo's
 * downward step, the rehearsal wrap, and the performance readout deterministic
 * to assert.
 */
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright";
import { encodeWav, midiToHz, synthVoice } from "../lib/audio/voice-fixture.ts";

const argv = process.argv.slice(2);
const base = (argv.find((a) => !a.startsWith("--")) ?? "http://localhost:3011").replace(/\/$/, "");
/** A browser build Playwright did not install, e.g. `/opt/pw-browsers/chromium` in a cloud container. */
const executable = argv.find((a) => a.startsWith("--executable="))?.slice("--executable=".length);
const progressKey = "suede-sing:progress:v1";
/** The one-time Pro moment opens over the first result it sees; mark it seen so it stays out of the way. */
const coachIntroKey = "suede-sing:coach-intro:v1";
const record = { xp: 0, sessions: [], range: { lowMidi: 52, highMidi: 72 }, rangeHistory: [], achievements: [],
  streak: { current: 0, best: 0, lastDay: null } };
/**
 * The fake microphone's input: a sung A3 (synthVoice, the pitch suites' voice)
 * on for BURST_MS out of every PERIOD_MS, with 5 ms fades so the gate adds no
 * click. Each burst outlasts the pitch analyser's 85 ms window, so the mic
 * reports a voiced pitch on whatever note it lands on; with the window's
 * overhang the detector reads a pitch about a quarter of the time (24% of
 * 60 fps frames, run through lib/audio/pitch.ts detectPitch), so no loop can
 * score near AUTO_TEMPO_DOWN_SCORE (60) or MASTERY_SCORE (80) whatever key the
 * song is fitted to. Chrome loops the file.
 */
const SAMPLE_RATE = 48000;
const BURST_MS = 250;
const PERIOD_MS = 1250;
function burstVoice(seconds = 20) {
  const length = SAMPLE_RATE * seconds;
  const voice = synthVoice({ freq: midiToHz(57), sampleRate: SAMPLE_RATE, length, level: 0.3 });
  const period = (SAMPLE_RATE * PERIOD_MS) / 1000;
  const burst = (SAMPLE_RATE * BURST_MS) / 1000;
  const fade = SAMPLE_RATE * 0.005;
  for (let i = 0; i < length; i++) {
    const t = i % period;
    voice[i] *= t >= burst ? 0 : Math.min(1, t / fade, (burst - t) / fade);
  }
  return voice;
}
const dir = await mkdtemp(path.join(os.tmpdir(), "sing-songs-modes-"));
const wav = path.join(dir, "a3-bursts.wav");
await writeFile(wav, encodeWav(burstVoice(), SAMPLE_RATE));
const browser = await chromium.launch({
  ...(executable ? { executablePath: executable } : { channel: "chrome" }), headless: true,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    `--use-file-for-fake-audio-capture=${wav}`,
    "--autoplay-policy=no-user-gesture-required",
  ],
});

async function open(song = "silent-night") {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["microphone"] });
  await context.addInitScript(({ progressKey, record, coachIntroKey }) => {
    if (!localStorage.getItem(progressKey)) localStorage.setItem(progressKey, JSON.stringify(record));
    if (!localStorage.getItem(coachIntroKey)) localStorage.setItem(coachIntroKey, new Date().toISOString());
  }, { progressKey, record, coachIntroKey });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/songs?song=${song}`);
  await page.getByRole("heading", { name: /Enable your microphone to sing/ }).waitFor();
  // The gate is also the route's Suspense fallback, prerendered without handlers; wait for
  // the client tree before clicking anything on it.
  await page.waitForLoadState("networkidle");
  await dismissOverlays(page);
  return { context, page, errors };
}

/**
 * The Pro upsell opens over the page with a full-screen Dismiss backdrop that eats clicks.
 * (The release banner renders only on the homepage, never on /songs.)
 */
async function dismissOverlays(page) {
  for (let i = 0; i < 3; i++) {
    const notNow = page.getByRole("button", { name: /^Not now$/ });
    const dismiss = page.getByRole("button", { name: "Dismiss", exact: true });
    if ((await notNow.count()) === 0 && (await dismiss.count()) === 0) return;
    const dialog = page.getByRole("dialog").first();
    if (await dialog.count()) console.log("  dismissing:", (await dialog.innerText()).split("\n")[0].slice(0, 80));
    if (await notNow.count()) await notNow.first().click().catch(() => {});
    else await dismiss.first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(200);
  }
}

/** Click a mode chip until React reports it pressed — a click that lands before hydration is a no-op. */
async function chooseMode(page, name) {
  const chip = page.getByRole("button", { name, exact: true }).first();
  for (let i = 0; i < 20; i++) {
    await dismissOverlays(page);
    await chip.click();
    if ((await chip.getAttribute("aria-pressed")) === "true") return;
    await page.waitForTimeout(250);
  }
  throw new Error(`${name} chip never reported aria-pressed=true`);
}

/** The tempo slider carries the live rate as its aria-valuetext ("125%"), even while Auto drives it. */
const tempoSlider = (page) => page.getByLabel("Tempo", { exact: true });
const tempoText = async (page) => (await tempoSlider(page).getAttribute("aria-valuetext")) ?? "";

try {
  // 0. The free minutes on a phone. Opening a song brings its transport into view, which on a 375×667 screen
  //    puts the top of the page above the screen, so the "Free guided practice today" readout sits in the
  //    player, right above the transport: on screen below the sticky header, before any run starts.
  {
    const context = await browser.newContext({ viewport: { width: 375, height: 667 }, permissions: ["microphone"] });
    await context.addInitScript(({ progressKey, record, coachIntroKey }) => {
      if (!localStorage.getItem(progressKey)) localStorage.setItem(progressKey, JSON.stringify(record));
      if (!localStorage.getItem(coachIntroKey)) localStorage.setItem(coachIntroKey, new Date().toISOString());
    }, { progressKey, record, coachIntroKey });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${base}/songs?song=silent-night`);
    await page.getByRole("heading", { name: /Enable your microphone to sing/ }).waitFor();
    await page.waitForLoadState("networkidle");
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Continue without a mic", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    const allowance = page.locator("main p").filter({ hasText: /^Free guided practice today:/ });
    await allowance.first().waitFor();
    assert.equal(await allowance.count(), 1, "one allowance readout in the player");
    // Let the scroll that brings the transport into view settle.
    await page.waitForTimeout(800);
    const box = await allowance.boundingBox();
    const header = await page.locator("header").first().boundingBox();
    assert.ok(box && header, `readout ${JSON.stringify(box)}, header ${JSON.stringify(header)}`);
    assert.ok(box.y >= header.y + header.height, `readout starts under the header: ${JSON.stringify(box)}`);
    assert.ok(box.y + box.height <= 667, `readout runs below the screen: ${JSON.stringify(box)}`);
    // The player says the mic is off and carries the control that turns it on (micOffPrompt in
    // components/songs/song-player.tsx), so a singer who continued without one is not sent looking.
    await page.getByText("Practicing without a mic. Turn it on to see your live score.", { exact: true }).waitFor();
    const enableInPlayer = page.getByRole("button", { name: "Enable microphone", exact: true });
    assert.equal(await enableInPlayer.count(), 1, "the player offers one Enable microphone");
    await enableInPlayer.click();
    await page.getByText(/^running score$/i).waitFor();
    assert.equal(await enableInPlayer.count(), 0, "the control leaves once the mic is on");
    assert.equal(await page.getByRole("button", { name: "Sing along", exact: true }).getAttribute("aria-pressed"), "true",
      "the listen pass moves to Sing along, which is scored");
    assert.deepEqual(errors, []);
    console.log(`PASS phone: free minutes on screen below the header (y ${Math.round(box.y)}–${Math.round(box.y + box.height)}); the player's Enable microphone scores the run`);
    await context.close();
  }

  // 1. Performance: chosen in the player before the first run, points + multiplier in stage mode, switch while paused, summary names the mode.
  {
    const { context, page, errors } = await open();
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await dismissOverlays(page);
    await chooseMode(page, "Performance");
    assert.equal(await page.getByRole("button", { name: "Rehearsal", exact: true }).getAttribute("aria-pressed"), "false");
    // Fastest rate before the run starts: the desk locks once the song is running.
    await tempoSlider(page).fill("1.25");
    assert.equal(await tempoText(page), "125%");
    await page.getByRole("button", { name: /Stage mode/ }).click();
    const stage = page.locator("[aria-label$='stage mode']");
    await stage.first().waitFor();
    assert.match(await stage.first().innerText(), /\b0\b[\s\S]*3×/, "stage header shows 0 points at 3×");
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    await page.getByRole("button", { name: "Pause", exact: true }).first().waitFor();
    await page.getByRole("button", { name: "Pause", exact: true }).first().click();
    await page.getByRole("button", { name: "Rehearsal", exact: true }).waitFor(); // the switch, offered only while paused
    await page.getByRole("button", { name: "Performance", exact: true }).first().waitFor();
    await page.keyboard.press("Escape");
    // Resume in the page and let the planned loops run out: a performance ends on its own.
    await page.getByRole("button", { name: "Resume", exact: true }).first().click();
    const summary = page.locator("main");
    await summary.getByText("Performance complete").waitFor({ timeout: 240_000 });
    assert.match(await summary.innerText(), /points/i, "summary shows points for a performance");
    assert.match(await summary.innerText(), /top multiplier/i);
    assert.match(await summary.innerText(), /finished at 125% tempo/i);
    assert.deepEqual(errors, []);
    console.log("PASS performance: chooser, stage readout, paused switch, summary");
    await context.close();
  }

  // 2. Rehearsal (default): Auto tempo steps down after a poor loop; the song wraps past its planned loops instead of finishing.
  {
    const { context, page, errors } = await open();
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Rehearsal", exact: true }).getAttribute("aria-pressed"), "true");
    // Fastest rate so loops pass quickly; then hand the rate to Auto.
    await dismissOverlays(page);
    const slider = tempoSlider(page);
    await slider.fill("1.25");
    assert.equal(await tempoText(page), "125%");
    await page.getByRole("button", { name: "Auto", exact: true }).click();
    assert.equal(await slider.isDisabled(), true, "slider is disabled while Auto drives the rate");
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    await page.getByRole("button", { name: "Pause", exact: true }).first().waitFor();
    const loopPill = page.getByText(/^Loop \d+$/);
    await loopPill.waitFor();
    // Wait for the first loop line: Auto reads the barely sung loop as poor and steps down one notch.
    await page.waitForFunction(() => /^Loop [2-9]/.test([...document.querySelectorAll("span")].map((s) => s.textContent).find((t) => /^Loop \d+$/.test(t ?? "")) ?? ""), null, { timeout: 120_000 });
    // Auto steps when the *scored* position crosses the loop line, which trails
    // the on-screen loop number by the pitch-report lag (~0.1 s), so wait for it.
    await page.waitForFunction(
      () => document.querySelector('input[aria-valuetext$="%"][type="range"][disabled]')?.getAttribute("aria-valuetext") === "120%",
      null,
      { timeout: 5_000 },
    ).catch(() => {});
    assert.equal(await tempoText(page), "120%", "Auto stepped the rate down after a poor loop");
    // Planned loops for this song; a rehearsal must run past them.
    const planned = await page.evaluate(() => {
      const m = document.body.innerText.match(/Loops sung|Loop (\d+) of (\d+)/);
      return m ? Number(m[2]) : null;
    });
    await page.waitForFunction(() => {
      const t = [...document.querySelectorAll("span")].map((s) => s.textContent).find((x) => /^Loop \d+$/.test(x ?? "")) ?? "";
      return Number(t.replace("Loop ", "")) >= 3;
    }, null, { timeout: 150_000 });
    assert.equal(await page.getByRole("button", { name: "Pause", exact: true }).first().isVisible(), true, "still running past the planned loops");
    await dismissOverlays(page);
    await page.getByRole("button", { name: "End practice", exact: true }).click();
    // End lands wherever it lands: part-way through a loop that is kept, the
    // run "ended"; just past a loop line, only whole loops count and it is complete.
    await page.locator("main").getByText(/^(Practice ended|Rehearsal complete)$/).waitFor();
    // The fake mic's bursts land on the song's notes, so the run is heard, graded and logged.
    assert.match(await page.locator("main").innerText(), /loops sung/i);
    assert.doesNotMatch(await page.locator("main").innerText(), /No sound picked up/i, "the mic heard the bursts");
    assert.doesNotMatch(await page.locator("main").innerText(), /top multiplier/i, "rehearsal summary carries no points");
    assert.deepEqual(errors, []);
    console.log(`PASS rehearsal: auto tempo 125%→120%, wrapped past planned loops (${planned ?? "?"}), summary without points`);
    await context.close();
  }

  // 3. Passes and bands: the pass chips in the player before the first run, a solo pass in the player and on the
  //    summary, and the library's ladder — bands, a real lock, and the check mark a mastered song earns.
  {
    const { context, page, errors } = await open();
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await dismissOverlays(page);
    const solo = page.getByRole("button", { name: "On your own", exact: true });
    assert.equal(await page.getByRole("button", { name: "Sing along", exact: true }).getAttribute("aria-pressed"), "true", "guided is the default pass");
    for (let i = 0; i < 20 && (await solo.getAttribute("aria-pressed")) !== "true"; i++) { await dismissOverlays(page); await solo.click(); await page.waitForTimeout(250); }
    assert.equal(await solo.getAttribute("aria-pressed"), "true");
    await chooseMode(page, "Performance");
    await page.getByText("On your own", { exact: true }).first().waitFor(); // the pass pill
    assert.equal(await page.getByLabel(/Guide/).first().getAttribute("aria-valuetext"), "Off", "a solo pass silences the guide");
    await tempoSlider(page).fill("1.25");
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    await page.getByRole("button", { name: "Pause", exact: true }).first().click();
    await page.getByRole("button", { name: "Sing along", exact: true }).waitFor(); // the pass switch while paused
    await page.getByRole("button", { name: "Resume", exact: true }).first().click();
    const summary = page.locator("main");
    await summary.getByText("Performance complete").waitFor({ timeout: 240_000 });
    assert.match(await summary.innerText(), /on your own pass/i, "summary names the pass sung");
    assert.doesNotMatch(await summary.innerText(), /\bmastered\b/i, "a barely sung solo cannot master the song");
    assert.deepEqual(errors, []);
    console.log("PASS passes: chips, solo guide off, paused switch, summary names the pass");

    // The ladder. Read the first band's songs, master two of them by seeding the store, and the next band opens.
    await page.goto(`${base}/songs`);
    await page.waitForLoadState("networkidle");
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    const firstBand = page.getByRole("region", { name: "First songs band" });
    await firstBand.waitFor();
    assert.match(await page.getByRole("region", { name: "Easy going band" }).innerText(), /Locked/, "the second band starts locked");
    assert.equal(await page.getByRole("region", { name: "Easy going band" }).getByRole("button", { name: "Sing", exact: true }).count(), 0,
      "a locked song offers no start");
    const firstIds = await firstBand.locator('a[href^="/songs/"]').evaluateAll((links) =>
      links.map((a) => a.getAttribute("href").replace("/songs/", "")).slice(0, 2));
    assert.equal(firstIds.length, 2, `two first-band songs to master; got ${JSON.stringify(firstIds)}`);
    await page.evaluate((ids) => localStorage.setItem("suede-sing:mastered:v1", JSON.stringify(ids)), firstIds);
    await page.reload({ waitUntil: "networkidle" });
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("region", { name: "First songs band" }).waitFor();
    assert.equal(await page.getByRole("img", { name: "Mastered" }).count(), 2, "both mastered songs carry the check mark");

    assert.doesNotMatch(await page.getByRole("region", { name: "Easy going band" }).innerText(), /Locked/, "the second band opened once two first-band songs were mastered");
    assert.match(await page.getByRole("region", { name: "Steady band" }).innerText(), /Locked/, "the third band is still locked");
    assert.deepEqual(errors, []);
    console.log(`PASS bands: five-band ladder, real lock, mastering ${firstIds.join(" + ")} opened the next band`);
    await context.close();
  }

  // 4. Free loop: handles snap to notes, a partial loop is named and drilled, the handles lock while running,
  //    and pulling them back to the ends returns to the whole song.
  {
    const { context, page, errors } = await open();
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await dismissOverlays(page);
    await chooseMode(page, "Performance");
    const from = page.getByLabel("Loop from", { exact: true });
    const to = page.getByLabel("Loop to", { exact: true });
    assert.match(await from.getAttribute("aria-valuetext"), /^Bar 1, beat \d/, "start handle reads bar and beat");
    assert.equal(await to.getAttribute("aria-valuetext"), "End of song");
    const max = Number(await to.getAttribute("max"));
    await from.fill("2");
    await to.fill(String(Math.min(max, 8)));
    const helper = page.getByText(/^Looping .+ 4×: only those notes are played and scored\.$/);
    await helper.waitFor();
    assert.match(await helper.innerText(), /^Looping (Bars? \d+(–\d+)?|.+) 4×/);
    // Dragging the start past the end pushes the end along instead of inverting the loop.
    await from.fill(String(Math.min(max, 8)));
    assert.ok(Number(await to.inputValue()) > Number(await from.inputValue()), "loop stays at least one note long");
    // Back to both ends is the whole song again, not a "loop" of all of it.
    await from.fill("0");
    await to.fill(String(max));
    await page.getByText(/^Singing the whole song\./).waitFor();
    await from.fill("2");
    await to.fill(String(Math.min(max, 8)));
    await helper.waitFor();
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    await page.getByRole("button", { name: "Pause", exact: true }).first().waitFor();
    await page.getByText(/^Drilling /).first().waitFor();
    await page.getByText(/^Loop 1 of 4$/).first().waitFor();
    assert.equal(await from.isDisabled(), true, "handles lock while the score denominator is fixed");
    assert.equal(await to.isDisabled(), true);
    assert.deepEqual(errors, []);
    console.log("PASS loop: snapping handles, named drill, locked while running, back to whole song");
    await context.close();
  }

  // 5. Record and review: a recorded run hands its take to the summary, where it plays and saves to Recordings.
  {
    const { context, page, errors } = await open();
    await dismissOverlays(page);
    await page.getByRole("button", { name: "Enable microphone", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await dismissOverlays(page);
    await chooseMode(page, "Performance");
    // A one-note loop keeps the run short.
    await page.getByLabel("Loop to", { exact: true }).fill("2");
    await page.getByLabel("Loop from", { exact: true }).fill("1");
    const record = page.getByRole("button", { name: "Record my take", exact: true });
    await record.click();
    assert.equal(await record.getAttribute("aria-pressed"), "true");
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    assert.equal(await record.isDisabled(), true, "recording can't be toggled mid-run");
    const main = page.locator("main");
    await main.getByText("Performance complete").waitFor({ timeout: 60_000 });
    const audio = main.getByLabel("Your take of Silent Night");
    await audio.waitFor({ timeout: 10_000 });
    assert.match(await audio.getAttribute("src"), /^blob:/);
    await main.getByRole("button", { name: "Save to the recorder", exact: true }).click();
    await main.getByRole("button", { name: "Saved to the recorder", exact: true }).waitFor();
    await main.getByRole("link", { name: "Open the recorder", exact: true }).click();
    await page.getByText(/^Silent Night · /).first().waitFor({ timeout: 15_000 });
    assert.deepEqual(errors, []);
    console.log("PASS take: recorded run, playable take in the summary, saved to the recorder");
    await context.close();
  }

  // 6. No mic, then the mic, from the summary: a run sung after "Continue without a mic" ends on a summary that
  //    says why there is no score and offers to turn the mic on and sing again, and that run is scored.
  {
    const { context, page, errors } = await open();
    await page.getByRole("button", { name: "Continue without a mic", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await dismissOverlays(page);
    await chooseMode(page, "Performance");
    // A one-note loop keeps the run short.
    await page.getByLabel("Loop to", { exact: true }).fill("2");
    await page.getByLabel("Loop from", { exact: true }).fill("1");
    await page.getByRole("button", { name: "Play", exact: true }).first().click();
    const main = page.locator("main");
    await main.getByText("Performance complete").waitFor({ timeout: 60_000 });
    await main.getByText(/no pitch score this time/).waitFor();
    await dismissOverlays(page);
    await main.getByRole("button", { name: "Enable microphone and sing again", exact: true }).click();
    await page.getByRole("heading", { level: 1, name: "Silent Night", exact: true }).waitFor();
    await page.getByText(/^running score$/i).waitFor();
    assert.equal(await page.getByRole("button", { name: /^Enable microphone/ }).count(), 0, "no mic prompt once the mic is on");
    assert.deepEqual(errors, []);
    console.log("PASS no mic: the summary says why there is no score, and Enable microphone and sing again starts a scored run");
    await context.close();
  }
} finally {
  await browser.close();
  await rm(dir, { recursive: true, force: true });
}
