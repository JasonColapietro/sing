import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProState } from "@/lib/pro";

const proState = vi.hoisted(() => ({
  current: null as unknown as ProState,
}));

vi.mock("@/lib/pro", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/pro")>();
  return {
    ...actual,
    useProState: () => proState.current,
  };
});

import {
  checkEndingPlan,
  confirmFailureMessage,
  mailtoRecipient,
  PHONE_LEDE,
  offersLifetimeBeforeLapse,
  ProClient,
  readCheckoutLanding,
  WelcomePanel,
} from "./pro-client";
import { NETWORK_ERROR_MESSAGE, ProApiError } from "@/lib/pro";
import { getProFaq, PRO_FAQ } from "@/lib/pro-shared";
import { SUPPORT_EMAIL } from "@/lib/organization";
import { PRO_PACKS_HREF } from "@/lib/pro-inventory";
import { ROUTE_KEYWORDS } from "@/lib/keywords";

function state(overrides: Partial<ProState> = {}): ProState {
  return {
    active: false,
    plan: null,
    status: null,
    subscriptionId: null,
    paymentIntentId: null,
    customerId: null,
    email: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    proKey: null,
    since: null,
    lastVerified: null,
    ...overrides,
  };
}

describe("Pro purchase choices", () => {
  beforeEach(() => {
    proState.current = state();
  });

  it("sells lifetime and closes monthly signup outside the holiday offer", () => {
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen={false} />);
    expect(html).toContain("New monthly signups are closed.");
    expect(html).toContain("Get lifetime Pro: $79 once");
    expect(html).not.toContain("Subscribe for $4.99/month");
    expect(html).not.toMatch(/\b(?:annual|yearly)\b/i);
  });

  it("offers distinct subscription and lifetime buttons in the hero, card and final section", () => {
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />);
    expect(html.match(/<button[^>]*>Subscribe for \$4\.99\/month<\/button>/g)).toHaveLength(3);
    expect(html.match(/<button[^>]*>Get lifetime Pro: \$79 once<\/button>/g)).toHaveLength(3);
    expect(html).toContain("Holiday offer: monthly signups end December 31, 2026 (Eastern time). Renews monthly until you cancel.");
    expect(html).toContain("Monthly and lifetime Pro both include The Measured Voice and The Voice Atlas.");
    expect(html).toContain('id="monthly"');
    expect(html).not.toMatch(/sold out|signups are closed|annual plan/i);
  });

  it("says the holiday deadline in the hero and the buy card, and ends on the money-back policy", () => {
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />).replaceAll("&#x27;", "'");
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    // Was four times: hero, buy card, the price answer and the final band.
    expect(text.match(/monthly signups end December 31, 2026/g)).toHaveLength(2);
    expect(getProFaq(true).find((item) => item.id === "price")!.a).toContain("through December 31, 2026");
    const final = html.slice(html.lastIndexOf("The studio costs nothing."));
    expect(final).not.toContain("December");
    expect(final).toMatch(
      /Monthly renews until you cancel<span[^>]*>·<\/span><a href="https:\/\/suedeai\.ai\/terms#money-back-policy"[^>]*>90-day money-back policy<\/a><span[^>]*>·<\/span><a[^>]*href="\/studio"/,
    );
  });

  it("says what Pro is before the price on a phone", () => {
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />).replaceAll("&#x27;", "'");
    expect(PHONE_LEDE).toBe(
      "Pro shows your accuracy note by note and lays out the coach's full daily plan. It removes the 5-minute daily limit on guided practice and adds two books and three practice workbooks, five PDFs to keep.",
    );
    // Said once on a phone: the long paragraph that repeats it is sm-up only.
    expect(html).toMatch(/<p class="order-2 mt-5 hidden max-w-xl text-lg text-mut sm:order-1 sm:mt-4 sm:block">Pro shows your accuracy note by note/);
    const lede = html.indexOf(`<p class="mt-4 max-w-xl text-base text-mut sm:hidden">${PHONE_LEDE}</p>`);
    expect(lede).toBeGreaterThan(-1);
    // Ahead of the hero's first price button in the phone's order (the
    // paragraph after it is order-2, so it drops below the buttons).
    expect(lede).toBeLessThan(html.indexOf("Subscribe for $4.99/month"));
    // Every clause is one /pro already makes.
    const included = PRO_FAQ.find((item) => item.id === "included")!.a;
    expect(included).toContain("the coach's full daily plan");
    expect(included).toContain("three practice workbooks");
    expect(included).toContain("All five PDFs are yours to keep");
    expect(included).toContain("unlimited guided practice");
  });

  it.each(["monthly", "annual", "lifetime"] as const)("never sells a second subscription to a %s member", (plan) => {
    proState.current = state({ active: true, plan, status: "active" });
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />);
    expect(html).not.toContain("Subscribe for $4.99/month");
    const membership = html.slice(html.indexOf('id="buy"'), html.indexOf('id="unlocks"'));
    expect(membership).toMatch(/href="\/book"[^>]*>Read The Measured Voice/);
    expect(membership).toMatch(/href="\/atlas"[^>]*>Read The Voice Atlas/);
  });

  it.each([
    { status: "past_due", cancelAtPeriodEnd: false },
    { status: "active", cancelAtPeriodEnd: true },
  ])("keeps the monthly option off an existing $status subscription", (subscription) => {
    proState.current = state({ active: true, plan: "monthly", ...subscription });
    expect(renderToStaticMarkup(<ProClient initialMonthlyOpen />)).not.toContain("Subscribe for $4.99/month");
  });

  it("lets a free pass holder explicitly start monthly billing during the offer", () => {
    proState.current = state({ active: true, plan: "monthly", status: "trialing", subscriptionId: "sub_pass" });
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />);
    expect(html).toContain('id="monthly"');
    expect(html).toContain("Subscribe for $4.99/month");
    expect(html).toContain("If you subscribe during your free pass, billing starts now.");
    expect(html).toContain("Keep Pro for life: $79 once");
  });

  it("lands every buy link on the Pro card, which states the no-limit benefit first", () => {
    const html = renderToStaticMarkup(<ProClient />);

    // The hero carries the price and opens Checkout itself, like the card's
    // button: a priced button that only scrolled to an identical one cost a click.
    expect(html).toMatch(/<button[^>]*>Get lifetime Pro: \$79 once<\/button>/);
    expect(html).not.toMatch(/<a[^>]*href="#buy"[^>]*>Get lifetime Pro/);
    expect(html).toMatch(/<div[^>]*id="buy"/);
    expect(html).toContain("One payment. Lifetime Pro. No renewal.");
    expect(html).toContain(
      "No daily limit on guided practice: warmups, ear training, breath and songs",
    );
    expect(html).toContain("Already have Pro? Restore access with your key");
    // True with or without accounts: the cap needs none, and none is promised.
    expect(html).not.toMatch(/free accounts?/i);
    expect(html).not.toMatch(/no (?:account|sign-?up) (?:needed|required)/i);
  });

  it("treats a 30-day pass as a pass that ends, and offers lifetime during it", () => {
    proState.current = state({
      active: true,
      plan: "monthly",
      status: "trialing",
      subscriptionId: "sub_pass",
      customerId: "cus_pass",
      currentPeriodEnd: "2026-11-10T12:00:00.000Z",
      cancelAtPeriodEnd: false,
    });

    const html = renderToStaticMarkup(<ProClient />);

    expect(html).toContain("30-day pass");
    expect(html).toContain("Active: free pass");
    expect(html).toContain("then ends on its own");
    expect(html).toContain("Keep Pro for life: $79 once");
    // It never renews and there is nothing to cancel.
    expect(html).not.toContain("Renews");
    expect(html).not.toContain("Manage or cancel");
    // Labelled as the pass it is, not as the sold-out monthly plan.
    // (The purchase toggle's struck "Monthly" option is not the plan label.)
    expect(html).toMatch(/<span class="font-mono text-4xl[^"]*">Pass<\/span>/);
    expect(html).not.toMatch(/<span class="font-mono text-4xl[^"]*">Monthly<\/span>/);
    // Nobody on a free pass has paid, so nobody on one is thanked for it.
    expect(html).not.toContain("Thanks for keeping the free studio free");
  });

  it("keeps legacy annual subscriptions visible and manageable", () => {
    proState.current = state({
      active: true,
      plan: "annual",
      status: "active",
      subscriptionId: "sub_legacy",
      customerId: "cus_legacy",
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
    });

    const html = renderToStaticMarkup(<ProClient />);

    expect(html).toContain("Annual plan");
    expect(html).toContain("Active: annual");
    expect(html).toContain("Manage or cancel");
    expect(html).toContain("Renews");
    expect(html).not.toContain("Keep Pro for life");
  });

  it("tells a renewing subscriber the way to lifetime, without offering a second purchase", () => {
    const renewing = state({
      active: true,
      plan: "monthly",
      status: "active",
      subscriptionId: "sub_x",
      customerId: "cus_x",
      currentPeriodEnd: "2027-01-10T12:00:00.000Z",
    });
    const note = /Prefer lifetime\? Set your plan to end in Manage or cancel, then come back to this page\. Lifetime Pro is \$79 once, and your monthly plan won(?:'|&#x27;)t charge again\./;
    proState.current = renewing;
    const html = renderToStaticMarkup(<ProClient initialMonthlyOpen />);
    expect(html).toMatch(note);
    // The pointer, not the offer: no lifetime button until the plan is set to
    // end and a fresh check confirms it (offersLifetimeBeforeLapse).
    expect(html).not.toContain("Keep Pro for life");
    expect(html).not.toContain("Get lifetime Pro: $79 once</button>");
    proState.current = { ...renewing, plan: "annual" };
    expect(renderToStaticMarkup(<ProClient />)).toContain("your annual plan won");
    // Already ending (the offer's own path), failing payment (no offer would
    // follow), a pass, or lifetime: no note.
    for (const other of [
      { ...renewing, cancelAtPeriodEnd: true },
      { ...renewing, status: "past_due" },
      { ...renewing, status: "trialing", subscriptionId: "sub_pass" },
      { ...renewing, plan: "lifetime" as const, subscriptionId: null, paymentIntentId: "pi_1" },
    ]) {
      proState.current = other;
      expect(renderToStaticMarkup(<ProClient />), JSON.stringify(other)).not.toContain("Prefer lifetime?");
    }
  });

  it("waits for a fresh check before offering lifetime to a subscriber whose plan is set to end", () => {
    // As cached (the server render, and every render before the forced
    // check returns): the plan reads as ending, and the page says so, but a
    // subscriber who resumed in Stripe's portal could still read like this,
    // so no lifetime purchase is offered on top of it yet.
    proState.current = state({
      active: true,
      plan: "monthly",
      status: "active",
      subscriptionId: "sub_x",
      customerId: "cus_x",
      currentPeriodEnd: "2026-11-10T12:00:00.000Z",
      cancelAtPeriodEnd: true,
      lastVerified: "2026-10-12T08:00:00.000Z",
    });
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toContain("Pro is set to end on");
    expect(html).toContain("Ends");
    expect(html).toContain("Manage or cancel");
    expect(html).not.toContain("Keep Pro for life");
    expect(html).not.toContain("Lifetime Pro is below");
  });

  it("never grows the hero with a lifetime pointer once the check returns", () => {
    // The ending-plan note is the same before and after the forced check; the
    // offer itself lives in the plans card and the final call to action, both
    // gated on that check (offersLifetimeBeforeLapse).
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).not.toContain("Lifetime Pro is below");
    expect(src).toContain("{(onPass || lapsing) && (");
    expect(src).toContain('href={pro.active && !onPass && !lapsing ? "#plans" : "#buy"}');
  });

  it("does not start the ending-plan check while a purchase is being confirmed", () => {
    // On the return from buying lifetime the check would ask about the old
    // subscription; lib/pro-revalidation.test.ts covers the reply being
    // dropped, and this keeps the second $79 button from flashing meanwhile.
    // Not gated on the welcome: after a restored key for a plan that is still
    // ending, the lifetime offer has to show.
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).toMatch(/const endingAsCached =[^;]*!confirming;/);
    expect(src).not.toMatch(/const endingAsCached =[^;]*welcome/);
  });

  it("offers lifetime to a subscriber whose plan a check on this visit found still ending", () => {
    const checkedFrom = Date.parse("2026-10-13T09:00:00.000Z");
    const after = "2026-10-13T09:00:01.000Z";
    const ending = state({
      active: true,
      plan: "monthly",
      status: "active",
      subscriptionId: "sub_x",
      cancelAtPeriodEnd: true,
      lastVerified: after,
    });
    expect(offersLifetimeBeforeLapse(ending, checkedFrom)).toBe(true);
    expect(offersLifetimeBeforeLapse({ ...ending, plan: "annual" }, checkedFrom)).toBe(true);
    // No check yet, or one that failed and left the older reading.
    expect(offersLifetimeBeforeLapse(ending, null)).toBe(false);
    expect(offersLifetimeBeforeLapse({ ...ending, lastVerified: "2026-10-12T08:00:00.000Z" }, checkedFrom)).toBe(false);
    // The check found it resumed: it renews, so no second purchase.
    expect(offersLifetimeBeforeLapse({ ...ending, cancelAtPeriodEnd: false }, checkedFrom)).toBe(false);
    // Payment trouble, a pass, lifetime, or Pro already gone.
    expect(offersLifetimeBeforeLapse({ ...ending, status: "past_due" }, checkedFrom)).toBe(false);
    expect(offersLifetimeBeforeLapse({ ...ending, status: "trialing" }, checkedFrom)).toBe(false);
    expect(offersLifetimeBeforeLapse({ ...ending, plan: "lifetime" }, checkedFrom)).toBe(false);
    expect(offersLifetimeBeforeLapse({ ...ending, active: false }, checkedFrom)).toBe(false);
  });

  it("withdraws the lifetime offer and checks again when /pro comes back from the back/forward cache", async () => {
    // Back from Stripe's portal, where the plan may have been resumed, the
    // restored page must not keep an offer made from the check before it.
    const settle: Array<() => void> = [];
    const revalidate = () => new Promise<void>((resolve) => settle.push(resolve));
    const reports: Array<number | null> = [];
    const page = new EventTarget();
    let clock = 1000;
    const restored = () => Object.assign(new Event("pageshow"), { persisted: true });
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

    const stop = checkEndingPlan(revalidate, (at) => reports.push(at), page, () => clock);
    expect(settle).toHaveLength(1);
    settle[0]();
    await flush();
    expect(reports).toEqual([1000]);

    // A fresh load's pageshow (persisted false) is not a restore.
    page.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: false }));
    expect(settle).toHaveLength(1);

    // Restored: the offer goes at once, and only the new check brings it back.
    clock = 5000;
    page.dispatchEvent(restored());
    expect(reports).toEqual([1000, null]);
    expect(settle).toHaveLength(2);
    // A second restore before that check settles: the older one is ignored.
    clock = 7000;
    page.dispatchEvent(restored());
    settle[1]();
    await flush();
    expect(reports).toEqual([1000, null, null]);
    settle[2]();
    await flush();
    expect(reports).toEqual([1000, null, null, 7000]);

    // Unmounted (the plan no longer reads as ending): nothing more is reported.
    stop();
    page.dispatchEvent(restored());
    expect(settle).toHaveLength(3);
    expect(reports).toEqual([1000, null, null, 7000]);
  });

  it("never shows subscription billing or cancellation controls to lifetime owners", () => {
    proState.current = state({
      active: true,
      plan: "lifetime",
      status: "active",
      // Deliberately stale subscription-shaped fields: the plan, not a stray
      // identifier, decides whether billing controls are appropriate.
      subscriptionId: "sub_stale",
      customerId: "cus_lifetime",
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      cancelAtPeriodEnd: true,
      paymentIntentId: "pi_lifetime",
    });

    const html = renderToStaticMarkup(<ProClient />);

    expect(html).toContain("Lifetime access");
    expect(html).toContain("Active: lifetime");
    expect(html).toContain("No subscription");
    expect(html).toContain("Thanks for keeping the free studio free");
    expect(html).not.toContain("Manage or cancel");
    expect(html).not.toContain("Renews");
    expect(html).not.toContain("Ends January");
  });

  it("asks an owner no purchase questions: the FAQ keeps how Pro works for them, with no price", () => {
    proState.current = state({ active: true, plan: "lifetime", status: "active", paymentIntentId: "pi_1" });
    const html = renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'");
    expect(html).not.toContain(">Before you decide</h2>");
    const from = html.indexOf(">Your data and your devices</h2>");
    expect(from).toBeGreaterThan(-1);
    const faq = html.slice(from, html.indexOf("</section>", from));
    const kept = ["voice-uploaded", "devices", "sync"];
    for (const item of PRO_FAQ) {
      const shown = faq.includes(`<h3 class="text-lg">${item.q}</h3>`);
      expect(shown, item.id).toBe(kept.includes(item.id));
      if (shown) expect(faq, item.id).toContain(item.a);
    }
    expect(faq).not.toMatch(/\$\d|lifetime access|stay free/i);
  });
});

