/**
 * Types shared by the client entitlement store and the Stripe API routes.
 * No "use client" / "server-only" directive here on purpose — both sides
 * import it.
 */

// pro-inventory has no imports of its own, so this adds no cycle and keeps the
// module safe on both sides.
import { LIBRARY_LINE, PRO_PROGRAM_COUNT, TOTAL_CHAPTERS, TOTAL_WORDS } from "./pro-inventory";
// organization has no imports either.
import { SUPPORT_EMAIL } from "./organization";

/**
 * Where the Stripe billing portal sends a subscriber back to. The marker
 * makes /pro re-check the entitlement at once (revalidatePro with force):
 * the usual check skips Stripe for 12 hours, and a cancellation or a fixed
 * card would otherwise keep showing "Renews …" or the past-due warning.
 */
export const PORTAL_RETURN_PARAM = "portal";
export const PORTAL_RETURN_PATH = `/pro?${PORTAL_RETURN_PARAM}=return`;

/** Every plan an existing entitlement can carry. */
export type ProPlan = "monthly" | "annual" | "lifetime";

/** Plans that may begin a new Checkout Session. Annual is legacy-only. */
export type CheckoutPlan = "monthly" | "lifetime";

export function isProPlan(value: unknown): value is ProPlan {
  return value === "monthly" || value === "annual" || value === "lifetime";
}

export function isCheckoutPlan(value: unknown): value is CheckoutPlan {
  return value === "monthly" || value === "lifetime";
}

/**
 * Subscription states that grant Pro. `past_due` is included so a singer
 * whose card just failed keeps access through Stripe's retry window
 * instead of being locked out mid-practice; the UI warns them instead.
 */
export const ENTITLING_STATUSES = ["active", "trialing", "past_due"] as const;

/** What every entitlement route returns, and what the client persists. */
export interface Entitlement {
  active: boolean;
  plan: ProPlan | null;
  /**
   * Raw Stripe status, so the UI can flag payment trouble: a subscription's
   * status, a lifetime payment's, or, for a Checkout Session nobody paid,
   * the session's own ("open", "expired").
   */
  status: string | null;
  subscriptionId: string | null;
  paymentIntentId: string | null;
  customerId: string | null;
  email: string | null;
  /** ISO timestamp of the end of the paid period, when known. */
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Signed key that restores Pro on another device. Null when inactive. */
  proKey: string | null;
}

export const INACTIVE: Entitlement = {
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
};

/* ---------------------------------------------------------------- pricing */

export interface PlanPrice {
  /** What Stripe charges once per interval, in dollars. */
  amount: number;
  /** Whether Stripe bills monthly or exactly once. */
  interval: "month" | "one_time";
  /** The billing line that sits beside the price. */
  note: string;
}

/**
 * The one place the Pro price is written down — the pricing page, the JSON-LD
 * offer, the homepage teaser and every upgrade CTA read from here.
 *
 * Display copy only: checkout resolves the real Stripe price id from a lookup
 * key at request time, so nothing here charges anyone. It does have to match
 * what Stripe holds, and both ends enforce that rather than trust it —
 * `scripts/stripe-setup.mjs` exits non-zero on a price that differs, and
 * resolvePriceId() refuses to open a session against one.
 *
 * A new lifetime amount also goes into HONOURED_LIFETIME_CENTS in
 * lib/stripe.ts, beside the old ones, so earlier buyers keep their access.
 */
export const PRICING: Record<CheckoutPlan, PlanPrice> = {
  monthly: {
    amount: 4.99,
    interval: "month",
    note: "billed monthly",
  },
  lifetime: {
    amount: 79,
    interval: "one_time",
    note: "one payment",
  },
};

/**
 * The `offer` tag checkout writes on every lifetime payment, and that
 * lifetimeAccess requires each time a buyer is checked again. It names
 * the sale, not the label on /pro: keep it when "Early Access" ends, because
 * changing it refuses every lifetime buyer who paid under the old tag.
 */
export const LIFETIME_OFFER = "early-access";

// New monthly signups run through December 31 in the site's Eastern time zone.
// Renewals and entitlement checks are independent of the signup window.
export const MONTHLY_SIGNUP_START = Date.parse("2026-12-02T00:00:00-05:00");
export const MONTHLY_SIGNUP_END = Date.parse("2027-01-01T00:00:00-05:00");

