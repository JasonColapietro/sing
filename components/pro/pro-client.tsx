"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button, jumpInPage, LinkButton, SectionLabel } from "@/components/ui";
import ProVisual from "./pro-visual";
import { ProChip } from "./ui";
import { BAR_YIELD, BUY_ANCHOR, BuyBar, buyBarAllowed } from "./buy-bar";
import { ProShowcase, useOwnVoice } from "./pro-showcase";
import {
  clearPendingCheckout,
  clearStartedCheckout,
  confirmCheckout,
  getProState,
  isCheckoutPending,
  isCheckoutSessionId,
  isDefinitiveRejection,
  openBillingPortal,
  pendingCheckout,
  PLAN_ROWS,
  redeemCode,
  rememberPendingCheckout,
  resolveStartedCheckout,
  restorePro,
  revalidatePro,
  startCheckout,
  startedCheckout,
  useProState,
  type ProState,
} from "@/lib/pro";
import {
  formatPrice,
  getProFaq,
  isPlanOnSale,
  lifetimeMonthsEquivalent,
  MONEY_BACK_DAYS,
  MONTHLY_PRICE_LABEL,
  MONTHLY_SIGNUP_DEADLINE,
  MONEY_BACK_POLICY_URL,
  PORTAL_RETURN_PARAM,
  PRICING,
  type CheckoutPlan,
} from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";
import { FREE_DAILY_MINUTES } from "@/lib/practice-limits";
import { SUPPORT_EMAIL } from "@/lib/organization";
import {
  BOOKS,
  countWord,
  LIBRARY_LINE,
  LIBRARY_PDF_COUNT,
  WORKBOOK_COUNT,
  PRO_EXERCISES,
  PRO_PACK_COUNT,
  PRO_PACKS_HREF,
  PRO_SHOWCASE_ANCHOR,
  PRO_PROGRAM_NAMES,
  TOTAL_CHAPTERS,
  TOTAL_WORDS,
} from "@/lib/pro-inventory";
import { UnlockStack } from "./unlock-stack";
import { useMonthlySignupOpen } from "./use-monthly-signup";

/**
 * The purchase objections this repo can answer, under the buy card: the
 * available prices, what happens if Pro isn't right (Suede's money-back
 * policy), what stays free, and how Pro reaches a second browser. Each is a
 * shared FAQ entry, question and answer word for word (picked by id, never by
 * retyping the question), so nothing new is claimed.
 */
const BUY_ANSWER_IDS = ["price", "refund", "stays-free", "devices"];
/**
 * An owner's questions: how Pro works for them, with none of the purchase
 * ones (the price, what stays free, whether Pro is needed, what an upgrade
 * brings). Their answers sold what the owner already has.
 */
const OWNER_ANSWER_IDS = ["voice-uploaded", "devices", "sync"];

/**
 * What Pro is, in two sentences, for a phone, where the hero's price buttons
 * come before the paragraph that says it. Every clause is a claim /pro
 * already makes, the H1's two answers first: per-note accuracy and the
 * coach's full daily plan (PRO_PERKS), then no daily limit on guided practice
 * (PLAN_ROWS) and the library of books and
 * workbooks as PDFs to keep (PRO_FAQ "included", lib/pro-inventory.ts).
 */
export const PHONE_LEDE = `Pro shows your accuracy note by note and lays out the coach's full daily plan. It removes the ${FREE_DAILY_MINUTES}-minute daily limit on guided practice and adds ${LIBRARY_LINE}.`;

/** "two books and three practice workbooks", read from the inventory. */
const LIBRARY_TITLES = `${countWord(BOOKS.length)} books and ${countWord(WORKBOOK_COUNT)} practice workbooks`;
/** "five", the PDFs every plan keeps. */
const PDF_COUNT_WORD = countWord(LIBRARY_PDF_COUNT);

const lifetimePrice = formatPrice(PRICING.lifetime.amount);
const monthlyPrice = formatPrice(PRICING.monthly.amount);
const monthlyLabel = `Subscribe for ${MONTHLY_PRICE_LABEL}`;
// The holiday window's real deadline (MONTHLY_SIGNUP_END in lib/pro-shared.ts
// is midnight Eastern as January 1 begins), then the renewal terms. Shown
// only while the window is open (showMonthly), and /pro renders per request.
const monthlyTerms = `Holiday offer: monthly signups end ${MONTHLY_SIGNUP_DEADLINE}. Renews monthly until you cancel.`;
/**
 * The lifetime price weighed in months of the monthly plan, shown only while
 * monthly is on sale beside it. Computed, never typed, and absent when the
 * prices would make "less than" untrue (lifetimeMonthsEquivalent).
 */
const lifetimeMonths = lifetimeMonthsEquivalent();
const lifetimeComparison = lifetimeMonths === null
  ? null
  : `Less than ${lifetimeMonths} months of the monthly plan, and yours for good.`;

/**
 * A mailto: address for the buyer's own email. The local part and domain are
 * escaped separately so the "@" survives as itself (some mail apps leave a
 * %40 undecoded), while "?", "&" or "," inside the stored address can never
 * add a header or a second recipient. "+" stays literal too (RFC 6068 allows
 * it in an address): an app that leaves %40 undecoded would send a
 * plus-addressed key to "jane%2Bsing@…".
 */
export function mailtoRecipient(email: string | null | undefined): string {
  const address = email?.trim() ?? "";
  const at = address.lastIndexOf("@");
  if (at <= 0 || at === address.length - 1) return "";
  const part = (text: string) => encodeURIComponent(text).replace(/%2B/gi, "+");
  return `${part(address.slice(0, at))}@${part(address.slice(at + 1))}`;
}

/**
 * Numbers first, feature names second.
 *
 * This list used to open with "Adaptive coach plan, rebuilt daily" — a phrase
 * a stranger can neither verify nor weigh before paying, and the kind of claim
 * every app on the internet makes. The counts underneath it are the part that
 * survives scrutiny, and they are checked against the shipped data on every
 * build by lib/pro-inventory.test.ts.
 */
const PRO_CARD_POINTS = [
  // First because it is what a singer arriving from the free-practice wall
  // came for, and the wall's button promised it.
  "No daily limit on guided practice: warmups, ear training, breath and songs",
  // Second: the plan the H1 sells, no longer the seventh bullet of eight.
  "The full daily coach plan",
  `${BOOKS.length === 2 ? "Both" : "All"} books in full (${TOTAL_CHAPTERS} chapters, ${TOTAL_WORDS.toLocaleString("en-US")} words) plus ${countWord(WORKBOOK_COUNT)} practice workbooks. Keep all ${PDF_COUNT_WORD} PDFs.`,
  `${PRO_EXERCISES} pro warmup exercises in ${PRO_PACK_COUNT} packs`,
  // Week 1 of each is free on /programs (the table below says so); the rest
  // is a Pro benefit the card never named. "In full", like the books above,
  // and kept short: on a phone each extra line pushes the buy button further
  // down. The names go in parentheses because one has a colon of its own.
  `${PRO_PROGRAM_NAMES.length === 2 ? "Both" : "All"} Pro programs in full (${new Intl.ListFormat("en", { type: "conjunction" }).format(PRO_PROGRAM_NAMES)})`,
  "Pitch analysis on every recorded take",
  // The per-note chart is one tally with no time axis
  // (components/progress/pro-charts.tsx); only the range is charted over time.
  "A per-note accuracy chart, and your range charted over months",
  "Continuous cloud sync across devices",
];

const FREE_CARD_POINTS = [
  "All ten practice rooms, 5 minutes of guided practice a day",
  "Live pitch feedback + range test, unlimited",
  "Recorder with A/B compare",
  "XP, streaks, achievements",
  "No ads, and no trial that expires",
];


function PlanPoint({ children, gold }: { children: string; gold?: boolean }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-mut">
      <span
        aria-hidden
        className={`mt-0.5 font-mono ${gold ? "text-violet-ink" : "text-ok-ink"}`}
      >
        ✓
      </span>
      {children}
    </li>
  );
}

/** A plan's name and price on the buy card, the same size for every plan. */
function PlanPrice({ name, price, per }: { name: string; price: string; per: string }) {
  return (
    <>
      <h3 className="text-base font-semibold text-ink">{name}</h3>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="tabular font-mono text-4xl text-violet-ink sm:text-5xl">{price}</span>
        <span className="text-sm text-mut">{per}</span>
      </p>
    </>
  );
}

/**
 * The buy buttons on this page: the hero, the plans card, the final call to
 * action, and the bar that follows a free visitor between them
 * (components/pro/buy-bar.tsx). The showcase has none: it ends a screen above
 * the card, and the bar is on screen all the way down it.
 */
type BuySpot = "hero" | "card" | "end" | "bar";

