/**
 * Checkout recovery against a local production build with synthetic payments.
 * node e2e/checkout-recovery.mjs [http://127.0.0.1:3100] [--executable=/path/to/chromium]
 * Every API and external request is intercepted; no Stripe charge is made.
 */
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { browserTarget, cliArgs } from "./lib/args.mjs";

const cli = cliArgs("http://127.0.0.1:3100");
const base = new URL(cli.base);
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "Use a local test server");
const keys = {
  started: "suede-sing:pro:started-checkout",
  pending: "suede-sing:pro:pending-checkout",
  pro: "suede-sing:pro:v2",
};
const receipt = "https://checkout.stripe.com/c/pay/cs_test_browser_recovery";
const sessionId = "cs_test_browser_recovery";
const inactive = {
  active: false, plan: null, status: null, subscriptionId: null,
  paymentIntentId: null, customerId: null, email: null,
  currentPeriodEnd: null, cancelAtPeriodEnd: false, proKey: null,
};
const paid = {
  ...inactive, active: true, plan: "lifetime", status: "succeeded",
  paymentIntentId: "pi_browser_recovery", customerId: "cus_browser_recovery",
  proKey: "suede-pro_browser_recovery_fixture", email: "fixture@example.com",
};
const monthlySubscription = {
  ...inactive, active: true, plan: "monthly", status: "active",
  subscriptionId: "sub_browser_monthly", customerId: "cus_browser_monthly",
  currentPeriodEnd: "2027-01-25T17:00:00.000Z",
  proKey: "suede-pro_browser_monthly_fixture", email: "fixture@example.com",
};

async function stored(page) {
  return page.evaluate((keys) => ({
    started: localStorage.getItem(keys.started),
    pending: localStorage.getItem(keys.pending),
    pro: JSON.parse(localStorage.getItem(keys.pro)),
  }), keys);
}

async function fixture(browser, expectedPlan = "lifetime") {
  const entitlement = expectedPlan === "monthly" ? monthlySubscription : paid;
  const context = await browser.newContext({ serviceWorkers: "block" });
  const wire = { status: "processing", httpStatus: 200, confirmations: [], purchases: 0, errors: [] };
  await context.addInitScript((origin) => {
    // A new page starts at about:blank, where storage is unavailable.
    if (location.origin !== origin) return;
    localStorage.setItem("suede-sing:progress-cloud:v1", JSON.stringify({ paused: true, generation: "checkout-test" }));
    localStorage.setItem("suede-sing:coach-intro:v1", new Date().toISOString());
  }, base.origin);
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.href === receipt) {
      return route.fulfill({ contentType: "text/html", body: "<p>Synthetic checkout receipt</p>" });
    }
    if (url.origin !== base.origin) return route.abort("blockedbyclient");
    if (url.pathname === "/fixture-checkout") {
      return route.fulfill({ contentType: "text/html", body: "<p>Local storage setup</p>" });
    }
    if (!url.pathname.startsWith("/api/")) return route.continue();
    try {
      assert.equal(request.method(), "POST");
      if (url.pathname === "/api/checkout") {
        assert.deepEqual(request.postDataJSON(), { plan: expectedPlan });
        wire.purchases++;
        return await route.fulfill({ json: { id: sessionId, url: receipt } });
      }
      assert.equal(url.pathname, "/api/entitlement", "unexpected API request");
      assert.deepEqual(request.postDataJSON(), { sessionId });
      wire.confirmations.push(sessionId);
      if (wire.holdConfirmation) await wire.holdConfirmation;
      return await route.fulfill({
        status: wire.httpStatus,
        json: wire.httpStatus === 400 ? { error: "Invalid checkout reference" }
          : wire.status === entitlement.status ? entitlement : { ...inactive, status: wire.status },
      });
    } catch (error) {
      wire.errors.push(error.message);
      return route.fulfill({ status: 500, json: { error: "Unexpected fixture request" } });
    }
  });
  context.on("page", (page) => page.on("pageerror", (error) => wire.errors.push(error.message)));
  return { context, wire, page: await context.newPage() };
}

async function unlocked(page, entitlement = paid) {
  await page.getByRole("link", { name: "Sing your first pro warmup", exact: true }).waitFor();
  const state = await stored(page);
  assert.partialDeepStrictEqual(state.pro, entitlement);
  assert.equal(state.pending, null);
  assert.equal(state.started, null);
}

