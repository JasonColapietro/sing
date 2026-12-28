"use client";

import { useSyncExternalStore } from "react";
import { accountsReady } from "./accounts";
import { FREE_DAILY_MINUTES } from "./practice-limits";
import { MAX_RANGE_HISTORY, MAX_SESSIONS } from "./progress-shape";
import { proSourceFromSearch } from "./pro-source";
import {
  INACTIVE,
  type CheckoutPlan,
  type Entitlement,
  type ProPlan,
} from "./pro-shared";
import {
  ATLAS_VOICE_COUNT,
  FREE_EXERCISES,
  FREE_PROGRAM_COUNT,
  PRO_EXERCISES,
  PRO_PACK_COUNT,
  PRO_PROGRAM_COUNT,
  SINGER_COUNT,
  SONG_COUNT,
  TOTAL_CHAPTERS,
  TOTAL_WORDS,
  WORKBOOK_COUNT,
  WORKBOOK_LESSONS,
} from "./pro-inventory";

export type { CheckoutPlan, ProPlan, Entitlement };

/**
 * Suede Pro — entitlement on the client.
 *
 * Pro hangs off no account and no database (a sign-in, where accounts are
 * configured, never touches it): Stripe is the source of truth, and this store
 * is a local cache of what Stripe last said. That means it can go
 * stale (someone cancels in the portal), so `revalidatePro` re-checks on a
 * schedule, and `restorePro` recovers access on a new device or a cleared
 * browser.
 */

export interface ProState extends Entitlement {
  /** ISO timestamp of when Pro first unlocked on this device. */
  since: string | null;
  /** ISO timestamp of the last successful check against Stripe. */
  lastVerified: string | null;
}

/**
 * v2: v1 held a local-only flag from before checkout existed. Exported for
 * lib/prepaint.ts, whose test holds its restated copy to this one.
 */
export const PRO_STORAGE_KEY = "suede-sing:pro:v2";
const KEY = PRO_STORAGE_KEY;

const DEFAULT: ProState = { ...INACTIVE, since: null, lastVerified: null };

let cache: ProState | null = null;
const listeners = new Set<() => void>();
let storageBound = false;

function load(): ProState {
  if (cache) return cache;
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw
      ? { ...DEFAULT, ...(JSON.parse(raw) as Partial<ProState>) }
      : { ...DEFAULT };
  } catch {
    cache = { ...DEFAULT };
  }
  return cache;
}

function emit() {
  for (const l of listeners) l();
}

function save(next: ProState) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable — keep the in-memory state
  }
  emit();
}

export function getProState(): ProState {
  return load();
}

export function subscribePro(cb: () => void): () => void {
  if (!storageBound && typeof window !== "undefined") {
    storageBound = true;
    window.addEventListener("storage", (e) => {
      if (e.key === KEY) {
        cache = null;
        emit();
      }
    });
  }
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useProState(): ProState {
  return useSyncExternalStore(subscribePro, getProState, () => DEFAULT);
}

export function useIsPro(): boolean {
  return useProState().active;
}

const READY = () => true;
const NOT_READY = () => false;

/**
 * Whether the entitlement cache has been read on this device yet.
 *
 * Every gated page is prerendered, and there is no server-side entitlement to
 * prerender with — Pro hangs off no account or database, and the cache lives
 * in localStorage — so the static HTML always says "not Pro". Rendering the upsell
 * straight from `useIsPro()` therefore ships a sales pitch to the subscriber
 * who already paid, and flashes it away on hydration. Surfaces that would
 * assert something false in that window hold a neutral state until this flips
 * true on the client.
 *
 * Only useful for telling "not Pro" apart from "don't know yet": `useIsPro()`
 * is false in both cases, so anything that merely *adds* on Pro can keep
 * reading it directly.
 */
export function useProReady(): boolean {
  return useSyncExternalStore(subscribePro, READY, NOT_READY);
}

/* ------------------------------------------------------------------ stripe */

/**
 * What a dropped connection says. fetch() rejects with the browser's own
 * TypeError ("Failed to fetch", Safari's "Load failed"), which tells a buyer
 * neither what happened nor whether anything was charged.
 */
export const NETWORK_ERROR_MESSAGE =
  "Couldn't reach Suede Sing. Check your connection and try again.";

/** A request the server answered with an error status, which it carries. */
export class ProApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ProApiError";
    this.status = status;
  }
}