export function isPlanOnSale(plan: CheckoutPlan, now = Date.now()): boolean {
  return plan === "lifetime" || (now >= MONTHLY_SIGNUP_START && now < MONTHLY_SIGNUP_END);
}

/** Whether new monthly signups are open at time `now`: the holiday offer's one question. */
export function isMonthlyOfferOpen(now = Date.now()): boolean {
  return isPlanOnSale("monthly", now);
}

/**
 * "December 31, 2026": the last Eastern calendar day of the monthly signup
 * window, read from MONTHLY_SIGNUP_END (midnight Eastern as the next day
 * begins), never typed. Every surface that names the deadline prints this.
 */
export const MONTHLY_SIGNUP_LAST_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  month: "long",
  day: "numeric",
  year: "numeric",
}).format(MONTHLY_SIGNUP_END - 1);

/** The deadline as copy states it: "December 31, 2026 (Eastern time)". */
export const MONTHLY_SIGNUP_DEADLINE = `${MONTHLY_SIGNUP_LAST_DAY} (Eastern time)`;

/**
 * The monthly price, written one way on every ask and price line: "$4.99/month".
 * One monthly tier, so never "from".
 */
export const MONTHLY_PRICE_LABEL = `${formatPrice(PRICING.monthly.amount)}/month`;

/** The renewal term every monthly price statement carries. */
export const MONTHLY_RENEWAL = "renews monthly until you cancel";

/**
 * The holiday monthly offer in one sentence, or null once signups have
 * closed. The words a surface uses for the offer come from here, and a
 * surface that is prerendered asks with its build or revalidation time, so a
 * page rebuilt after the deadline drops the line instead of printing a date
 * that has passed (app/page.tsx, app/pro/page.tsx and app/llms.txt revalidate
 * hourly or render per request).
 */
export function monthlyOfferLine(now = Date.now()): string | null {
  return isMonthlyOfferOpen(now) ? MONTHLY_OFFER_SENTENCE : null;
}

/**
 * The sentence itself, for a client surface that already asked the clock
 * (useMonthlySignupOpen). Anything else goes through monthlyOfferLine.
 */
export const MONTHLY_OFFER_SENTENCE = `Monthly: ${MONTHLY_PRICE_LABEL}, ${MONTHLY_RENEWAL}; new signups close ${MONTHLY_SIGNUP_DEADLINE}.`;

/**
 * Suede's published money-back policy (suedeai.ai/terms), which covers Suede
 * purchases made through Stripe (suedeai.org/refund-policy). The same policy
 * is in the publisher's structured data (lib/organization.ts
 * hasMerchantReturnPolicy); /pro, its FAQ and the Stripe page quote it from here.
 */
export const MONEY_BACK_DAYS = 90;
export const MONEY_BACK_POLICY_URL = "https://suedeai.ai/terms#money-back-policy";

/**
 * How many months of the monthly plan cost more than lifetime Pro, when that
 * is a clean comparison: "less than 16 months" holds only while 16 months of
 * the monthly price is strictly more than the lifetime price. Worked in whole
 * cents, so $4.99 never rounds its way into a wrong count. Null when the two
 * prices divide exactly, where "less than" would not be true.
 */
export function lifetimeMonthsEquivalent(
  pricing: Record<CheckoutPlan, PlanPrice> = PRICING,
): number | null {
  const lifetime = Math.round(pricing.lifetime.amount * 100);
  const monthly = Math.round(pricing.monthly.amount * 100);
  if (monthly <= 0) return null;
  const months = Math.ceil(lifetime / monthly);
  return months * monthly > lifetime ? months : null;
}

/** "$4.99", "$79": a trailing ".00" on a whole-dollar price reads as a typo. */
export function formatPrice(amount: number): string {
  return `$${amount.toFixed(2).replace(/\.00$/, "")}`;
}

/**
 * The one price line every teaser surface prints.
 */
export function proHeadline(
  pricing: Record<CheckoutPlan, PlanPrice> = PRICING,
): string {
  return `${formatPrice(pricing.lifetime.amount)} once for lifetime access`;
}

/** The expanded line used when Early Access needs to be explicit. */
export function proHeadlineLong(
  pricing: Record<CheckoutPlan, PlanPrice> = PRICING,
): string {
  return `Early Access: ${formatPrice(pricing.lifetime.amount)} once for lifetime access`;
}

/**
 * The questions on /pro, rendered there and marked up as FAQPage from these
 * same strings — Google requires the marked-up answer to match what a reader
 * sees, and sharing one array is the only way that stays true.
 */