describe("restoring Pro on a new browser", () => {
  beforeEach(() => {
    proState.current = state();
  });

  it("gives every 'Already have Pro?' link a target in the server HTML", () => {
    // Locked book and Atlas chapters link to /pro#restore. Without the id the
    // buyer landed on the sales hero, about seven phone screens above a
    // closed form, under a button selling the same purchase again.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toMatch(/<details[^>]*id="restore"/);
    // The cap wall's link says "in this browser"; the form it lands on says
    // the same, because Pro unlocks per browser, not per device.
    expect(html).toContain("Already have Pro? Unlock it in this browser");
    expect(html).not.toContain("Unlock it on this device");
  });

  it("turns the buy card's Pro key note into the way to the unlock form", () => {
    // Every buy link lands on #buy, an owner's on a second browser too, and
    // the unlock form sits about 1,400px further down, closed.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toMatch(
      /<a[^>]*href="#restore"[^>]*>Already have Pro\? Restore access with your key<\/a>/,
    );
  });

  it("leaves the note as plain text for a pass holder, who has no unlock form", () => {
    proState.current = state({
      active: true,
      plan: "monthly",
      status: "trialing",
      subscriptionId: "sub_pass",
      customerId: "cus_pass",
      currentPeriodEnd: "2026-11-10T12:00:00.000Z",
    });
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toContain("Your Pro key unlocks other browsers");
    expect(html).not.toContain('href="#restore"');
    expect(html).not.toMatch(/<details[^>]*id="restore"/);
  });

  it("addresses the Pro key email to the buyer when the entitlement has their email", () => {
    proState.current = state({
      active: true,
      plan: "lifetime",
      status: "active",
      paymentIntentId: "pi_lifetime",
      proKey: "suede-pro_test",
      email: "singer@example.com",
    });
    expect(renderToStaticMarkup(<ProClient />)).toContain('href="mailto:singer@example.com?subject=');
    proState.current = { ...proState.current, email: null };
    expect(renderToStaticMarkup(<ProClient />)).toContain('href="mailto:?subject=');
    expect(
      renderToStaticMarkup(<WelcomePanel how="purchase" proKey="suede-pro_test" email="singer@example.com" periodEnd={null} />),
    ).toContain('href="mailto:singer@example.com?subject=');
  });

  it("escapes the stored email so it can only ever be one recipient", () => {
    expect(mailtoRecipient("singer@example.com")).toBe("singer@example.com");
    // "+" stays literal (RFC 6068): an app that leaves %2B undecoded would
    // send a plus-addressed key to "a%2Bb@…".
    expect(mailtoRecipient("a+b@example.com")).toBe("a+b@example.com");
    expect(mailtoRecipient("jane+sing@x.com")).toBe("jane+sing@x.com");
    expect(mailtoRecipient("x@evil.com?cc=y@z.com")).toBe("x%40evil.com%3Fcc%3Dy@z.com");
    expect(mailtoRecipient("a@b.com,c@d.com")).toBe("a%40b.com%2Cc@d.com");
    expect(mailtoRecipient(null)).toBe("");
    expect(mailtoRecipient("")).toBe("");
    expect(mailtoRecipient("not-an-email")).toBe("");
    expect(mailtoRecipient("@example.com")).toBe("");
  });

  it("sends the emailed Pro key to the unlock form, not the sales hero", () => {
    proState.current = state({
      active: true,
      plan: "lifetime",
      status: "active",
      paymentIntentId: "pi_lifetime",
      proKey: "suede-pro_test",
    });
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toContain(encodeURIComponent("/pro#restore"));
  });

  it("confirms a restored key in words a buyer recognises", () => {
    const html = renderToStaticMarkup(
      <WelcomePanel how="restore" proKey="suede-pro_test" periodEnd={null} />,
    );
    expect(html).toContain("Pro is unlocked on this browser");
    expect(html).not.toContain("Welcome to Suede Pro");
    expect(html).toMatch(/href="\/book"/);
    expect(html).toMatch(/href="\/atlas"/);
    expect(html).toContain("suede-pro_test");
  });

  it("confirms a redeemed pass with its end date and nothing to cancel", () => {
    const html = renderToStaticMarkup(
      <WelcomePanel how="pass" proKey={null} periodEnd="November 10, 2026" />,
    );
    expect(html).toContain("Your 30-day pass is on");
    expect(html).toContain("until November 10, 2026");
    expect(html).toContain("ends by itself");
  });

  it("keeps the checkout welcome for a purchase", () => {
    const html = renderToStaticMarkup(
      <WelcomePanel how="purchase" proKey="suede-pro_test" periodEnd={null} />,
    );
    expect(html).toContain("Welcome to Suede Pro");
    expect(html).toContain("Your Pro key");
    expect(html).toContain("Keep all five PDFs");
    expect(html).toMatch(/href="#library"[^>]*>Download books and workbooks/);
    expect(html).toMatch(/href="\/book"[^>]*>Read The Measured Voice/);
    expect(html).toMatch(/href="\/atlas"[^>]*>Read The Voice Atlas/);
  });

  it("gives the key's Copy and Email controls full-size tap targets and announces the copy", () => {
    const html = renderToStaticMarkup(
      <WelcomePanel how="purchase" proKey="suede-pro_test" email="singer@example.com" periodEnd={null} />,
    );
    const copy = html.match(/<button[^>]*>Copy<\/button>/)?.[0] ?? "";
    const email = html.match(/<a[^>]*href="mailto:[^"]*"[^>]*>Email it to myself<\/a>/)?.[0] ?? "";
    for (const control of [copy, email]) {
      expect(control).toContain("min-h-11");
      expect(control).toContain("text-sm");
      expect(control).not.toContain("text-[10px]");
    }
    // A polite live region beside the key, empty until a copy succeeds.
    expect(html).toMatch(/<span role="status" aria-live="polite" class="sr-only"><\/span>/);
  });

  it("puts a new buyer's key and its save line above the next-step buttons", () => {
    // Below them, on a 375x667 phone, "Save this now" sat under the tab bar.
    const html = renderToStaticMarkup(
      <WelcomePanel how="purchase" proKey="suede-pro_test" periodEnd={null} />,
    );
    const save = html.indexOf("Save this now");
    expect(save).toBeGreaterThan(-1);
    expect(save).toBeLessThan(html.indexOf("Sing your first pro warmup"));
  });
});