/**
 * Whether a failed request is a refusal that asking again will not change: a
 * 400, which is how /api/entitlement answers once it has read the request and
 * found no usable billing id in it (a malformed id, a body it could not read).
 *
 * Nothing else counts, because a paid buyer's parked session id is dropped on
 * this answer. A 429 is a busy shared address, a 5xx is Stripe unreachable,
 * and a dropped connection has no status. Any other 4xx (a firewall's
 * challenge, a route missing mid-deploy) comes from in front of the API, says
 * nothing about the id, and may be gone by the next visit, which is when the
 * parked id would have been tried again.
 */
export function isDefinitiveRejection(error: unknown): boolean {
  return error instanceof ProApiError && error.status === 400;
}

/**
 * How long a request may hang before it is treated as a dropped connection.
 * Without it a stalled checkout left the buy button on "Opening Stripe…",
 * disabled, until the platform gave up on the socket.
 */
const REQUEST_TIMEOUT_MS = 20_000;

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    // The browser's own TypeError, or the timeout's AbortError: either way
    // the buyer needs the same plain sentence.
    throw new Error(NETWORK_ERROR_MESSAGE);
  }
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!res.ok) {
    throw new ProApiError(
      data?.error ?? "Something went wrong. Try again.",
      res.status,
    );
  }
  if (!data) throw new Error("Stripe sent back an empty response.");
  return data;
}

/**
 * Folds a fresh entitlement into what this device already knows.
 *
 * `keepCredentials` exists because revalidation deliberately answers without
 * them. `/api/entitlement` will not mint a Pro key, a customer id or an email
 * from a bare subscription or PaymentIntent id — that id is a bearer string in
 * localStorage, not proof of ownership, and handing back the full entitlement
 * turned it into a master key for someone else's billing portal and practice
 * record.
 *
 * So a status check returns nulls in those three fields, and blanking the
 * device's real credentials every twelve hours would take the portal and the
 * Pro key away from the subscriber who legitimately earned them at checkout.
 * They are kept while the purchase is active and cleared the moment it is not,
 * which is the only case where forgetting them is correct.
 */
function apply(
  entitlement: Entitlement,
  options: { keepCredentials?: boolean } = {},
): ProState {
  const next = stateFrom(entitlement, options);
  save(next);
  return next;
}

/** What `apply` would store, without storing it. */
function stateFrom(
  entitlement: Entitlement,
  { keepCredentials = false } = {},
): ProState {
  const prev = load();
  const carry = keepCredentials && entitlement.active;
  const next: ProState = {
    ...entitlement,
    customerId: carry
      ? (entitlement.customerId ?? prev.customerId)
      : entitlement.customerId,
    paymentIntentId: carry
      ? (entitlement.paymentIntentId ?? prev.paymentIntentId)
      : entitlement.paymentIntentId,
    proKey: carry ? (entitlement.proKey ?? prev.proKey) : entitlement.proKey,
    email: carry ? (entitlement.email ?? prev.email) : entitlement.email,
    since: entitlement.active
      ? (prev.since ?? new Date().toISOString())
      : null,
    lastVerified: new Date().toISOString(),
  };
  return next;
}

/** Hands the singer off to Stripe Checkout. Only returns if the redirect fails. */
export async function startCheckout(plan: CheckoutPlan): Promise<void> {
  // The ?from= tag on the /pro link that brought the singer here, if it is
  // one of ours (lib/pro-source.ts); the route records it on the session.
  const from =
    typeof window === "undefined" ? null : proSourceFromSearch(window.location.search);
  const { url, id } = await post<{ url?: unknown; id?: unknown }>(
    "/api/checkout",
    from ? { plan, from } : { plan },
  );
  // A malformed response must leave the buyer on the plan, able to retry,
  // without saving a checkout that never opened.
  if (typeof url !== "string" || !url.startsWith("https://checkout.stripe.com/")) {
    throw new Error("Could not open Stripe Checkout. Please try again.");
  }
  // Parked before leaving. Stripe's return used to be the only place the
  // session id existed, so a return that never arrived (a tab closed on the
  // receipt page, a phone asleep, a dropped redirect) left a paid singer with
  // a $79 button and a support address. The next visit to /pro can now ask
  // Stripe about this session itself (resolveStartedCheckout).
  if (isCheckoutSessionId(id)) rememberStartedCheckout(id);
  window.location.href = url;
}