export const PRO_FAQ: Array<{
  /** A stable key for code that picks one entry out; never rendered or marked up. */
  id: string;
  q: string;
  a: string;
}> = [
  {
    id: "stays-free",
    q: "Does the free studio stay free?",
    a: "Yes. All ten rooms stay open on the free plan. Live pitch feedback, the range test and the recorder have no daily limit; guided practice (warmups, ear training, breath and songs) shares five free minutes a day. Pro removes that limit.",
  },
  {
    id: "need-pro",
    q: "Do I need Pro to get better?",
    a: `Not to practice. Pro is for the singer who wants the view across their record: range tests charted over time, every take analyzed, the coach's full daily plan, and the library that explains what the numbers mean (${LIBRARY_LINE}).`,
  },
  {
    id: "voice-uploaded",
    q: "Is my voice uploaded?",
    a: "No. Pitch analysis runs on your device on both tiers, and recordings never leave it. Pro's cloud sync backs up your progress numbers (scores, streaks, range), never audio.",
  },
  {
    id: "devices",
    q: "Can I use Pro on my phone and my computer?",
    a: "Yes, in a browser. Pro opens in the browser where you buy it, and the Pro key shown after checkout opens it in any other browser, on a phone or a computer. Cloud sync carries your sessions, streaks, scores and range between them; recordings stay on the device that made them. The Suede Voice app for iPhone and Android is a separate download; features and purchase options can differ there, and each store lists the current details.",
  },
  {
    id: "included",
    q: "What do I get the moment I upgrade?",
    // Built from the inventory, never typed: this answer is also FAQPage
    // markup, and a hard-coded count here once drifted ~21,000 words behind
    // the figure the rest of the page printed.
    a: `Every Pro plan includes The Measured Voice and The Voice Atlas in full. Read all ${TOTAL_CHAPTERS} chapters (${TOTAL_WORDS.toLocaleString("en-US")} words) online. You also get three practice workbooks on pitch, rhythm and performance. All five PDFs are yours to keep. Pro includes unlimited guided practice, the coach's full daily plan, ${PRO_PROGRAM_COUNT === 2 ? "both" : "all"} Pro programs in full, Pro warmup packs, pitch analysis on every take, a per-note accuracy chart, your range history charted over time, and cloud sync.`,
  },
  {
    id: "sync",
    q: "What does cloud sync carry, and what stays in this browser?",
    // The keys outside the synced progress record: suede-sing:mastered:v2,
    // ear-best:v1, breath-bests:v1 and program:v1.
    a: "Sync carries your progress record: sessions, streaks, scores and range tests. Song mastery marks, ear-training and breath path stars, and your place in a program stay in the browser where you earned them, and recordings stay on the device that made them.",
  },
  {
    id: "price",
    q: "How much does Suede Pro cost?",
    a: `Suede Pro is ${formatPrice(PRICING.lifetime.amount)} for lifetime access. Monthly signups are closed. Existing subscribers keep their rate and can cancel in the billing portal.`,
  },
  {
    id: "refund",
    q: "What if Pro isn't right for me?",
    // Suede's published policy, in its own terms: a full refund within 90
    // days, no return fees, by email. No "no questions asked": the policy asks
    // for purchase details. Monthly is covered too: suedeai.org/refund-policy
    // lets a subscriber "request refunds of paid billing periods within the
    // 90-day money-back window", and the monthly Stripe page names the policy.
    a: `Suede offers a full refund within ${MONEY_BACK_DAYS} days of purchase, with no return fees. Email ${SUPPORT_EMAIL} with your purchase details, such as your Stripe receipt. A refunded lifetime purchase ends Pro access. A monthly plan can be cancelled any time, and its paid months fall under the same ${MONEY_BACK_DAYS}-day policy. The free studio stays yours either way.`,
  },
];

/** Use the same price answer for the visible FAQ and its structured data. */
export function getProFaq(monthlyOpen: boolean) {
  if (!monthlyOpen) return PRO_FAQ;
  return PRO_FAQ.map((entry) => entry.id === "price" ? {
    ...entry,
    a: `Join for ${MONTHLY_PRICE_LABEL} through ${MONTHLY_SIGNUP_DEADLINE}. Your membership renews at that rate until you cancel. Lifetime access is also available for ${formatPrice(PRICING.lifetime.amount)} once.`,
  } : entry);
}