type Task =
  | { kind: "idle" }
  | { kind: "working" }
  /** A checkout reference for recovery or support when payment is unresolved. */
  | { kind: "error"; message: string; ref?: string };

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * Brings the plans section into view. Every message about a purchase or an
 * unlock (confirming, the welcome panel with the Pro key, an error, a
 * cancelled checkout) renders there, while the buttons that lead to those
 * moments sit at the top of the page or several screens further down. The
 * section's top does not move as its contents change, so scrolling before
 * React commits the new message still lands on it.
 */
function revealPlans() {
  requestAnimationFrame(() =>
    document.getElementById("plans")?.scrollIntoView({ block: "start" }),
  );
}

/**
 * A buyer back from a cancelled checkout wants to try again, so their landing
 * puts the price card's buy button in view; for a newcomer the cancel note
 * sits just above it. From the plans heading the button fell under a phone's
 * bottom edge. A pass holder's "Keep Pro for life" sits at the foot of the
 * card, so theirs is brought to the middle of the screen instead.
 */
function revealBuy() {
  requestAnimationFrame(() => {
    const keep = document.getElementById("buy-keep");
    if (keep) keep.scrollIntoView({ block: "center" });
    else {
      const target = document.getElementById("checkout-cancelled") ?? document.getElementById("buy");
      target?.scrollIntoView({ block: "start" });
    }
  });
}

/** Opens the "Already have Pro?" form before a link's own jump reaches it. */
function openRestore() {
  const details = document.getElementById("restore");
  if (details instanceof HTMLDetailsElement) details.open = true;
  jumpInPage();
}

/**
 * What the address /pro opened with asks of the page.
 *
 * Stripe returns a buyer to `?checkout=success&session_id=cs_…` and a
 * cancelled checkout to `?checkout=cancelled`; the billing portal returns with
 * PORTAL_RETURN_PARAM. A session id that is not one (a garbled or hand-made
 * link) is never confirmed: the API refuses it, and parking it used to retry
 * it on every visit and hide the buy button behind "a payment from this
 * browser hasn't been confirmed". A parked id from an earlier visit resumes
 * before anything else. Only `cancelled` says nothing was charged; a success
 * address without a usable id is `unreferenced`, which claims neither way.
 * `marked` is whether the address carries checkout markers to take off.
 */
export type CheckoutLanding =
  | { kind: "portal" }
  | { kind: "confirm"; sessionId: string; fromUrl: boolean; marked: boolean }
  /** A checkout this browser began and never returned from. */
  | { kind: "started"; sessionId: string; marked: boolean }
  | { kind: "cancelled" | "unreferenced" | "none"; marked: boolean };

export function readCheckoutLanding(
  search: string,
  parked: string | null,
  started: string | null = null,
): CheckoutLanding {
  const params = new URLSearchParams(search);
  if (params.get(PORTAL_RETURN_PARAM)) return { kind: "portal" };
  const fromUrl = params.get("session_id");
  const outcome = params.get("checkout");
  const marked = fromUrl !== null || outcome !== null;
  if (isCheckoutSessionId(fromUrl)) {
    return { kind: "confirm", sessionId: fromUrl, fromUrl: true, marked };
  }
  if (isCheckoutSessionId(parked)) {
    return { kind: "confirm", sessionId: parked, fromUrl: false, marked };
  }
  if (outcome === "cancelled") return { kind: "cancelled", marked };
  if (outcome === "success" || fromUrl !== null) {
    // A success address that lost its id, from a browser that began a
    // checkout: that is the id. Confirmed like one the address carried, so
    // it is parked properly (`fromUrl` means "arrived with this visit").
    if (isCheckoutSessionId(started)) {
      return { kind: "confirm", sessionId: started, fromUrl: true, marked };
    }
    return { kind: "unreferenced", marked };
  }
  // A plain visit after a checkout this browser began and never came back
  // from. Check before offering another payment: the buyer may have paid
  // in a different tab, or may have simply closed it.
  if (isCheckoutSessionId(started)) {
    return { kind: "started", sessionId: started, marked };
  }
  return { kind: "none", marked };
}

/**
 * What a failed confirmation says. `parked` is false where the browser would
 * not store the session id (site data blocked), so the address is all that
 * carries it; the page then keeps it in the address bar, and the copy says
 * to keep the reference rather than promising nothing is lost.
 */
export function confirmFailureMessage(
  error: unknown,
  parked: boolean,
): { message: string; definitive: boolean } {
  if (isDefinitiveRejection(error)) {
    return {
      definitive: true,
      message: `This checkout reference couldn't be checked, so reloading won't change it. If you were charged, please don't buy again: email ${SUPPORT_EMAIL} with this reference and we'll sort it out.`,
    };
  }
  // Deliberately not the API's message. Whatever Stripe's outage sounded
  // like, the thing this person needs to read is that the charge is safe, the
  // retry is automatic, and support has a handle.
  return {
    definitive: false,
    message: parked
      ? `Your payment went through, but we couldn't confirm it here. Reload this page and we'll try again. Nothing is lost. If it keeps failing, email ${SUPPORT_EMAIL} with this reference.`
      : `Your payment went through, but we couldn't confirm it here. Reload this page and we'll try again. This browser isn't saving site data, so copy the reference below before you leave this page, and if it keeps failing, email it to ${SUPPORT_EMAIL}.`,
  };
}

/** How Pro just arrived in this browser, which decides what the welcome says. */
export type Welcome = "purchase" | "restore" | "pass";

function longDate(iso: string | null): string | null {
  if (!iso) return null;
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) return null;
  return when.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Suede's published 90-day money-back policy, as a link inside a sentence.
 * Kept on one line, so it never breaks between "90-day" and "money-back".
 */
function MoneyBackLink() {
  return (
    <a
      href={MONEY_BACK_POLICY_URL}
      rel="noopener"
      className="whitespace-nowrap text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
    >
      {MONEY_BACK_DAYS}-day money-back policy
    </a>
  );
}

/**
 * The key a Pro owner uses to unlock access in another browser. With the
 * buyer's email (the entitlement carries the one given at checkout), "Email it
 * to myself" opens a message already addressed to them.
 */