describe("Pro sales copy on the page", () => {
  beforeEach(() => {
    proState.current = state();
  });

  it("does not sell a song's free score record as Pro", () => {
    // Every song summary shows a personal best and a score sparkline to
    // every singer, so "song history" is not something Pro adds.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).not.toMatch(/scoring history|song history/i);
    expect(html).not.toMatch(/\bgenres?\b|voice-type routines/i);
  });

  it("says where free ends for the programs, and names the Pro ones", () => {
    // Seven programs need Pro after week 1. A table headed "No asterisks" that
    // left them out was contradicted by the day-8 wall.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toContain("4, plus week 1 of 7 more");
    expect(html).toContain("All 11");
    expect(html).toContain(
      "All Pro programs in full (Mix in 4 weeks, The Measured Voice: 12 weeks, Belt in 6 weeks, Head voice in 4 weeks, Riffs and runs in 4 weeks, Low notes in 3 weeks, and Longer phrases in 4 weeks)",
    );
  });

  it("does not say Pro keeps a record the free plan also keeps", () => {
    // Free stores the same sessions and range tests; /progress tells a free
    // singer "older sessions are stored — Pro shows all of them". Pro adds
    // the charts across them, not the keeping.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).not.toContain("Pro keeps the months");
    expect(html).not.toContain("long record of your own voice");
    expect(html).toContain("Pro charts your range over months");
    // Free also draws the weekly trend and the first two coach steps.
    expect(html).not.toContain("Free shows you today");
    expect(html).toContain("plans the first two steps of each day");
  });

  it("says pay-once in three places, and the checkout and on-device facts once each", () => {
    // The hero button, the buy-card price line and the final mono line carry
    // the offer; nothing else restates it, and no surface says "gold channel".
    const html = renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'");
    const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    // The price on the three buttons (hero, buy card, final CTA), nowhere
    // else. Three again: the showcase's fourth button duplicated the card's,
    // one screen above it, and the buy bar already covers that stretch.
    expect(text.match(/\$79 once/g)).toHaveLength(3);
    expect(text.match(/Get lifetime Pro: \$79 once/g)).toHaveLength(3);
    expect(text.match(/One payment\. Lifetime Pro\. No renewal\./g)).toHaveLength(1);
    expect(text.match(/One payment · Never renews/g)).toHaveLength(1);
    expect(text).not.toContain("$79 once for lifetime access");
    expect(text).not.toMatch(/pay once/i);
    expect(text.match(/Secure checkout by Stripe/g)).toHaveLength(1);
    expect(text.match(/never leaves? your device/gi)).toHaveLength(1);
    expect(text).not.toMatch(/gold channel/i);
    expect(html).toContain("Suede Pro · Early Access");
    expect(html).toContain(">Pricing<");
    // Exits are demoted: a text link in the hero, the studio link in the final mono line.
    expect(html).toMatch(/<a[^>]*href="\/studio"[^>]*>or keep practicing free<\/a>/);
    expect(html).not.toContain(">Back to the studio</a>\n");
    expect(html.match(/>Keep practicing free</g)).toHaveLength(1);
    expect(html).toMatch(/One payment<span[^>]*>·<\/span>Never renews<span[^>]*>·<\/span><a href="https:\/\/suedeai\.ai\/terms#money-back-policy"[^>]*>90-day money-back policy<\/a><span[^>]*>·<\/span><a[^>]*href="\/studio"[^>]*>Back to the studio<\/a>/);
  });

  it("answers four purchase questions under the buy card in the FAQ's own words, closed until asked", () => {
    const html = renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'");
    const from = html.indexOf(">Before you pay</h3>");
    expect(from).toBeGreaterThan(-1);
    // Up to the pass form, the next disclosure on the page.
    const block = html.slice(from, html.lastIndexOf("<details", html.indexOf("Have a code?")));
    const questions = [
      "How much does Suede Pro cost?",
      "What if Pro isn't right for me?",
      "Does the free studio stay free?",
      "Can I use Pro on my phone and my computer?",
    ];
    expect(block.match(/<details/g)).toHaveLength(questions.length);
    expect(block).not.toMatch(/<details[^>]*\sopen/);
    for (const q of questions) {
      const answer = PRO_FAQ.find((item) => item.q === q)!.a;
      expect(block, q).toContain(`${q}</summary><p class="pb-4 text-sm text-mut">${answer}</p>`);
      // Answered once: the section further down does not print it again.
      expect(html.split(`>${q}<`).length - 1, q).toBe(1);
    }
    // The other questions are all still on the page, each once, lower down.
    const later = PRO_FAQ.filter((item) => !questions.includes(item.q));
    expect(later.length).toBe(PRO_FAQ.length - questions.length);
    const lower = html.slice(html.indexOf(">Before you decide</h2>"));
    for (const item of later) {
      expect(lower.split(`<h3 class="text-lg">${item.q}</h3>`).length - 1, item.q).toBe(1);
      expect(lower, item.q).toContain(item.a);
    }
    // Suede's published money-back policy, in its own terms: no guarantee
    // beyond it, and nothing "no questions asked".
    expect(html).not.toMatch(/guarantee|no questions asked/i);
  });

  it("links Suede's 90-day money-back policy beside the lifetime button, in the readable sentence", () => {
    const html = renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'");
    // Not in the 10px mono line with the Stripe and restore links, where it
    // broke between "90-day" and "money-back" and ran into the restore link.
    const mono = html.slice(html.indexOf("Secure checkout by Stripe"), html.indexOf("Already have Pro? Restore access"));
    expect(mono).not.toContain("money-back");
    expect(html).toMatch(
      /Recordings never leave your device\. Not right for you\? Suede's <a href="https:\/\/suedeai\.ai\/terms#money-back-policy"[^>]*whitespace-nowrap[^>]*>90-day money-back policy<\/a> gives a full refund\./,
    );
    const refund = PRO_FAQ.find((item) => item.id === "refund")!;
    expect(refund.a).toBe(
      `Suede offers a full refund within 90 days of purchase, with no return fees. Email ${SUPPORT_EMAIL} with your purchase details, such as your Stripe receipt. A refunded lifetime purchase ends Pro access. A monthly plan can be cancelled any time, and its paid months fall under the same 90-day policy. The free studio stays yours either way.`,
    );
    // A pass holder buys lifetime from the same controls, and sees it too.
    proState.current = state({ active: true, plan: "monthly", status: "trialing", subscriptionId: "sub_pass" });
    expect(renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'")).toMatch(
      /Not right for you\? Suede's <a[^>]*>90-day money-back policy<\/a> gives a full refund\./,
    );
  });

  it("puts the refund line under the hero buttons, ahead of the deadline, with or without monthly", () => {
    for (const open of [true, false]) {
      const html = renderToStaticMarkup(<ProClient initialMonthlyOpen={open} />).replaceAll("&#x27;", "'");
      const button = html.indexOf(">Get lifetime Pro: $79 once</button>");
      const refund = html.search(/Not right for you\? Suede's <a[^>]*>90-day money-back policy<\/a> gives a full refund\./);
      const deadline = html.indexOf("Holiday offer: monthly signups end");
      expect(refund).toBeGreaterThan(button);
      expect(refund).toBeLessThan(html.indexOf('id="plans"'));
      if (open) expect(refund).toBeLessThan(deadline);
      else expect(deadline).toBe(-1);
    }
  });

  it("draws the monthly and lifetime prices alike on the buy card, and only lifetime once monthly closes", () => {
    const prices = (open: boolean) => {
      const html = renderToStaticMarkup(<ProClient initialMonthlyOpen={open} />);
      const card = html.slice(html.indexOf('id="buy"'), html.indexOf("Everything in Free, plus:"));
      return [...card.matchAll(/<h3 class="([^"]*)">(\w+)<\/h3><p[^>]*><span class="([^"]*)">(\$[\d.]+)<\/span>/g)];
    };
    const both = prices(true);
    expect(both.map((m) => [m[2], m[4]])).toEqual([["Monthly", "$4.99"], ["Lifetime", "$79"]]);
    expect(both[0][1]).toBe(both[1][1]);
    expect(both[0][3]).toBe(both[1][3]);
    expect(prices(false).map((m) => [m[2], m[4]])).toEqual([["Lifetime", "$79"]]);
    expect(renderToStaticMarkup(<ProClient />)).not.toMatch(/\$4\.99|December 31/);
  });

  it("weighs $79 against the monthly plan only while monthly signups are open", () => {
    // ceil(79 / 4.99) = 16, and 16 x $4.99 = $79.84, more than $79.
    const line = "Less than 16 months of the monthly plan, and yours for good.";
    expect(renderToStaticMarkup(<ProClient initialMonthlyOpen />)).toContain(line);
    expect(renderToStaticMarkup(<ProClient initialMonthlyOpen={false} />)).not.toContain("months of the monthly plan");
  });

  it("sells the per-note chart as one chart, not one charted over months", () => {
    // Pro's per-note chart is one tally with no time axis; only the range is
    // charted over time. Round 11 fixed this everywhere but the buy card.
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toContain("A per-note accuracy chart, and your range charted over months");
    expect(html).not.toMatch(/per-note accuracy and your range charted over/i);
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).not.toContain("Per-note accuracy and your range charted over months");
  });

  it("puts the price button straight under the headline on a phone", () => {
    // At 375x667 the paragraph pushed the button under the tab bar; on small
    // screens the buttons now come first and the paragraph follows.
    const html = renderToStaticMarkup(<ProClient />);
    const button = html.indexOf(">Get lifetime Pro: $79 once</button>");
    const wrapper = html.lastIndexOf('class="order-1 ', button);
    expect(button).toBeGreaterThan(-1);
    expect(wrapper).toBeGreaterThan(-1);
    expect(html.slice(wrapper, button)).toContain("sm:order-2");
    expect(html).toMatch(/<p class="order-2 [^"]*sm:order-1[^"]*">Pro shows your accuracy note by note/);
    expect(html).not.toContain("once with no renewal");
  });

  it("leads the headline with the page's head term, as the title does, with one priced ask beside it", () => {
    const html = renderToStaticMarkup(<ProClient />);
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<br\/?>/g, "").replace(/\s+/g, " ").trim();
    expect(h1).toBe("Online vocal coach: know which note to fix and what to sing next.");
    expect(ROUTE_KEYWORDS["/pro"][0]).toBe("online vocal coach");
    expect(h1?.toLowerCase().startsWith(ROUTE_KEYWORDS["/pro"][0])).toBe(true);
    // The first screen: from the headline to the end of the hero buttons.
    const hero = html.slice(html.indexOf("<h1"), html.indexOf("or keep practicing free"));
    expect(hero.match(/\$79/g)).toHaveLength(1);
  });
});