/* ------------------------------------------------------ pending checkout */

/** Where the unconfirmed checkout session waits. */
const PENDING_KEY = "suede-sing:pro:pending-checkout";

/**
 * The checkout session id, parked until entitlement is confirmed.
 *
 * The id exists in exactly one place — the URL Stripe returns to — and /pro
 * strips that query immediately so a refresh doesn't re-run confirmation.
 * Parking it first is what makes the confirmation retryable: without this, a
 * single failed call (a Stripe hiccup, a 429 from a shared office IP) left
 * someone who had already been charged with no Pro, no Pro key, no way to try
 * again, and nothing to quote at support.
 *
 * It is cleared as soon as Stripe gives a definitive answer, so it only ever
 * survives an inconclusive one.
 *
 * Returns whether it was stored. Where site data is blocked it is not, and the
 * return address is then the only copy, so /pro keeps it in the address bar.
 */
export function rememberPendingCheckout(sessionId: string): boolean {
  // Stripe's return carries the id, so the copy parked before leaving is done.
  clearStartedCheckout();
  try {
    window.localStorage.setItem(PENDING_KEY, sessionId);
    return true;
  } catch {
    // storage unavailable — confirmation still runs from the address
    return false;
  }
}

/**
 * Whether `value` has the shape of a Checkout Session id: the test
 * /api/entitlement applies before asking Stripe (lib/stripe.ts isStripeId
 * with "cs_", restated because that module is server-only). Anything else gets
 * a 400 there, and checking it here is what keeps a garbled or hand-made
 * return link from being parked, retried on every visit, and read as a
 * payment that went through.
 */
export function isCheckoutSessionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.startsWith("cs_") &&
    value.length <= 255 &&
    /^[A-Za-z0-9_]+$/.test(value)
  );
}

/**
 * The parked checkout session id, if there is one. Something that is not a
 * session id (parked by an older build from a malformed return link) is
 * dropped rather than confirmed on every visit for good.
 */
export function pendingCheckout(): string | null {
  let parked: string | null;
  try {
    parked = window.localStorage.getItem(PENDING_KEY);
  } catch {
    return null;
  }
  if (parked === null || isCheckoutSessionId(parked)) return parked;
  clearPendingCheckout();
  return null;
}

export function clearPendingCheckout(): void {
  try {
    window.localStorage.removeItem(PENDING_KEY);
  } catch {
    // nothing parked, or storage unavailable
  }
}

/* ------------------------------------------------------ started checkout */

/**
 * Where the id of a checkout this browser began waits. Stripe's return parks
 * the id properly (rememberPendingCheckout, which clears this); a return that
 * never comes leaves it here for the next visit to /pro to resolve.
 */
const STARTED_KEY = "suede-sing:pro:started-checkout";

export function rememberStartedCheckout(sessionId: string): void {
  try {
    window.localStorage.setItem(STARTED_KEY, sessionId);
  } catch {
    // storage unavailable: the return address is then the only way back
  }
}

/** The id of a checkout this browser began and never returned from, if any. */
export function startedCheckout(): string | null {
  let started: string | null;
  try {
    started = window.localStorage.getItem(STARTED_KEY);
  } catch {
    return null;
  }
  if (started === null || isCheckoutSessionId(started)) return started;
  clearStartedCheckout();
  return null;
}

export function clearStartedCheckout(): void {
  try {
    window.localStorage.removeItem(STARTED_KEY);
  } catch {
    // nothing to clear, or storage unavailable
  }
}

/** A subscription's first invoice or a one-time payment can still settle. */
export function isCheckoutPending(status: string | null): boolean {
  return status === "processing" || status === "incomplete";
}