const browser = await chromium.launch(browserTarget(cli.executable, {}));
try {
  {
    const { context, page, wire } = await fixture(browser, "monthly");
    try {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.clock.setFixedTime(new Date("2026-12-25T17:00:00Z"));
      await page.goto(new URL("/pro?checkout=cancelled", base).href, { waitUntil: "networkidle" });
      const note = await page.getByText(/Checkout cancelled. Nothing was charged/).boundingBox();
      assert.ok(note && note.y >= 56 && note.y + note.height <= 667);
      const subscribe = page.locator("#buy").getByRole("button", { name: "Subscribe for $4.99/month" });
      await page.route("**/api/checkout", route => route.fulfill({ json: { id: sessionId } }), { times: 1 });
      await subscribe.click();
      const alert = page.locator("#buy").getByRole("alert");
      await alert.waitFor();
      assert.match(await alert.innerText(), /Could not open Stripe Checkout/);
      const box = await alert.boundingBox();
      assert.ok(box && box.y >= 56 && box.y + box.height <= 667, "monthly error visible on phone");
      assert.equal((await stored(page)).started, null);
      assert.equal(await subscribe.evaluate(el => el === document.activeElement), true);
      await page.keyboard.press("Enter");
      await page.waitForURL(receipt);
      assert.equal(wire.purchases, 1);
      assert.deepEqual(wire.errors, []);
      console.log("ok   a cancelled checkout and a failed start keep the chosen plan available for retry");
    } finally { await context.close(); }
  }

  {
    const { context, page, wire } = await fixture(browser);
    let release;
    wire.holdConfirmation = new Promise((resolve) => { release = resolve; });
    try {
      wire.status = "succeeded";
      await page.clock.setFixedTime(new Date("2026-12-25T17:00:00Z"));
      await page.goto(new URL("/fixture-checkout", base).href);
      await page.evaluate(([key, id]) => localStorage.setItem(key, id), [keys.started, sessionId]);
      await page.goto(new URL("/pro#buy", base).href);
      await page.getByText("Checking your earlier checkout…").waitFor();
      for (const name of ["Subscribe for $4.99/month", "Get lifetime Pro: $79 once"]) {
        const button = page.locator("#buy").getByRole("button", { name, exact: true });
        assert.equal(await button.isDisabled(), true);
        await button.evaluate((node) => node.click());
      }
      assert.equal(wire.purchases, 0);
      release();
      await unlocked(page);
      assert.equal(wire.purchases, 0, "a delayed paid response never creates a second checkout");
      assert.deepEqual(wire.errors, []);
      console.log("ok   both purchase buttons wait for an earlier payment to resolve");
    } finally { release(); await context.close(); }
  }

  {
    const { context, page, wire } = await fixture(browser, "monthly");
    try {
      await page.clock.setFixedTime(new Date("2026-12-25T17:00:00Z"));
      await page.goto(new URL("/fixture-checkout", base).href);
      await page.evaluate(([key, id]) => localStorage.setItem(key, id), [keys.started, sessionId]);
      wire.httpStatus = 503;
      await page.goto(new URL("/pro#buy", base).href);
      await page.getByText("We couldn't check your earlier payment.", { exact: false }).waitFor();
      assert.equal((await stored(page)).started, sessionId);
      assert.equal(await page.getByRole("button", { name: "Subscribe for $4.99/month" }).count(), 0);
      wire.httpStatus = 200;
      wire.status = "open";
      await page.reload({ waitUntil: "networkidle" });
      await page.locator("#buy").getByRole("button", { name: "Subscribe for $4.99/month" }).click();
      await page.waitForURL(receipt);
      assert.equal(wire.purchases, 1, "an earlier unpaid checkout allows an explicit retry");
      assert.deepEqual(wire.errors, []);
      console.log("ok   a failed check recovers on reload and an unpaid checkout can be retried");
    } finally { await context.close(); }
  }

  {
    const { context, page, wire } = await fixture(browser, "monthly");
    try {
      await page.clock.setFixedTime(new Date("2026-12-25T17:00:00Z"));
      await page.goto(new URL("/pro#showcase", base).href, { waitUntil: "networkidle" });
      await page.locator("#showcase").scrollIntoViewIfNeeded();
      await page.getByRole("button", { name: "See monthly and lifetime plans" }).click();
      assert.equal(await page.locator("#buy").evaluate((el) => document.activeElement === el), true);
      assert.equal(wire.purchases, 0, "choosing to see plans never starts a payment");
      await page.locator("#buy").getByRole("button", { name: "Subscribe for $4.99/month" }).click();
      await page.waitForURL(receipt);
      assert.equal(wire.purchases, 1, "monthly button starts only its subscription checkout");
      assert.deepEqual(wire.errors, []);
      console.log("ok   holiday pricing links to both options and sends the selected monthly plan");
    } finally { await context.close(); }
  }

  {
    const { context, page, wire } = await fixture(browser);
    try {
      await page.clock.install({ time: new Date("2027-01-01T04:55:00Z") });
      await page.goto(new URL("/pro#buy", base).href, { waitUntil: "networkidle" });
      const card = page.locator("#buy");
      const monthly = card.getByRole("button", { name: "Subscribe for $4.99/month" });
      await monthly.waitFor();
      await page.clock.fastForward(6 * 60 * 1000);
      await monthly.waitFor({ state: "detached" });
      assert.equal(wire.purchases, 0, "closing an offer never switches a buyer into another checkout");
      await card.getByRole("button", { name: "Get lifetime Pro: $79 once" }).click();
      await page.waitForURL(receipt);
      assert.equal(wire.purchases, 1, "lifetime checkout stays available after midnight Eastern");
      assert.deepEqual(wire.errors, []);
      console.log("ok   an open tab closes monthly signup at the deadline and keeps lifetime checkout");
    } finally { await context.close(); }
  }

  for (const status of ["processing", "incomplete"]) {
    const entitlement = status === "incomplete" ? monthlySubscription : paid;
    const { context, page, wire } = await fixture(browser, entitlement.plan);
    try {
      wire.status = status;
      await page.goto(new URL(`/pro?checkout=success&session_id=${sessionId}`, base).href);
      await page.getByText(/Reload this page and we'll try again/).waitFor();
      assert.equal(new URL(page.url()).search, "", "the success URL is stripped");
      assert.equal((await stored(page)).pending, sessionId);
      await page.reload();
      await page.getByText(/Reload this page and we'll try again/).waitFor();
      assert.equal((await stored(page)).pending, sessionId);
      assert.equal((await stored(page)).pro.active, false, "processing alone does not grant Pro");
      wire.status = entitlement.status;
      await page.close();
      const later = await context.newPage();
      await later.goto(new URL("/pro", base).href);
      await unlocked(later, entitlement);
      await later.reload({ waitUntil: "networkidle" });
      assert.partialDeepStrictEqual((await stored(later)).pro, entitlement);
      assert.equal(wire.confirmations.length, 3);
      assert.equal(wire.purchases, 0, "recovery never starts a second purchase");
      assert.deepEqual(wire.errors, []);
      console.log(`ok   ${status} return survives refresh and later visit, then paid Pro persists`);
    } finally { await context.close(); }
  }

  {
    const { context, page, wire } = await fixture(browser, "monthly");
    try {
      await context.clock.setFixedTime(new Date("2026-12-25T17:00:00Z"));
      await page.goto(new URL("/pro", base).href, { waitUntil: "networkidle" });
      await page.locator("#buy").getByRole("button", { name: "Subscribe for $4.99/month" }).click();
      await page.waitForURL(receipt);
      // The receipt is cross-origin. The session belongs to the app's storage.
      const { origins } = await context.storageState();
      const app = origins.find(entry => entry.origin === base.origin);
      assert.equal(app?.localStorage.find(item => item.name === keys.started)?.value, sessionId,
        "checkout id saved before leaving");
      await page.close(); // The successful Stripe redirect never arrives.
      wire.status = "incomplete";
      const later = await context.newPage();
      await later.goto(new URL("/pro", base).href, { waitUntil: "networkidle" });
      await later.getByText("Your earlier payment is still pending.", { exact: false }).waitFor();
      assert.equal((await stored(later)).started, sessionId, "incomplete subscription remains recoverable");
      assert.equal(wire.confirmations.length, 1);
      wire.status = monthlySubscription.status;
      await later.reload();
      await unlocked(later, monthlySubscription);
      await later.reload({ waitUntil: "networkidle" });
      await later.getByRole("button", { name: "Manage or cancel", exact: true }).waitFor();
      assert.partialDeepStrictEqual((await stored(later)).pro, monthlySubscription);
      assert.equal(wire.confirmations.length, 2);
      assert.equal(wire.purchases, 1, "only the original purchase was started");
      assert.deepEqual(wire.errors, []);
      console.log("ok   an interrupted subscription checkout recovers without a second purchase");
    } finally { await context.close(); }
  }

  for (const status of ["expired", "incomplete_expired", "canceled", "requires_payment_method", "invalid-reference"]) {
    const { context, page, wire } = await fixture(browser);
    try {
      wire.status = status;
      if (status === "invalid-reference") wire.httpStatus = 400;
      await page.goto(new URL(`/pro?checkout=success&session_id=${sessionId}`, base).href);
      await page.getByText(/reloading won't change it/).waitFor();
      assert.equal((await stored(page)).pending, null);
      assert.notEqual((await stored(page)).pro?.active, true);
      await page.reload({ waitUntil: "networkidle" });
      assert.equal(wire.confirmations.length, 1, "definitive failures are not retried on refresh");
      assert.equal(wire.purchases, 0);
      assert.deepEqual(wire.errors, []);
      console.log(`ok   ${status} clears recovery without granting Pro or retrying on refresh`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); }