describe("after the purchase", () => {
  beforeEach(() => {
    proState.current = state();
  });

  it("sends 'Sing your first pro warmup' to the Pro packs, not a free set", () => {
    const html = renderToStaticMarkup(
      <WelcomePanel how="purchase" proKey="suede-pro_test" periodEnd={null} />,
    );
    expect(html).toMatch(
      new RegExp(`<a[^>]*href="${PRO_PACKS_HREF}"[^>]*>\\s*Sing your first pro warmup`),
    );
  });

  it("sends a Pro member's 'Start a pro warmup' to the Pro packs", () => {
    proState.current = state({
      active: true,
      plan: "lifetime",
      status: "active",
      customerId: "cus_lifetime",
      paymentIntentId: "pi_lifetime",
    });
    const html = renderToStaticMarkup(<ProClient />);
    expect(html).toMatch(new RegExp(`<a[^>]*href="${PRO_PACKS_HREF}"[^>]*>\\s*Start a pro warmup`));
  });

  it("names the one support address, with the words around it intact", () => {
    const key = renderToStaticMarkup(
      <WelcomePanel how="purchase" proKey="suede-pro_test" periodEnd={null} />,
    );
    expect(key).toContain(`Lost it? Email ${SUPPORT_EMAIL}.`);
    const restore = renderToStaticMarkup(<ProClient />).replaceAll("&#x27;", "'");
    expect(restore).toContain(`Lost it? Email ${SUPPORT_EMAIL} and we'll send a new one.`);
  });
});