/**
 * Resolves a checkout this browser began but never returned from: one
 * question to Stripe. A paid session
 * unlocks Pro here, the same as a confirmed return. One still open (the buyer
 * may be on Stripe's page in another tab) or a card still processing waits
 * for the next visit. Anything else, an expired session above all, is
 * forgotten. The caller can resume sales once the checkout is known unpaid.
 */
export async function resolveStartedCheckout(sessionId: string): Promise<"active" | "unpaid" | "processing" | "unverified"> {
  let reply: Entitlement;
  try {
    reply = await post<Entitlement>("/api/entitlement", { sessionId });
  } catch (error) {
    // A refusal says the id is useless. Offline, or a busy shared address,
    // says nothing about it: ask again next time.
    if (!isDefinitiveRejection(error)) return "unverified";
    forgetStarted(sessionId);
    return "unpaid";
  }
  if (reply.active) {
    apply(reply);
    forgetStarted(sessionId);
    return "active";
  }
  if (isCheckoutPending(reply.status)) return "processing";
  if (reply.status !== "open") forgetStarted(sessionId);
  return "unpaid";
}

/**
 * Clears the started checkout only if it is still the one that was asked
 * about: a Buy tapped while that question was in flight parks a newer id,
 * and the old answer must not wipe it.
 */
function forgetStarted(sessionId: string): void {
  if (startedCheckout() === sessionId) clearStartedCheckout();
}

/**
 * Confirms a finished Checkout Session and unlocks Pro on this device.
 *
 * Retries a transient failure rather than surfacing it, because the singer
 * has already paid by the time this runs: the difference between one attempt
 * and three is the difference between a support email and a working account.
 * An entitlement response returns on the first pass. An inactive payment
 * still processing keeps its parked id for a reload or later visit; a paid
 * purchase or definitive inactive result clears it. A definitive refusal
 * from the server (isDefinitiveRejection) throws at once and unparks the id:
 * a reload would only be refused again.
 */
export async function confirmCheckout(
  sessionId: string,
  attempts = 3,
): Promise<ProState> {
  let last: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
    try {
      const reply = await post<Entitlement>("/api/entitlement", { sessionId });
      // A return that proves no purchase (an unpaid or expired session, someone
      // else's, or a crafted ?checkout=success link) says nothing about Pro this
      // browser already holds, so it must not overwrite it or its Pro key.
      // Full refunds and disputes still take effect through revalidatePro.
      const state =
        !reply.active && load().active ? stateFrom(reply) : apply(reply);
      // /pro has already stripped the return URL and cleared the started id.
      // Keep the only remaining reference until a processing payment settles.
      if (state.active || !isCheckoutPending(state.status)) clearPendingCheckout();
      return state;
    } catch (error) {
      if (isDefinitiveRejection(error)) {
        clearPendingCheckout();
        throw error;
      }
      last = error;
    }
  }
  throw last instanceof Error
    ? last
    : new Error("Could not confirm the payment.");
}

const REVALIDATE_AFTER_MS = 12 * 60 * 60 * 1000;

/**
 * Re-checks the subscription or lifetime payment against Stripe so a
 * cancellation, failed payment, full refund, or dispute outcome takes effect
 * here. Network failures leave the current state alone rather than locking
 * out someone who is paying.
 */
export async function revalidatePro({ force = false } = {}): Promise<void> {
  const state = load();
  if (!state.subscriptionId && !state.paymentIntentId) return;
  if (
    !force &&
    state.lastVerified &&
    Date.now() - Date.parse(state.lastVerified) < REVALIDATE_AFTER_MS
  ) {
    return;
  }
  const checked = {
    subscriptionId: state.subscriptionId,
    paymentIntentId: state.paymentIntentId,
  };
  try {
    const reply = await post<Entitlement>(
      "/api/entitlement",
      checked.subscriptionId
        ? { subscriptionId: checked.subscriptionId }
        : { paymentIntentId: checked.paymentIntentId },
    );
    // A checkout, a restored key or a redeemed pass replaced this entitlement
    // while the check was in flight, so the reply describes the old billing
    // record. Applied anyway, it put a subscriber who had just bought
    // lifetime back on their ending plan, kept the new key beside the old
    // subscription id, and revoked both once that plan ran out.
    const now = load();
    if (
      now.subscriptionId !== checked.subscriptionId ||
      now.paymentIntentId !== checked.paymentIntentId
    ) {
      return;
    }
    // Status-only reply — keep the Pro key and customer id this device got
    // at checkout. See `apply`.
    apply(reply, { keepCredentials: true });
  } catch {
    // offline or Stripe hiccup — try again next load
  }
}