function ProKeyRow({ proKey, email }: { proKey: string; email?: string | null }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(proKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked — the key is selectable on screen either way
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-line bg-panel2/50 px-3 py-2.5 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-dim">
          Your Pro key
        </span>
        {/* A full-size tap target: with "Email it to myself" below, the only
            ways to keep the one credential a purchase gives. "Copied" is
            announced (the live region below); the button's own name stays
            "Copy" so it is not read twice. */}
        <button
          type="button"
          onClick={copy}
          className="inline-flex min-h-11 min-w-11 items-center justify-end text-sm text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? "Pro key copied" : ""}
      </span>
      {/* The whole key, wrapped, and one tap selects it: when the clipboard
          is blocked this is the only way to copy it, and a truncated key
          cannot be copied by hand. */}
      <code className="mt-1.5 block select-all break-all font-mono text-xs text-mut">
        {proKey}
      </code>
      <p className="mt-1.5 text-xs text-dim">
        Save this now. Pro lives in this browser, and this key unlocks it in
        any other browser, or in this one after its data is cleared. Lost it?
        Email {SUPPORT_EMAIL}.
      </p>
      {/* A mailto link: the singer's own mail app, nothing sent anywhere. */}
      <a
        href={`mailto:${mailtoRecipient(email)}?subject=${encodeURIComponent("My Suede Pro key")}&body=${encodeURIComponent(`${proKey}\n\nUnlock at ${SITE_URL}/pro#restore`)}`}
        className="mt-1 inline-flex min-h-11 items-center text-sm text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
      >
        Email it to myself
      </a>
    </div>
  );
}

/** Turns a comp code into a 30-day pass. No card, no checkout. */
function RedeemPanel({ onUnlocked }: { onUnlocked: () => void }) {
  const [code, setCode] = useState("");
  const [task, setTask] = useState<Task>({ kind: "idle" });
  const errorId = useId();
  const failed = task.kind === "error";

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTask({ kind: "working" });
    try {
      await redeemCode(code);
      setTask({ kind: "idle" });
      // This panel unmounts the moment the pass is stored, taking the form
      // with it. Without a confirmation the singer saw their code vanish and
      // sales copy slide into its place.
      onUnlocked();
    } catch (error) {
      setTask({
        kind: "error",
        message: messageOf(error, "Could not redeem that code just now."),
      });
    }
  };

  return (
    <details className="rounded-2xl border border-line bg-panel">
      <summary className="min-h-11 cursor-pointer px-5 py-4 text-sm text-ink">
        Have a code? Start a 30-day pass
      </summary>
      <form onSubmit={submit} {...BAR_YIELD} className="flex flex-wrap items-center gap-3 px-5 pt-1">
        <input
          type="text"
          required
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="Your code"
          aria-label="Your comp code"
          aria-invalid={failed || undefined}
          aria-describedby={failed ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={64}
          className="min-w-[12rem] flex-1 rounded-full border border-line2 bg-bg px-4 py-2.5 font-mono text-base uppercase tracking-[0.08em] text-ink placeholder:normal-case placeholder:tracking-normal placeholder:text-dim"
        />
        <Button
          type="submit"
          variant="violet"
          size="md"
          disabled={task.kind === "working"}
        >
          {task.kind === "working" ? "Checking…" : "Start my 30 days"}
        </Button>
      </form>
      {/* An alert, like the checkout error beside the buy button: otherwise
          a screen reader heard only the button's label change back. */}
      {task.kind === "error" && (
        <p id={errorId} role="alert" className="mt-3 px-5 text-sm text-rec">
          {task.message}
        </p>
      )}
      <p className="px-5 pb-4 pt-3 text-xs text-dim">
        Every Pro feature for 30 days. No card, no charge, and it ends by itself,
        with nothing to cancel.
      </p>
    </details>
  );
}

/** Recovers Pro on a fresh browser, where the local entitlement is gone. */
function RestorePanel({ onUnlocked }: { onUnlocked: () => void }) {
  const [key, setKey] = useState("");
  const [task, setTask] = useState<Task>({ kind: "idle" });
  const panel = useRef<HTMLDetailsElement>(null);
  const errorId = useId();
  const failed = task.kind === "error";

  // "Already have Pro?" on every locked book and Atlas chapter, and the
  // emailed Pro key, all point at /pro#restore. The panel is in the server
  // HTML whenever Pro is inactive, so the browser's own hash scroll finds it,
  // but it would stay closed. Open it and bring it into view, on arrival and
  // on a same-page jump. Set through the DOM rather than a controlled `open`
  // prop, so no state is set in an effect and the singer can still close it.
  useEffect(() => {
    const reveal = () => {
      const details = panel.current;
      if (window.location.hash !== "#restore" || !details) return;
      details.open = true;
      requestAnimationFrame(() => details.scrollIntoView({ block: "start" }));
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTask({ kind: "working" });
    try {
      await restorePro(key);
      setTask({ kind: "idle" });
      // Same as a redeemed pass: the form unmounts once Pro is stored, so the
      // confirmation has to come from the page.
      onUnlocked();
    } catch (error) {
      setTask({
        kind: "error",
        message: messageOf(error, "Could not restore Pro just now."),
      });
    }
  };

  return (
    <details
      id="restore"
      ref={panel}
      className="scroll-mt-20 rounded-2xl border border-line bg-panel"
    >
      {/* "In this browser", as the cap wall's link to here says: Pro unlocks
          per browser (the note below), so a second browser on the same
          device needs the key too. */}
      <summary className="min-h-11 cursor-pointer px-5 py-4 text-sm text-ink">
        Already have Pro? Unlock it in this browser
      </summary>
      <form onSubmit={submit} {...BAR_YIELD} className="flex flex-wrap items-center gap-3 px-5 pt-1">
        <input
          type="text"
          required
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="suede-pro_…"
          aria-label="Your Pro key"
          aria-invalid={failed || undefined}
          aria-describedby={failed ? errorId : undefined}
          autoComplete="off"
          spellCheck={false}
          className="min-w-[12rem] flex-1 rounded-full border border-line2 bg-bg px-4 py-2.5 font-mono text-base text-ink placeholder:text-dim"
        />
        <Button
          type="submit"
          variant="outline"
          size="md"
          disabled={task.kind === "working"}
        >
          {task.kind === "working" ? "Checking…" : "Unlock Pro"}
        </Button>
      </form>
      {task.kind === "error" && (
        <p id={errorId} role="alert" className="mt-3 px-5 text-sm text-rec">
          {task.message}
        </p>
      )}
      <p className="px-5 pb-4 pt-3 text-xs text-dim">
        Pro unlocks per browser. Paste the Pro key
        from the browser where you bought or subscribed. Lost it?
        Email {SUPPORT_EMAIL} and we&apos;ll send a new one.
      </p>
    </details>
  );
}

function MemberBooks({ lifetime = false }: { lifetime?: boolean }) {
  return (
    <div className="mt-5">
      <p className="text-sm text-mut">
        {lifetime
          ? `Your library is ready. All ${PDF_COUNT_WORD} PDFs are yours to keep.`
          : `Your library is ready. Keep all ${PDF_COUNT_WORD} PDFs, even after your membership ends.`}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        {BOOKS.map(({ href, title }) => (
          <LinkButton key={href} href={href} prefetch={false} variant="outline" size="md">
            Read {title}
          </LinkButton>
        ))}
        <LinkButton href="#library" fullLoad onClick={jumpInPage} variant="outline" size="md">
          Download books and workbooks
        </LinkButton>
      </div>
    </div>
  );
}

/**
 * What the plans section says the moment Pro arrives in this browser: after a
 * checkout, a restored Pro key or a redeemed pass. The restore and redeem
 * forms unmount as soon as Pro is stored, so without this a singer saw their
 * input vanish and sales copy take its place.
 */
export function WelcomePanel({
  showBooks = true,
  how,
  proKey,
  email = null,
  periodEnd,
  lifetime = false,
}: {
  /** The dedicated book page already presents the download and library link. */
  showBooks?: boolean;
  how: Welcome;
  proKey: string | null;
  /** The buyer's email, when the entitlement carries one: the key's mailto goes to it. */
  email?: string | null;
  /** The pass's end date, already formatted for reading. */
  periodEnd: string | null;
  /** A lifetime buyer's library never ends, so it is not told "after your membership ends". */
  lifetime?: boolean;
}) {
  const panel = useRef<HTMLDivElement>(null);
  // The button that unlocked Pro unmounts with its form, which drops keyboard
  // and screen-reader focus to the top of the document. Hand it to the
  // confirmation instead; revealPlans does the scrolling.
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div
      ref={panel}
      role="status"
      tabIndex={-1}
      className="animate-fadeup mx-auto mb-10 max-w-2xl rounded-2xl border border-violet bg-panel p-6 text-center outline-none sm:p-8"
    >
      <ProChip className="mx-auto" />
      {how === "restore" ? (
        <>
          {/* Someone who already paid, on a new or cleared browser. The
              "Already have Pro?" links that bring them here sit on locked
              book and Atlas chapters, so the way back to both books comes
              first; nobody is welcomed to something they already own. */}
          <h2 className="mt-3 text-2xl sm:text-3xl">
            Pro is unlocked on this browser
          </h2>
          <p className="mx-auto mt-2 max-w-md text-mut">
            Everything Pro includes is open here now: {LIBRARY_TITLES} in
            full, the pro warmup packs, and no daily limit on guided practice.
            Keep your Pro key for the next browser.
          </p>
          {showBooks && <MemberBooks lifetime={lifetime} />}
          {/* The key the singer just pasted, so it can follow the books. */}
          {proKey && <ProKeyRow proKey={proKey} email={email} />}
        </>
      ) : (
        <>
          <h2 className="mt-3 text-2xl sm:text-3xl">
            {how === "pass"
              ? "Your 30-day pass is on"
              : "Welcome to Suede Pro"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-mut">
            {how === "pass"
              ? `Every Pro feature is open in this browser${periodEnd ? ` until ${periodEnd}` : " for 30 days"}, and the pass ends by itself. `
              : ""}
            The coach&apos;s full plan starts with your next session. Sing
            one warmup and watch your per-note chart fill in.
          </p>
          {/* A new key, and the line telling the buyer to save it, come
              before the next-step buttons. Below them, on a 375x667 phone,
              the save line sat under the tab bar while "Sing your first pro
              warmup" led away from the only credential for the purchase. */}
          {proKey && <ProKeyRow proKey={proKey} email={email} />}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <LinkButton href={PRO_PACKS_HREF} variant="violet" size="md">
              Sing your first pro warmup
            </LinkButton>
            <LinkButton href="/progress" variant="outline" size="md">
              See your dashboard
            </LinkButton>
          </div>
          {showBooks && <MemberBooks lifetime={lifetime} />}
        </>
      )}
    </div>
  );
}

/**
 * Whether /pro offers lifetime Pro to a subscriber whose plan is set to end.
 * That subscription never charges again, so lifetime on top of it is safe,
 * and without the offer the only way to it was to let Pro lapse and meet the
 * free cap first. But `cancelAtPeriodEnd` is a cached reading, re-checked
 * every 12 hours (lib/pro.ts revalidatePro), and a subscriber who resumed in
 * Stripe's portal and closed that tab still reads as ending: sold lifetime
 * then, they would pay twice, and the purchase drops the subscription id the
 * in-app "Manage or cancel" needs. So the offer waits for a check against
 * Stripe that finished on this visit (started at `checkedFrom`) to say the
 * plan is still active and still ending. A failed check (offline, a Stripe
 * hiccup) leaves `lastVerified` older than that, and no offer.
 */
export function offersLifetimeBeforeLapse(
  pro: Pick<ProState, "active" | "plan" | "status" | "cancelAtPeriodEnd" | "lastVerified">,
  checkedFrom: number | null,
): boolean {
  return (
    pro.active &&
    pro.status === "active" &&
    (pro.plan === "monthly" || pro.plan === "annual") &&
    pro.cancelAtPeriodEnd &&
    checkedFrom !== null &&
    pro.lastVerified !== null &&
    Date.parse(pro.lastVerified) >= checkedFrom
  );
}

/**
 * Runs the check offersLifetimeBeforeLapse waits for, and reports when it
 * started once it has finished (`onChecked`). Back from Stripe's portal by the
 * browser's back button, /pro can come out of the back/forward cache with the
 * offer still showing from a check made before the portal visit, where the
 * plan may since have been resumed. So a restored page withdraws the offer
 * (`onChecked(null)`) and checks again; an older check that settles after
 * that is ignored. Returns the cleanup.
 */
export function checkEndingPlan(
  revalidate: () => Promise<void>,
  onChecked: (checkedFrom: number | null) => void,
  page: Pick<EventTarget, "addEventListener" | "removeEventListener">,
  now: () => number = Date.now,
): () => void {
  let live = true;
  let latest = 0;
  const check = () => {
    const mine = ++latest;
    const startedAt = now();
    void revalidate().then(() => {
      if (live && mine === latest) onChecked(startedAt);
    });
  };
  const onShow = (event: Event) => {
    if (!(event as PageTransitionEvent).persisted) return;
    onChecked(null);
    check();
  };
  check();
  page.addEventListener("pageshow", onShow);
  return () => {
    live = false;
    page.removeEventListener("pageshow", onShow);
  };
}

export function ProClient({
  pack,
  book,
  initialMonthlyOpen = false,
}: {
  /** The showcase's pro pack card, rendered on the server (app/pro/page.tsx). */
  pack?: ReactNode;
  /** A title-specific landing page uses the same purchase and restore controls. */
  book?: { details: ReactNode; download: ReactNode; practice: ReactNode };
  initialMonthlyOpen?: boolean;
}) {
  const pro = useProState();
  const monthlyOpen = useMonthlySignupOpen(initialMonthlyOpen);
  const faq = getProFaq(monthlyOpen);
  const buyAnswers = BUY_ANSWER_IDS.flatMap((id) => faq.filter((item) => item.id === id));
  const laterAnswers = faq.filter((item) => !BUY_ANSWER_IDS.includes(item.id));
  const ownerAnswers = OWNER_ANSWER_IDS.flatMap((id) => faq.filter((item) => item.id === id));
  const [welcome, setWelcome] = useState<Welcome | null>(null);
  const justUpgraded = welcome !== null;
  const [checkout, setCheckout] = useState<Task | { kind: "checking-started" }>({ kind: "idle" });
  // Event replay can deliver a click before the first recovery effect runs.
  const landingReady = useRef(false);
  const landingRead = useRef(false);
  const checkingSession = useRef<string | null>(null);
  const confirming = checkout.kind === "working" || checkout.kind === "checking-started";
  const [portal, setPortal] = useState<Task>({ kind: "idle" });
  // A note about the address /pro opened with that confirms nothing: a
  // cancelled checkout, or a success address without a usable session id.
  const [returnNote, setReturnNote] = useState<"cancelled" | "unreferenced" | null>(null);
  // Opened at #restore with Pro already on in this browser (see below).
  const [alreadyUnlocked, setAlreadyUnlocked] = useState(false);
  // Between the buy tap and Stripe's page. Kept apart from `checkout`, whose
  // "working" state means a payment is being confirmed: before a card has
  // been entered, nobody should read that a payment is being confirmed.
  const [openingPlan, setOpeningPlan] = useState<CheckoutPlan | null>(null);
  const opening = openingPlan !== null;
  // Which buy button was pressed, so a failed start is answered beside the
  // button that failed rather than beside every buy button on the page.
  const [buySpot, setBuySpot] = useState<BuySpot>("card");
  const [attemptedPlan, setAttemptedPlan] = useState<CheckoutPlan | null>(null);
  // Names the #buy card, which takes focus when a buy link jumps to it.
  const buyHeadingId = useId();

  // A 30-day pass is a trialing subscription that ends on its own (see
  // app/api/redeem). It is not a plan with renewals or anything to cancel,
  // and its holder is the free singer most ready to keep Pro for life.
  const onPass = pro.active && pro.status === "trialing";
  const subscriptionPlan =
    !onPass && (pro.plan === "monthly" || pro.plan === "annual");
  // A subscription set to end, as last cached. The lifetime offer waits for
  // the fresh check below (offersLifetimeBeforeLapse). Not while a purchase
  // is being confirmed: on the return from buying lifetime, that check asks
  // about the old subscription, and its offer would flash a second $79 button
  // under the confirmation. A reply that lands after the purchase is dropped
  // anyway (lib/pro.ts revalidatePro).
  const endingAsCached =
    pro.active && subscriptionPlan && pro.cancelAtPeriodEnd && !confirming;
  const [endingCheckedFrom, setEndingCheckedFrom] = useState<number | null>(null);
  useEffect(() => {
    if (!endingAsCached) return;
    return checkEndingPlan(
      () => revalidatePro({ force: true }),
      setEndingCheckedFrom,
      window,
    );
  }, [endingAsCached]);
  const lapsing = offersLifetimeBeforeLapse(pro, endingCheckedFrom);
  // A subscriber whose plan is ending is only known after the forced recheck,
  // which can land after the cancelled return's first scroll: their note and
  // buy button then move into the card, so bring them into view again.
  useEffect(() => {
    if (returnNote === "cancelled" && lapsing) revealBuy();
  }, [returnNote, lapsing]);
  const showPurchaseOptions = !pro.active || onPass || lapsing;
  // Someone was charged and confirmation failed. Until that is sorted, the
  // page must not offer them a second $79 button under "your payment went
  // through".
  const paidButUnconfirmed = checkout.kind === "error" && Boolean(checkout.ref);
  const showMonthly = monthlyOpen && (!pro.active || onPass) && !paidButUnconfirmed;
  const periodEnd = longDate(pro.currentPeriodEnd);
  // Whether the showcase's charts are drawing this visitor's own record: the
  // hero's jump link promises "your own voice" only when they are.
  const ownVoice = useOwnVoice(pro.active);
  const showsOwnVoice = ownVoice.tallies !== null || ownVoice.history !== null;

  const checkStarted = useCallback(async (sessionId: string) => {
    if (checkingSession.current === sessionId) return;
    checkingSession.current = sessionId;
    landingReady.current = false;
    setCheckout({ kind: "checking-started" });
    const result = await resolveStartedCheckout(sessionId);
    if (checkingSession.current !== sessionId) return;
    checkingSession.current = null;
    if (result === "processing" || result === "unverified") {
      setCheckout({
        kind: "error",
        message: result === "processing"
          ? "Your earlier payment is still pending. Reload this page to check again."
          : "We couldn't check your earlier payment. Check your connection and reload this page to try again.",
        ref: sessionId,
      });
      revealPlans();
      return;
    }
    landingReady.current = true;
    setCheckout({ kind: "idle" });
    if (result === "active") {
      setWelcome("purchase");
      revealPlans();
    }
  }, []);

  // Stripe returns to /pro?checkout=success&session_id=… — confirm the
  // session with the API, then strip the query so a refresh stays clean.
  //
  // The id is parked in storage before the query is stripped, and a parked one
  // resumes on the next load. Confirmation is the step between "charged" and
  // "has Pro", and it used to get exactly one attempt against an id that no
  // longer existed anywhere once it failed. Where the browser will not store
  // it (site data blocked), the address is the only copy, so it stays in the
  // address bar until Stripe's answer makes it useless: a reload then really
  // retries, and a confirmed purchase, which that browser cannot store either,
  // confirms again rather than coming back as a $79 button.
  useEffect(() => {
    // A return consumes URL markers. Effect replay must use its original
    // result instead of opening another confirmation against the parked id.
    if (landingRead.current) return;
    landingRead.current = true;
    const landing = readCheckoutLanding(
      window.location.search,
      pendingCheckout(),
      startedCheckout(),
    );
    const clearAddress = () => window.history.replaceState({}, "", "/pro");
    landingReady.current = landing.kind !== "started" && landing.kind !== "confirm";
    // Back from the Stripe billing portal: a cancellation or a card update
    // just changed the subscription, so re-check now rather than within the
    // usual 12-hour window. useProState re-renders the plan line from it.
    if (landing.kind === "portal") {
      clearAddress();
      void revalidatePro({ force: true });
      return;
    }

    // Stripe returns to the top of the page, where the hero's buttons lead
    // away, while every message about the purchase renders in the plans
    // section several screens down: revealPlans at each of those moments.
    if (landing.kind === "started") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the earlier checkout is only known from browser storage after hydration
      void checkStarted(landing.sessionId);
      return;
    }

    if (landing.kind !== "confirm") {
      if (landing.marked) clearAddress();
      // Stripe's cancel address: the buyer backed out, so the checkout this
      // browser began is over.
      if (landing.kind === "cancelled") clearStartedCheckout();
      if (landing.kind === "none") return;
      setReturnNote(landing.kind);
      if (landing.kind === "cancelled") revealBuy();
      else revealPlans();
      return;
    }

    const { sessionId } = landing;
    const parked = landing.fromUrl ? rememberPendingCheckout(sessionId) : true;
    if (landing.marked && parked) clearAddress();
    setCheckout({ kind: "working" });
    revealPlans();
    confirmCheckout(sessionId)
      .then((state) => {
        if (state.active) {
          landingReady.current = true;
          setCheckout({ kind: "idle" });
          setWelcome("purchase");
          revealPlans();
          return;
        }
        if (isCheckoutPending(state.status)) {
          // The card is still being processed: not a refusal, not yet a
          // purchase. The id stays parked, and the note says what a reload
          // does, the same as for a check Stripe could not answer.
          setCheckout({
            kind: "error",
            message: "Stripe hasn't confirmed your payment yet. Reload this page and we'll try again." +
              (parked ? "" : " This browser isn't saving site data. Keep the checkout reference below."),
            ref: sessionId,
          });
          revealPlans();
          return;
        }
        // Stripe answered, and the answer wasn't "active". For a card
        // Checkout that came back to the success URL that is definitive (a
        // refund, a dispute, a mismatch or a bogus id), so a reload will not
        // change it; say so, and hand over something support can act on.
        clearPendingCheckout();
        if (landing.marked) clearAddress();
        setCheckout({
          kind: "error",
          message:
            `Stripe doesn't show a completed Pro purchase for this checkout, so reloading won't change it. If you were charged, please don't buy again: email ${SUPPORT_EMAIL} with this reference and we'll sort it out.`,
          ref: sessionId,
        });
        revealPlans();
      })
      .catch((error: unknown) => {
        // A refused id is unparked by confirmCheckout and leaves the address
        // too. Anything else keeps the parked id (or the address), so
        // "reload" really retries.
        const failure = confirmFailureMessage(error, parked);
        if (failure.definitive && landing.marked) clearAddress();
        setCheckout({ kind: "error", message: failure.message, ref: sessionId });
        revealPlans();
      });
  }, [checkStarted]);

  // "Already have Pro?" links and the emailed Pro key land on /pro#restore.
  // The prerendered page holds the free unlock form there, so the browser
  // jumps to it, and hydration takes it away from someone whose Pro is
  // already on in this browser: they were left mid-page under the plans with
  // nothing about restoring. Say so where the plans begin, and go there. Read
  // from the store directly, not the render's `pro`, so it answers for how
  // the page was reached rather than for a key restored on it.
  useEffect(() => {
    const land = () => {
      if (window.location.hash !== "#restore" || !getProState().active) return;
      setAlreadyUnlocked(true);
      revealPlans();
    };
    land();
    window.addEventListener("hashchange", land);
    return () => window.removeEventListener("hashchange", land);
  }, []);

  // Back from Stripe's page via the browser's back button, the page can come
  // out of the back/forward cache with the button still reading "Opening
  // Stripe…" and disabled.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setOpeningPlan(null);
      const sessionId = startedCheckout();
      if (sessionId) void checkStarted(sessionId);
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [checkStarted]);

  // The buy buttons stay focusable while busy (aria-disabled, not disabled):
  // a disabled button drops focus to the page, so after a failed start the
  // next Tab skipped the retry. The press is ignored here instead.
  const buyBusy = opening || confirming;
  const goPro = useCallback(async (from: BuySpot, plan: CheckoutPlan) => {
    if (buyBusy || !landingReady.current) return;
    setBuySpot(from);
    setAttemptedPlan(plan);
    if (plan === "monthly" && !isPlanOnSale("monthly")) {
      setCheckout({ kind: "error", message: "Monthly signups have closed. No checkout was started." });
      return;
    }
    setOpeningPlan(plan);
    setCheckout({ kind: "idle" });
    setReturnNote(null);
    try {
      await startCheckout(plan);
    } catch (error) {
      setOpeningPlan(null);
      setCheckout({
        kind: "error",
        message: messageOf(error, "Could not start checkout."),
      });
    }
  }, [buyBusy]);

  // A start failure belongs to the button that opened checkout. Keep the
  // error visible if enrollment closed while Stripe was responding.
  const monthlyCardError = showMonthly && attemptedPlan === "monthly";
  const cardError = checkout.kind === "error" && !checkout.ref && buySpot === "card" ? (
    <p role="alert" className="mt-3 rounded-lg border border-rec/40 bg-rec/10 px-3 py-2 text-center text-sm text-rec">
      {checkout.message}
    </p>
  ) : null;

  function monthlyButton(spot: BuySpot) {
    if (!showMonthly) return null;
    return (
      <Button
        variant="violet"
        size={spot === "card" ? "md" : "lg"}
        className={spot === "card" ? "w-full" : "max-sm:w-full"}
        onClick={() => goPro(spot, "monthly")}
        aria-disabled={buyBusy || undefined}
        {...BUY_ANCHOR}
      >
        {openingPlan === "monthly" && buySpot === spot ? "Opening Stripe…" : monthlyLabel}
      </Button>
    );
  }

  /**
   * The buy button and what sits under it, for a free singer, a pass holder
   * and a subscriber whose plan is set to end alike.
   */
  const buyControls = (label: string) => (
    <>
      {paidButUnconfirmed ? (
        <p
          role="alert"
          className="rounded-lg border border-rec/40 bg-rec/10 px-3 py-2 text-center text-sm text-rec"
        >
          A payment from this browser hasn&apos;t been confirmed yet. If you
          were charged, don&apos;t buy again: follow the note above, or
          email {SUPPORT_EMAIL} with its reference.
        </p>
      ) : (
        <Button
          variant={showMonthly ? "outline" : "violet"}
          size="md"
          className="w-full"
          onClick={() => goPro("card", "lifetime")}
          aria-disabled={buyBusy || undefined}
          {...BUY_ANCHOR}
        >
          {openingPlan === "lifetime" && buySpot === "card"
            ? "Opening Stripe…"
            : checkout.kind === "working"
              ? "Confirming payment…"
              : label}
        </Button>
      )}
      {!monthlyCardError && cardError}
      {/* The questions a buyer still has at the button, answered once here:
          when Pro opens, where, and what if it is not right for them. Suede's
          published refund policy sits beside every lifetime button (a free
          singer, a pass holder and a subscriber whose plan is ending all buy
          here); the FAQ under the card says how to ask. */}
      <p className="mt-4 text-sm text-mut">
        {!pro.active && (
          <>
            Pro opens here the moment you pay, and your Pro key opens it in a
            browser on your phone or another computer. Recordings never leave
            your device.{" "}
          </>
        )}
        Not right for you? Suede&apos;s{" "}
        <MoneyBackLink /> gives a full refund.
      </p>
      <p className="mt-3 flex items-center gap-2 text-sm font-medium text-cool">
        <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <rect x="3" y="8" width="14" height="10" rx="2" />
          <path d="M6 8V6a4 4 0 0 1 8 0v2M10 12v3" />
        </svg>
        Secure checkout by Stripe.
      </p>
      {pro.active ? (
        <p className="mt-2 text-sm text-mut">Your Pro key unlocks other browsers.</p>
      ) : (
        // A plain <a>, not next/link: the hash jump scrolls to the form and
        // RestorePanel's hashchange listener opens it. The click opens it
        // too, for when the address already ends in #restore and no
        // hashchange fires, and keeps the history entry (jumpInPage).
        <a
          href="#restore"
          onClick={openRestore}
          className="inline-flex min-h-11 items-center text-sm text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
        >
          Already have Pro? Restore access with your key
        </a>
      )}
    </>
  );

  // A restored key or a redeemed pass unlocks Pro without leaving the page,
  // and the form that did it unmounts at that moment. Answer it with the same
  // welcome a checkout gets, worded for how Pro arrived.
  const unlockedBy = useCallback((how: Welcome) => {
    setWelcome(how);
    revealPlans();
  }, []);

  const manageBilling = useCallback(async () => {
    setPortal({ kind: "working" });
    try {
      await openBillingPortal();
    } catch (error) {
      setPortal({
        kind: "error",
        message: messageOf(error, "Could not open the billing portal."),
      });
    }
  }, []);

  const introduction = book ? null : (
    <>
      {/* 1 — Hero */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-10 pt-10 sm:px-6 sm:pb-14 sm:pt-14">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-12">
          <div className="animate-fadeup">
            <SectionLabel className="mb-4">
              Suede Pro · Early Access
            </SectionLabel>
            {pro.active ? (
              <>
                <h1 className="text-4xl sm:text-5xl">Pro is on.</h1>
                <p className="mt-4 max-w-xl text-lg text-mut">
                  Your coach report now adds per-note accuracy, your range
                  charted over months, and every step of tomorrow&apos;s plan.
                  {/* A pass holder has paid nothing, so is not thanked for paying. */}
                  {onPass
                    ? " Your pass ends on its own; lifetime Pro is below if you want to keep it."
                    : " Thanks for keeping the free studio free."}
                </p>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <LinkButton href="/progress" variant="violet" size="lg">
                    Open your coach report
                  </LinkButton>
                  <LinkButton href={PRO_PACKS_HREF} variant="outline" size="lg">
                    Start a pro warmup
                  </LinkButton>
                </div>
                {subscriptionPlan && pro.status === "past_due" && (
                  <p className="mt-5 max-w-xl rounded-xl border border-rec/40 bg-rec/10 px-3 py-2 text-sm text-rec">
                    Your last payment didn&apos;t go through. Pro stays on
                    while Stripe retries. Update your card to keep it.
                  </p>
                )}
                {subscriptionPlan && pro.cancelAtPeriodEnd && periodEnd && (
                  <p className="mt-5 max-w-xl rounded-xl border border-line2 bg-panel2/60 px-3 py-2 text-sm text-mut">
                    Pro is set to end on {periodEnd}. You keep everything you
                    earned when it does.
                    {/* No lifetime pointer here: the offer waits for a forced
                        Stripe check, and a sentence added after it returned
                        grew the hero after load. The plans card and the final
                        call to action carry it once that check says so. */}
                  </p>
                )}
                <p className="mt-6 font-mono text-xs uppercase tracking-[0.14em] text-dim">
                  {onPass
                    ? "30-day pass"
                    : pro.plan === "lifetime"
                      ? "Lifetime access"
                      : pro.plan === "annual"
                        ? "Annual plan"
                        : "Monthly plan"}
                  {onPass && periodEnd && (
                    <>
                      <span className="mx-2 text-line2">·</span>
                      Ends {periodEnd}
                    </>
                  )}
                  {subscriptionPlan && periodEnd && (
                    <>
                      <span className="mx-2 text-line2">·</span>
                      {pro.cancelAtPeriodEnd ? "Ends" : "Renews"} {periodEnd}
                    </>
                  )}
                  <span className="mx-2 text-line2">·</span>Voice stays on
                  device
                </p>
              </>
            ) : (
              <>
                {/* Leads with the page's head term, "online vocal coach"
                    (lib/keywords.ts, first on /pro), as the title and
                    description do, then the two things Pro answers: per-note
                    accuracy and the full daily plan. */}
                <h1 className="text-4xl sm:text-5xl">
                  Online vocal coach:{" "}
                  <br />
                  know which note to fix and what to sing next.
                </h1>
                {/* On a phone the buttons come straight after the headline;
                    nothing in the paragraph is focusable, so tab order holds. */}
                <div className="flex flex-col">
                  {/* Phones only: the buttons come straight after the
                      headline there (the paragraph below drops under them),
                      so PHONE_LEDE says what Pro is before the price does.
                      Each clause is in the "included" answer and the plan
                      table (lib/pro-shared.ts, lib/pro.ts PLAN_ROWS). */}
                  <p className="mt-4 max-w-xl text-base text-mut sm:hidden">
                    {PHONE_LEDE}
                  </p>
                  {/* "Charts", never "keeps": free stores the same record; Pro is
                      the view across it. Free already draws the weekly score
                      trend and shows the first two coach steps
                      (components/progress/coach.tsx), so neither is sold here as
                      Pro's. Only the range is charted over months; the per-note
                      chart is one tally with no time axis. */}
                  {/* From sm up only: on a phone PHONE_LEDE above already says
                      what Pro is, and this said it a second time under the
                      buttons (fleet pass 6). */}
                  <p className="order-2 mt-5 hidden max-w-xl text-lg text-mut sm:order-1 sm:mt-4 sm:block">
                    Pro shows your accuracy note by note and lays out the
                    coach&apos;s full daily plan. Pro charts your range over
                    months and removes the {FREE_DAILY_MINUTES}-minute daily
                    limit on guided practice. Free scores every session, charts
                    your weekly trend and plans the first two steps of each day.
                    Every Pro plan includes{" "}
                    <a href="#library" onClick={jumpInPage} className="text-violet-ink underline underline-offset-4">
                      {LIBRARY_TITLES}
                    </a>{" "}
                    you can download and keep.
                  </p>
                  <div className="order-1 mt-5 flex flex-wrap items-center gap-3 max-sm:justify-center sm:order-2 sm:mt-7">
                    {/* The priced button buys: it opens Stripe, as the card's does.
                        While a charge awaits confirmation it only jumps to the
                        card, which explains what to do. */}
                    {monthlyButton("hero")}
                    {!paidButUnconfirmed ? (
                      <Button
                        variant={showMonthly ? "outline" : "violet"}
                        size="lg"
                        className="max-sm:w-full"
                        onClick={() => goPro("hero", "lifetime")}
                        aria-disabled={buyBusy || undefined}
                        {...BUY_ANCHOR}
                      >
                        {openingPlan === "lifetime" && buySpot === "hero"
                          ? "Opening Stripe…"
                          : `Get lifetime Pro: ${lifetimePrice} once`}
                      </Button>
                    ) : (
                      // A plain anchor: see jumpInPage.
                      <LinkButton
                        href="#buy"
                        fullLoad
                        onClick={jumpInPage}
                        variant="violet"
                        size="lg"
                      >
                        See the plan
                      </LinkButton>
                    )}
                    <Link
                      href="/studio"
                      className="inline-flex min-h-11 items-center text-sm text-mut underline decoration-line2 underline-offset-4 hover:text-ink"
                    >
                      or keep practicing free
                    </Link>
                  </div>
                  {/* Before the deadline: what happens if Pro is wrong for
                      them comes ahead of when the offer ends. */}
                  <p className="order-1 mt-3 text-pretty text-sm text-ink sm:order-2">
                    Not right for you? Suede&apos;s <MoneyBackLink /> gives a full refund.
                  </p>
                  {showMonthly && <p className="order-1 mt-1.5 text-pretty text-sm text-mut sm:order-2">{monthlyTerms}</p>}
                  {checkout.kind === "error" && !checkout.ref && buySpot === "hero" && (
                    <p
                      role="alert"
                      className="order-1 mt-3 max-w-xl rounded-lg border border-rec/40 bg-rec/10 px-3 py-2 text-sm text-rec sm:order-2"
                    >
                      {checkout.message}
                    </p>
                  )}
                  {/* To the demonstration, in words that are true of what it
                      shows this visitor: their own record, or a sample. A
                      plain anchor (see jumpInPage). */}
                  <p className="order-1 mt-1 sm:order-2">
                    <a
                      href={`#${PRO_SHOWCASE_ANCHOR}`}
                      onClick={jumpInPage}
                      className="inline-flex min-h-11 items-center text-sm text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
                    >
                      {showsOwnVoice
                        ? "See it on your own voice"
                        : "See Pro on a sample voice"}
                    </a>
                  </p>
                </div>
              </>
            )}
          </div>
          <div className="animate-fadeup">
            <ProVisual />
          </div>
        </div>
      </section>

      {/* 2 — What Pro adds, shown: the charts on the visitor's own record or
              a labelled sample, and the take overlay. The pack card and the
              books are drawn under the buy card, in the unlock stack. */}
      <ProShowcase
        owned={pro.active}
        own={ownVoice}
        cta={
          // An owner is sold nothing: the way on to the charts. A free
          // visitor gets no button here; the card is the next thing down.
          pro.active ? (
            <LinkButton href="/progress" variant="outline" size="lg">
              Open your coach report
            </LinkButton>
          ) : undefined
        }
      />
    </>
  );

  const QuestionsHeading = book ? "h2" : "h3";
  const plans = (
      <section id="plans" className="scroll-mt-20 border-t border-line bg-panel/40">
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          {welcome ? (
            <WelcomePanel showBooks={!book} how={welcome} proKey={pro.proKey} email={pro.email} periodEnd={periodEnd} lifetime={pro.plan === "lifetime"} />
          ) : !book && (
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <SectionLabel hairline className="mb-4">Pricing</SectionLabel>
                <h2 className="max-w-2xl text-2xl sm:text-3xl">
                  {pro.active ? "Your Pro membership" : monthlyOpen ? "Monthly or lifetime Pro" : "One plan, for life."}
                </h2>
                {!pro.active && (
                  <p className="mt-3 max-w-xl text-mut">
                    {monthlyOpen
                      ? "Monthly and lifetime Pro both include The Measured Voice and The Voice Atlas. Start the 12-week plan, explore your favorite singers and take home all three practice workbooks."
                      : "New monthly signups are closed. Lifetime access is available."}
                  </p>
                )}
              </div>
            </div>
          )}

          {confirming && !justUpgraded && (
            <p role="status" className="mx-auto mt-8 max-w-2xl rounded-xl border border-violet/40 bg-panel px-4 py-3 text-center text-sm text-mut">
              {checkout.kind === "checking-started" ? "Checking your earlier checkout…" : "Confirming your payment with Stripe…"}
            </p>
          )}
          {checkout.kind === "error" && checkout.ref && (
            <div role="alert" className="mx-auto mt-8 max-w-2xl rounded-xl border border-rec/40 bg-rec/10 px-4 py-3 text-center text-sm text-rec">
              <p>{checkout.message}</p>
              <p className="mt-2 break-all font-mono text-xs">{checkout.ref}</p>
            </div>
          )}
          {returnNote === "cancelled" && !(onPass || lapsing) && (
            <p id="checkout-cancelled" role="status" className="mx-auto mt-5 max-w-2xl rounded-xl border border-line2 bg-panel px-4 py-3 text-center text-sm text-mut">
              {pro.active
                ? "Checkout cancelled. Nothing was charged, and your Pro access is unchanged."
                : "Checkout cancelled. Nothing was charged, and the free studio is exactly where you left it."}
            </p>
          )}
          {/* A success address with no usable session id: nothing to confirm,
              and no claim either way about a charge. */}
          {returnNote === "unreferenced" && (
            <p
              role="status"
              className="mx-auto mt-8 max-w-2xl rounded-xl border border-line2 bg-panel px-4 py-3 text-center text-sm text-mut"
            >
              This link doesn&apos;t carry a checkout reference we can
              check, so there&apos;s nothing to confirm here. If you were
              charged, please don&apos;t buy again: email {SUPPORT_EMAIL} with
              your Stripe receipt and we&apos;ll sort it out.
            </p>
          )}
          {alreadyUnlocked && pro.active && !justUpgraded && (
            <p
              role="status"
              className="mx-auto mt-8 max-w-2xl rounded-xl border border-violet/40 bg-panel px-4 py-3 text-center text-sm text-mut"
            >
              Pro is already unlocked in this browser, so there&apos;s nothing
              to restore here.
              {pro.proKey &&
                " Your Pro key, on the card below, unlocks it in another browser."}
            </p>
          )}

          <div className={book
            ? "mx-auto grid max-w-5xl items-start gap-8 md:grid-cols-2 md:gap-14"
            : "mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-2"}>
            {book && (
              <article>
                {book.details}
                {pro.active && <div className="mt-5">{book.download}</div>}
              </article>
            )}
            <div
              id="buy"
              tabIndex={-1}
              role="group"
              aria-labelledby={buyHeadingId}
              className="relative flex flex-col overflow-hidden rounded-2xl outline-none border border-violet bg-panel bg-[radial-gradient(460px_200px_at_50%_-10%,color-mix(in_oklab,var(--color-violet)_16%,transparent),transparent_62%)] px-5 py-5 ring-1 ring-violet/30 sm:px-8 sm:py-7"
            >
              <span id={buyHeadingId} className="sr-only">
                {pro.active
                  ? "Your Suede Pro access"
                  : monthlyOpen ? "Suede Pro plans" : "Suede Pro lifetime"}
              </span>
              <span className="mb-4 inline-flex w-fit items-center rounded bg-violet-ink px-2 py-1 font-mono text-label font-semibold uppercase tracking-[0.14em] text-white">
                {pro.active ? "Your Pro access" : "Suede Pro · Early Access"}
              </span>
              {pro.active ? (
                <>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-mono text-4xl text-violet-ink sm:text-5xl">
                      {onPass
                        ? "Pass"
                        : pro.plan === "lifetime"
                          ? "Lifetime"
                          : pro.plan === "annual"
                            ? "Annual"
                            : "Monthly"}
                    </span>
                    <span className="text-sm text-mut">your plan</span>
                  </div>
                  <p className="mt-1.5 text-sm text-mut">
                    {onPass
                      ? showMonthly
                        ? "Free for 30 days. If you want to keep Pro, choose a membership below."
                        : "Free for 30 days, with nothing to cancel. Keep Pro for life below."
                      : pro.plan === "lifetime"
                        ? "No subscription. No renewal. Yours for life."
                        : "Manage or cancel it below."}
                  </p>
                  {!welcome && !book && <MemberBooks lifetime={pro.plan === "lifetime"} />}
                </>
              ) : (
                <div id="monthly" className="scroll-mt-24">
                  {/* Two offers drawn alike: name, price, terms, button. From
                      January 1 only the second is here. */}
                  {showMonthly && (
                    <div className="mb-6 border-b border-line pb-6">
                      <PlanPrice name="Monthly" price={monthlyPrice} per="a month" />
                      <p className="mt-2 text-sm text-mut">{monthlyTerms}</p>
                      <div className="mt-4">
                        {monthlyButton("card")}
                        {monthlyCardError && cardError}
                      </div>
                    </div>
                  )}
                  <PlanPrice name="Lifetime" price={lifetimePrice} per="one time" />
                  <p className="mt-2 text-sm text-mut">One payment. Lifetime Pro. No renewal.</p>
                  {/* Only beside the monthly price it compares against; it
                      leaves with the monthly offer on January 1. */}
                  {showMonthly && lifetimeComparison && (
                    <p className="mt-1 text-sm text-mut">{lifetimeComparison}</p>
                  )}
                  {/* The button sits under the price and above the list: every
                      priced ask on the site lands on this card, and with the
                      bullets first the button sat below a phone's fold. */}
                  <div className="mt-4">
                    {buyControls(`Get lifetime Pro: ${lifetimePrice} once`)}
                  </div>
                </div>
              )}
              <p className="mt-6 text-sm text-mut">
                Everything in Free, plus:
              </p>
              <ul className="mt-5 space-y-2.5">
                {PRO_CARD_POINTS.map((point) => (
                  <PlanPoint key={point} gold>
                    {point}
                  </PlanPoint>
                ))}
              </ul>
              {pro.active && (
                <div className="mt-auto pt-6">
                  <div className="flex flex-col gap-2">
                    <div className="flex w-full items-center justify-center gap-2 rounded-full bg-violet-ink px-5 py-2.5 font-mono text-sm font-semibold text-white">
                      {pro.status === "trialing"
                        ? "✓ Active: free pass"
                        : `✓ Active: ${
                            pro.plan === "lifetime"
                              ? "lifetime"
                              : pro.plan === "annual"
                                ? "annual"
                                : "monthly"
                          }`}
                    </div>
                    {pro.status === "trialing" && periodEnd && (
                      <p className="text-center text-xs text-dim">
                        Runs through {periodEnd}, then ends on its own.
                      </p>
                    )}
                    {(onPass || lapsing) && (
                      <div id="buy-keep" className="mt-2">
                        {/* Beside the button their cancelled return lands on,
                            so the note is on screen and announced. */}
                        {returnNote === "cancelled" && (
                          <p
                            role="status"
                            className="mb-3 rounded-lg border border-line2 bg-panel px-3 py-2 text-center text-sm text-mut"
                          >
                            Checkout cancelled. Nothing was charged, and your Pro access is unchanged.
                          </p>
                        )}
                        {showMonthly && (
                          <div id="monthly" className="mb-4 scroll-mt-24">
                            <p className="mb-2 text-sm text-mut">
                              If you subscribe during your free pass, billing starts now. {monthlyTerms}
                            </p>
                            {monthlyButton("card")}
                            {monthlyCardError && cardError}
                          </div>
                        )}
                        {buyControls(`Keep Pro for life: ${lifetimePrice} once`)}
                      </div>
                    )}
                    {subscriptionPlan && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={manageBilling}
                          disabled={portal.kind === "working"}
                        >
                          {portal.kind === "working"
                            ? "Opening Stripe…"
                            : "Manage or cancel"}
                        </Button>
                        {/* A renewing subscriber's way to lifetime, which
                            otherwise appears only once the plan is set to
                            end and a fresh check says so
                            (offersLifetimeBeforeLapse): that offer needs an
                            active status, so not while a payment is failing. */}
                        {pro.status === "active" && !pro.cancelAtPeriodEnd && (
                          <p className="text-center text-xs text-dim">
                            Prefer lifetime? Set your plan to end in Manage or
                            cancel, then come back to this page. Lifetime Pro
                            is {lifetimePrice} once, and your {pro.plan === "annual" ? "annual" : "monthly"} plan
                            won&apos;t charge again.
                          </p>
                        )}
                        {portal.kind === "error" && (
                          <p role="alert" className="text-center text-xs text-rec">
                            {portal.message}
                          </p>
                        )}
                      </>
                    )}
                    {pro.proKey && !justUpgraded && (
                      <ProKeyRow proKey={pro.proKey} email={pro.email} />
                    )}
                  </div>
                </div>
              )}
            </div>

            {!book && (
              <div className="flex flex-col self-start rounded-2xl border border-line bg-panel p-6 sm:p-7">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-mut">
                  Free
                </span>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="tabular font-mono text-3xl text-mut">$0</span>
                  <span className="text-sm text-mut">the whole studio</span>
                </div>
                <p className="mt-2 text-sm text-mut">
                  Every practice room, open right now.
                </p>
                <ul className="mt-5 space-y-2.5">
                  {FREE_CARD_POINTS.map((point) => (
                    <PlanPoint key={point}>{point}</PlanPoint>
                  ))}
                </ul>
                <div className="pt-6">
                  <LinkButton
                    href="/studio"
                    variant="outline"
                    size="md"
                    className="w-full"
                  >
                    Keep practicing free
                  </LinkButton>
                </div>
              </div>
            )}
          </div>

          {/* The questions still open at the button, closed until asked for:
              open, they would push the pass and unlock forms a screen down. */}
          {!pro.active && (
            <div className="mx-auto mt-8 max-w-4xl">
              <QuestionsHeading className="text-lg">Before you pay</QuestionsHeading>
              <div className="mt-3 grid gap-3">
                {buyAnswers.map((item) => (
                  <details
                    key={item.id}
                    className="rounded-2xl border border-line bg-panel px-5 py-1"
                  >
                    <summary className="cursor-pointer py-3 text-sm text-ink">
                      {item.q}
                    </summary>
                    <p className="pb-4 text-sm text-mut">{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          )}

          {!pro.active && (
            <div className="mx-auto mt-6 grid max-w-4xl gap-3">
              <RedeemPanel onUnlocked={() => unlockedBy("pass")} />
              <RestorePanel onUnlocked={() => unlockedBy("restore")} />
            </div>
          )}
        </div>
      </section>
  );

  if (book) return <main>{plans}{book.practice}</main>;

  return (
    <main>
      {introduction}
      {plans}
      {/* 3b — What the money buys, itemised. Directly under the buy card so a
              monthly subscriber and a lifetime buyer can both answer "what do
              I actually get today?" before leaving for Checkout. */}
      <UnlockStack pack={pack} />

      {/* 4 — Free vs Pro table */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <SectionLabel hairline className="mb-4">Side by side</SectionLabel>
          <h2 className="max-w-2xl text-2xl sm:text-3xl">Exactly where free ends</h2>
          {/* One table. Below sm the shared `table-stack` rule (app/globals.css)
              stacks each row into a card, the cell's column named above it,
              so it never scrolls sideways; this used to be a second copy of
              every row in a <dl>. */}
          <div className="mt-8 w-full min-w-0 [contain:layout]">
            <div className="w-full min-w-0 [contain:layout] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-line sm:bg-panel">
              <table className="table-stack w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="px-4 py-3.5 font-normal">
                      <span className="font-mono text-label uppercase tracking-[0.1em] text-dim">
                        Feature
                      </span>
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3.5 font-mono text-[11px] uppercase tracking-[0.14em] font-normal text-mut"
                    >
                      Free
                    </th>
                    <th
                      scope="col"
                      className="bg-panel2 px-4 py-3.5 font-mono text-[11px] uppercase tracking-[0.14em] text-violet-ink"
                    >
                      Pro
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {PLAN_ROWS.map((row, i) => (
                    <tr
                      key={row.label}
                      className={
                        i < PLAN_ROWS.length - 1
                          ? "border-b border-line"
                          : undefined
                      }
                    >
                      <th
                        scope="row"
                        className="px-4 py-2.5 font-normal text-ink sm:py-3"
                      >
                        {row.label}
                      </th>
                      <td data-label="Free" className="px-4 py-2.5 text-mut sm:py-3">{row.free}</td>
                      <td data-label="Pro" className="bg-panel2/60 px-4 py-2.5 text-violet-ink sm:py-3">
                        {row.pro}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 5 — Why paid strip */}
      <section className="border-t border-line bg-panel/40">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <div className="max-w-xl">
            <h2 className="text-2xl text-ink">Pro is what keeps free free.</h2>
            <p className="mt-1 text-sm text-mut">
              One musician builds this:{" "}
              <a
                href="https://jasoncolapietro.com"
                rel="author"
                className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet"
              >
                Jason Colapietro
              </a>
              . Pro pays for it, instead of ads, trackers or selling your data.
            </p>
          </div>
        </div>
      </section>

      {/* 6 — FAQ */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
          <SectionLabel hairline className="mb-4">Fair questions</SectionLabel>
          <h2 className="max-w-2xl text-2xl sm:text-3xl">
            {pro.active ? "Your data and your devices" : "Before you decide"}
          </h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {(pro.active ? ownerAnswers : laterAnswers).map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-line bg-panel p-5 sm:p-6"
              >
                <h3 className="text-lg">{item.q}</h3>
                <p className="mt-2 text-sm text-mut">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7 — Final CTA */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 text-center sm:px-6">
          <h2 className="text-3xl sm:text-4xl">
            The studio costs nothing. Pro adds the coach&apos;s full plan.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-mut">
            The pitch meter, range test and recorder stay free, with no clock.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {monthlyButton("end")}
            {showPurchaseOptions && !paidButUnconfirmed ? (
              // The page's last word is a real buy button, not a jump back
              // up: a reader who got this far has passed the chapter lists,
              // the table and the FAQ, and the card is several screens above.
              <Button
                variant={showMonthly ? "outline" : "violet"}
                size="lg"
                className="max-sm:w-full"
                onClick={() => goPro("end", "lifetime")}
                aria-disabled={buyBusy || undefined}
                {...BUY_ANCHOR}
              >
                {openingPlan === "lifetime" && buySpot === "end"
                  ? "Opening Stripe…"
                  : onPass || lapsing
                    ? `Keep Pro for life: ${lifetimePrice} once`
                    : `Get lifetime Pro: ${lifetimePrice} once`}
              </Button>
            ) : (
              <LinkButton
                href={pro.active && !onPass && !lapsing ? "#plans" : "#buy"}
                fullLoad
                onClick={jumpInPage}
                variant="violet"
                size="lg"
              >
                {pro.active
                  ? subscriptionPlan
                    ? "Manage your plan"
                    : "Your Pro access"
                  : "Go Pro"}
              </LinkButton>
            )}
          </div>
          {checkout.kind === "error" && !checkout.ref && buySpot === "end" && (
            <p
              role="alert"
              className="mx-auto mt-4 max-w-xl rounded-lg border border-rec/40 bg-rec/10 px-3 py-2 text-sm text-rec"
            >
              {checkout.message}
            </p>
          )}
          {/* The last word before the buttons is the reassurance a reader who
              got this far is weighing: the terms of the plan beside them and
              the money-back policy. The holiday deadline is not repeated
              here: the hero, the buy card and the price answer say it. */}
          <p className="mx-auto mt-5 max-w-xl text-sm text-mut">
            {showPurchaseOptions && (
              <>
                {showMonthly
                  ? <>{onPass && "If you subscribe during your free pass, billing starts now. "}Monthly renews until you cancel</>
                  : <>One payment<span className="mx-2 text-line2">·</span>Never renews</>}
                <span className="mx-2 text-line2">·</span>
                <MoneyBackLink />
                <span className="mx-2 text-line2">·</span>
              </>
            )}
            <Link
              href="/studio"
              className="underline decoration-line2 underline-offset-4 hover:text-ink"
            >
              Back to the studio
            </Link>
          </p>
        </div>
      </section>

      {/* Only for a visitor Pro is not on for; a pass holder or a subscriber
          already has Pro and is followed by nothing. It adds no Tab stop
          (see buy-bar.tsx), so where it sits in the source moves no one. */}
      <BuyBar
        enabled={buyBarAllowed({
          purchasable: showPurchaseOptions,
          proActive: pro.active,
          paidButUnconfirmed,
          justUpgraded,
          confirming,
        })}
        label={showMonthly ? "See monthly and lifetime plans" : `Get lifetime Pro: ${lifetimePrice} once`}
        busy={buyBusy}
        error={
          checkout.kind === "error" && !checkout.ref && buySpot === "bar"
            ? checkout.message
            : null
        }
        onBuy={() => {
          if (buyBusy) return;
          if (showMonthly) {
            const card = document.getElementById("buy");
            card?.focus({ preventScroll: true });
            card?.scrollIntoView({ block: "start" });
          } else {
            void goPro("bar", "lifetime");
          }
        }}
      />
    </main>
  );
}