describe("the buy card's place in the Tab order", () => {
  beforeEach(() => {
    proState.current = state();
  });

  it("comes before the Free card in the source and on screen, at every width", () => {
    // Placed first by CSS order alone, Tab went from the toggle down to the
    // Free card's button and back up to the buy button. Then, first in the
    // source but moved right from sm up, a desktop's Tab went right before
    // left. No order class at all keeps screen and Tab order together.
    const html = renderToStaticMarkup(<ProClient />);
    const buy = html.indexOf('id="buy"');
    const buyButton = html.indexOf(">Get lifetime Pro: $79 once</button>", buy);
    const freeCard = html.lastIndexOf(">Keep practicing free</a>");
    expect(buy).toBeGreaterThan(-1);
    expect(buyButton).toBeGreaterThan(buy);
    expect(freeCard).toBeGreaterThan(buyButton);
    // Neither card, nor anything between the buy card and the Free card's
    // button, is reordered at any breakpoint.
    const cards = html.slice(buy, freeCard);
    expect(cards).toContain(">$0</span>");
    expect(cards).not.toMatch(/class="[^"]*\b(?:[a-z0-9]+:)?order-/);
  });
});

describe("the address /pro opens with", () => {
  it("confirms a real session id from Stripe's return", () => {
    expect(readCheckoutLanding("?checkout=success&session_id=cs_test_a1", null)).toEqual({
      kind: "confirm",
      sessionId: "cs_test_a1",
      fromUrl: true,
      marked: true,
    });
  });

  it("never parks or confirms a session id that is not one", () => {
    // It used to be parked, retried three times on every visit, read as "your
    // payment went through", and hide the buy button for good.
    expect(readCheckoutLanding("?checkout=success&session_id=bogus123", null)).toEqual({
      kind: "unreferenced",
      marked: true,
    });
    expect(readCheckoutLanding("?session_id=bogus123", null)).toEqual({
      kind: "unreferenced",
      marked: true,
    });
    // A real parked id still resumes.
    expect(readCheckoutLanding("?checkout=success&session_id=bogus123", "cs_test_parked")).toEqual({
      kind: "confirm",
      sessionId: "cs_test_parked",
      fromUrl: false,
      marked: true,
    });
    expect(readCheckoutLanding("", "bogus123")).toEqual({ kind: "none", marked: false });
  });

  it("says a checkout was cancelled only when Stripe's cancel address says so", () => {
    expect(readCheckoutLanding("?checkout=cancelled", null)).toEqual({ kind: "cancelled", marked: true });
    expect(readCheckoutLanding("?checkout=success", null)).toEqual({ kind: "unreferenced", marked: true });
    expect(readCheckoutLanding("?checkout=success&session_id=", null)).toEqual({
      kind: "unreferenced",
      marked: true,
    });
    expect(readCheckoutLanding("?checkout=whatever", null)).toEqual({ kind: "none", marked: true });
  });

  it("resumes a parked id on a plain visit, and leaves other queries alone", () => {
    expect(readCheckoutLanding("", "cs_test_parked")).toEqual({
      kind: "confirm",
      sessionId: "cs_test_parked",
      fromUrl: false,
      marked: false,
    });
    expect(readCheckoutLanding("?utm_source=mail", null)).toEqual({ kind: "none", marked: false });
    expect(readCheckoutLanding("?portal=1", "cs_test_parked")).toEqual({ kind: "portal" });
  });

  it("resolves a checkout this browser began and never returned from, quietly and only on a plain visit", () => {
    expect(readCheckoutLanding("", null, "cs_test_started")).toEqual({
      kind: "started",
      sessionId: "cs_test_started",
      marked: false,
    });
    // The return's own id, or a parked one, always wins.
    expect(readCheckoutLanding("?checkout=success&session_id=cs_test_a1", null, "cs_test_started")).toMatchObject({
      kind: "confirm",
      sessionId: "cs_test_a1",
    });
    expect(readCheckoutLanding("", "cs_test_parked", "cs_test_started")).toMatchObject({
      kind: "confirm",
      sessionId: "cs_test_parked",
    });
    // A success address that lost its id is confirmed from the started one,
    // and parked like an id the address carried.
    expect(readCheckoutLanding("?checkout=success", null, "cs_test_started")).toEqual({
      kind: "confirm",
      sessionId: "cs_test_started",
      fromUrl: true,
      marked: true,
    });
    // Stripe's cancel address, or junk, never resolves it.
    expect(readCheckoutLanding("?checkout=cancelled", null, "cs_test_started")).toEqual({
      kind: "cancelled",
      marked: true,
    });
    expect(readCheckoutLanding("", null, "bogus")).toEqual({ kind: "none", marked: false });
    // The cancel address also ends the checkout this browser began.
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).toContain('if (landing.kind === "cancelled") clearStartedCheckout();');
    // A cancelled return lands on the buy button, which sits a screen below
    // the plans heading on a phone; other notes still reveal the plans.
    expect(src).toContain('if (landing.kind === "cancelled") revealBuy();\n      else revealPlans();');
    expect(src).toMatch(/function revealBuy\(\)[\s\S]*?getElementById\("buy-keep"\)[\s\S]*?getElementById\("buy"\)/);
    // A pass holder's cancel note sits with their buy control, not a screen above it.
    expect(src).toContain('{returnNote === "cancelled" && !(onPass || lapsing) && (');
    expect(src).toMatch(/id="buy-keep"[\s\S]{0,400}returnNote === "cancelled"[\s\S]{0,300}Nothing was charged, and your Pro access is unchanged\./);
    // Someone who still has Pro is never told the free studio is where they left it.
    expect(src).toMatch(/pro\.active\s*\?\s*"Checkout cancelled\. Nothing was charged, and your Pro access is unchanged\."/);
    // An ending plan, known only after the recheck, brings its card's note into view.
    expect(src).toContain('if (returnNote === "cancelled" && lapsing) revealBuy();');
    // A pass holder's buy control, at the card's foot, is the one brought into view.
    expect(src).toContain('{(onPass || lapsing) && (\n                      <div id="buy-keep" className="mt-2">');
  });

  it("says nothing cancelled or confirmable on a success address without a usable id", () => {
    const html = renderToStaticMarkup(<ProClient />);
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    // The cancelled note is gated on Stripe's cancel address alone.
    expect(src).toContain('{returnNote === "cancelled" && (');
    expect(src).not.toMatch(/setAbandoned\(true\)/);
    expect(html).not.toContain("Checkout cancelled");
  });
});