/**
 * Recovers Pro on a new device from the subscriber's Pro key. Restoring by
 * email was removed: it let anyone who knew a subscriber's address unlock Pro,
 * and it leaked who was subscribed.
 */
export async function restorePro(key: string): Promise<ProState> {
  const result = await post<Entitlement & { error?: string }>("/api/restore", {
    key: key.trim(),
  });
  const state = apply(result);
  if (!result.active) {
    throw new Error(result.error ?? "That Pro key didn't unlock anything.");
  }
  return state;
}

/**
 * Redeems a comp code for a 30-day pass. The pass is an ordinary Stripe
 * subscription in its trial, so everything downstream — the Pro key, revalidation,
 * expiry — behaves exactly as it does for a paying subscriber.
 */
export async function redeemCode(code: string): Promise<ProState> {
  const result = await post<Entitlement & { error?: string }>("/api/redeem", {
    code: code.trim(),
  });
  const state = apply(result);
  if (!result.active) {
    throw new Error(result.error ?? "That code didn't unlock anything.");
  }
  return state;
}

/** Sends the singer to Stripe's billing portal to cancel or update a card. */
export async function openBillingPortal(): Promise<void> {
  const { customerId, subscriptionId } = load();
  if (!customerId || !subscriptionId) {
    throw new Error("No subscription found on this device.");
  }
  const { url } = await post<{ url: string }>("/api/portal", {
    customerId,
    subscriptionId,
  });
  window.location.href = url;
}

/* ---------------------------------------------------------------- pricing */

/**
 * Re-exported, not redefined: the price lives in `pro-shared` so the server
 * routes and the client read one number. A second copy here is how the page
 * and the checkout drift apart.
 */
export { PRICING } from "./pro-shared";

/* ------------------------------------------------------------------ perks */

export interface ProPerk {
  id: string;
  title: string;
  desc: string;
}

export const PRO_PERKS: ProPerk[] = [
  {
    id: "coach",
    title: "Adaptive coach plan",
    // The free plan shows the first two steps of the same plan (PLAN_ROWS
    // "Coach plan"); the perk is the rest of it, never the planning itself.
    desc: "The coach's full daily plan: every step, built from your own scores, weak notes, how recent your range test is, and how much you sang yesterday.",
  },
  {
    id: "analytics",
    title: "Deep vocal analytics",
    // No heatmap claim: the only heatmap in the repo is the free practice calendar.
    desc: "Per-note accuracy, and your range charted over months rather than one test at a time.",
  },
  {
    id: "takes",
    title: "Take pitch analysis",
    // The overlay has no tuning measure, so it never says which take sat in tune.
    desc: "A pitch trace of every take, and two takes overlaid to compare.",
  },
  {
    id: "songs",
    title: "Every song, unlimited",
    // Each song's best score and trend are free; the limit and the per-note chart are Pro's.
    desc: "No daily limit on songs, and every scored note feeds your accuracy chart.",
  },
  {
    id: "warmups",
    title: "Pro warmup packs",
    // Exactly what PRO_PACKS holds: no genre, voice-type or range-fit claim.
    desc: `${PRO_PACK_COUNT} extra sets, ${PRO_EXERCISES} exercises: belt prep, a head-voice builder, a mix builder, riffs and runs, low notes, long phrases, leaps and intervals, and words on pitch.`,
  },
  {
    id: "book",
    // The books, of the five-PDF library: the workbooks are a row of their own.
    title: "Inside the books",
    desc: `The Measured Voice and The Voice Atlas span ${TOTAL_CHAPTERS} chapters and ${TOTAL_WORDS.toLocaleString("en-US")} words. Follow the 12-week training plan or explore ${ATLAS_VOICE_COUNT} singer profiles to hear how different voices approach the same challenge.`,
  },
  {
    id: "history",
    title: "Cloud sync",
    // What stays in the browser (song mastery, path stars, program place) is in PRO_FAQ.
    desc: "Sessions, streaks, scores and range follow you across devices.",
  },
];