describe("a confirmation that fails", () => {
  it("promises a retry on reload only where one will happen", () => {
    const parked = confirmFailureMessage(new Error(NETWORK_ERROR_MESSAGE), true);
    expect(parked.definitive).toBe(false);
    expect(parked.message).toContain("Reload this page and we'll try again. Nothing is lost.");
    // Site data blocked: the address keeps the id, so a reload retries, but
    // leaving the page loses it, and the copy says to keep the reference.
    const blocked = confirmFailureMessage(new ProApiError("Stripe is down", 502), false);
    expect(blocked.definitive).toBe(false);
    expect(blocked.message).not.toContain("Nothing is lost");
    expect(blocked.message).toContain("copy the reference below");
    expect(blocked.message).toContain(SUPPORT_EMAIL);
  });

  it("does not tell someone a refused reference went through", () => {
    const refused = confirmFailureMessage(new ProApiError("Provide a checkout session id", 400), true);
    expect(refused.definitive).toBe(true);
    expect(refused.message).not.toContain("payment went through");
    expect(refused.message).toContain("reloading won't change it");
    expect(confirmFailureMessage(new ProApiError("busy", 429), true).definitive).toBe(false);
    // A firewall's 403 says nothing about the reference: the paid copy stays.
    const blockedByEdge = confirmFailureMessage(new ProApiError("Forbidden", 403), true);
    expect(blockedByEdge.definitive).toBe(false);
    expect(blockedByEdge.message).toContain("Reload this page and we'll try again.");
  });

  it("keeps the address until the id is parked or Stripe's answer makes it useless", () => {
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).toContain("const parked = landing.fromUrl ? rememberPendingCheckout(sessionId) : true;");
    expect(src).toContain("if (landing.marked && parked) clearAddress();");
  });
});

describe("errors a screen reader hears", () => {
  it("announces the unlock, pass, billing-portal and PDF failures and ties each field to its error", () => {
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src.match(/<p id=\{errorId\} role="alert"/g)).toHaveLength(2);
    expect(src.match(/aria-describedby=\{failed \? errorId : undefined\}/g)).toHaveLength(2);
    expect(src.match(/aria-invalid=\{failed \|\| undefined\}/g)).toHaveLength(2);
    expect(src).toMatch(/\{portal\.kind === "error" && \(\s*<p role="alert"/);
    const pdf = readFileSync(new URL("../book/pdf-download.tsx", import.meta.url), "utf8");
    expect(pdf).toMatch(/\{state === "error" && \(\s*<span role="alert"/);
  });
});

describe("a Pro owner opening /pro#restore", () => {
  it("is told Pro is already on here, where the plans begin", () => {
    // The prerendered unlock form is the jump target, and hydration removes it
    // for an owner, who was left under the plans with nothing about restoring.
    const src = readFileSync(new URL("./pro-client.tsx", import.meta.url), "utf8");
    expect(src).toContain('if (window.location.hash !== "#restore" || !getProState().active) return;');
    expect(src).toContain("Pro is already unlocked in this browser");
    expect(src).toContain("{alreadyUnlocked && pro.active && !justUpgraded && (");
  });
});