/** Free-vs-Pro rows for the pricing comparison. */
export const PLAN_ROWS: Array<{
  label: string;
  free: string;
  pro: string;
}> = [
  { label: "Practice rooms (all ten)", free: "Included", pro: "Included" },
  {
    label: "Guided practice (warmups, ear, breath, songs)",
    free: `${FREE_DAILY_MINUTES} minutes a day`,
    pro: "No daily limit",
  },
  { label: "Range test + voice-type estimate", free: "Included", pro: "Included" },
  { label: "Recorder + A/B compare", free: "Included", pro: "+ pitch analysis per take" },
  // Each song's best score and score trend are free (the song summary and the
  // library cards show them), so the Pro cell names the one thing Pro adds:
  // a scored run's notes in the per-note accuracy chart. Kept short: every
  // cell renders twice (phone list and table), and the section has a word cap
  // (lib/seo-section-structure.test.tsx).
  {
    label: `Song library (all ${SONG_COUNT})`,
    free: "Included, with best score and trend",
    pro: "+ per-note accuracy",
  },
  {
    label: "Warmup routines",
    free: `${FREE_EXERCISES} exercises`,
    pro: `${FREE_EXERCISES} + ${PRO_EXERCISES} in ${PRO_PACK_COUNT} pro packs`,
  },
  { label: "Coach plan", free: "First two steps each day", pro: "Full adaptive plan, daily" },
  // The Pro programs need Pro after their free first week (lib/programs.ts), and
  // a table headed "no asterisks" has to say so before day 8 does.
  {
    label: "Programs",
    free: `${FREE_PROGRAM_COUNT}, plus week 1 of ${PRO_PROGRAM_COUNT} more`,
    pro: `All ${FREE_PROGRAM_COUNT + PRO_PROGRAM_COUNT}`,
  },
  // Pro's per-note chart is one tally across every kept session, one bar per
  // note with no time axis (components/progress/pro-charts.tsx); the score
  // trend by week is on /progress for everyone. Word-neutral: the section's
  // word cap (lib/seo-section-structure.test.tsx) counts both renderings.
  { label: "Vocal analytics", free: "Scores and trend", pro: "+ per-note chart" },
  // The record keeps the latest MAX_RANGE_HISTORY tests and MAX_SESSIONS
  // sessions (lib/progress-shape.ts), Pro included, and a daily singer passes
  // 500 sessions within months. "Every session you have ever sung" was false
  // for exactly the singers most likely to check it.
  {
    label: "Range history",
    free: "Latest test",
    pro: `Latest ${MAX_RANGE_HISTORY} tests, charted over time`,
  },
  {
    label: "Practice history",
    free: "Last 20 sessions",
    pro: `Latest ${MAX_SESSIONS} sessions`,
  },
  {
    label: "Backup & sync",
    // Account backup is only real where accounts are (see lib/accounts.ts).
    // Until then the free record lives in this browser, and selling a backup
    // nobody can switch on is the one row that would be false. accountsReady
    // reads only inlined env, so this matches on server and client.
    free: accountsReady()
      ? "Account backup, every 6 hours"
      : "Saved in this browser; export from Progress",
    pro: "Continuous two-way sync across devices",
  },
  { label: "The Measured Voice (book)", free: "Contents + 3 chapters", pro: "All 28 chapters + PDF" },
  { label: "The Voice Atlas (book)", free: "Contents + first 3 chapters", pro: "All 27 chapters + PDF" },
  { label: "Practice workbooks", free: "Summaries", pro: `${WORKBOOK_COUNT} PDFs, ${WORKBOOK_LESSONS} lessons` },
  // Singer pages have always been free and the comparison table never said
  // so — the single largest free asset in the product, invisible on the page
  // whose whole job is to argue that free is generous.
  { label: `Famous voices (${SINGER_COUNT})`, free: "Every singer page", pro: "+ Atlas chapters" },
];
