import "server-only";

import Stripe from "stripe";
import { SITE_URL } from "./site";
import {
  ENTITLING_STATUSES,
  INACTIVE,
  LIFETIME_OFFER,
  PRICING,
  type CheckoutPlan,
  type Entitlement,
  type ProPlan,
} from "./pro-shared";
import { mintProKey } from "./pro-key";

let client: Stripe | null = null;

/**
 * Lazily built so a missing key surfaces as a request-time error with a
 * clear message rather than breaking the build.
 */
export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      "STRIPE_SECRET_KEY is not set. Run `vercel env pull` locally, or add the Stripe integration in the Vercel dashboard.",
    );
  }
  client = new Stripe(key, { appInfo: { name: "Suede Sing" } });
  return client;
}

/**
 * Prices are resolved by lookup key rather than hardcoded ids, so the same
 * code works against the Stripe sandbox and a claimed live account — you
 * recreate the prices with these keys and nothing here changes.
 */
export const CHECKOUT_PRICE_LOOKUP_KEYS: Record<CheckoutPlan, string> = {
  monthly: "suede_pro_monthly_early_access",
  lifetime: "suede_pro_lifetime_early_access",
};

const LEGACY_SUBSCRIPTION_LOOKUP_KEYS = [
  "suede_pro_monthly",
  "suede_pro_annual",
] as const;

const SUBSCRIPTION_LOOKUP_KEYS = new Set([
  ...LEGACY_SUBSCRIPTION_LOOKUP_KEYS,
  CHECKOUT_PRICE_LOOKUP_KEYS.monthly,
]);

/** The product used by every previously sold Suede Pro subscription. */
const SUEDE_PRO_PRODUCT_ID = "prod_UymwMKT9x94n1k";

/**
 * Optional escape hatch: pin a plan to an exact price id instead of looking it
 * up. Useful when an account carries more than one price with the same lookup
 * key history, or to point a preview deployment at a throwaway price.
 *
 * Pinned prices go through the same active, currency, amount, and billing-shape
 * checks as lookup-key prices.
 */
const PRICE_ID_ENV_VARS: Record<CheckoutPlan, string> = {
  monthly: "STRIPE_PRICE_MONTHLY",
  lifetime: "STRIPE_PRICE_LIFETIME",
};

/**
 * A sellable plan with no configured price. Kept distinct from a Stripe outage
 * so checkout can answer "not on sale" rather than "try again in a moment".
 */
export class PriceNotConfiguredError extends Error {
  readonly plan: CheckoutPlan;

  constructor(plan: CheckoutPlan, message?: string) {
    super(
      message ??
        `No active Stripe price with lookup key "${CHECKOUT_PRICE_LOOKUP_KEYS[plan]}". Run \`npm run stripe:setup -- ${plan}\` to create one.`,
    );
    this.name = "PriceNotConfiguredError";
    this.plan = plan;
  }
}

/**
 * A price exists under the plan's lookup key, but it charges something other
 * than what every surface quotes. Kept distinct from a missing price because
 * the fix is different — someone has to reconcile Stripe with PRICING — and
 * because this is a state a live account can reach after a pricing change.
 * Checkout refuses rather than charging an amount nobody was shown.
 */
export class PriceMismatchError extends Error {
  readonly plan: CheckoutPlan;

  constructor(plan: CheckoutPlan, price: Stripe.Price) {
    const shown = `$${PRICING[plan].amount}/${PRICING[plan].interval}`;
    const held = `$${(price.unit_amount ?? 0) / 100}/${price.recurring?.interval ?? "one-off"}`;
    super(
      `Stripe price ${price.id} (lookup key "${CHECKOUT_PRICE_LOOKUP_KEYS[plan]}") charges ${held}, but /pro quotes ${shown}. Fix the price in Stripe or PRICING in lib/pro-shared.ts.`,
    );
    this.name = "PriceMismatchError";
    this.plan = plan;
  }
}

function priceMatchesPlan(plan: CheckoutPlan, price: Stripe.Price): boolean {
  const expectedRecurring = plan === "monthly" ? "month" : null;
  return (
    price.active &&
    price.currency === "usd" &&
    price.unit_amount === Math.round(PRICING[plan].amount * 100) &&
    (price.recurring?.interval ?? null) === expectedRecurring &&
    (plan !== "monthly" ||
      (price.recurring?.interval_count === 1 && price.recurring.usage_type === "licensed"))
  );
}

export async function resolvePriceId(
  plan: CheckoutPlan,
  { provisionMissing = true }: { provisionMissing?: boolean } = {},
): Promise<string> {
  // A lifetime sale at an amount lifetimeAccess does not honour would
  // be refused at its own confirmation and on every recheck after it: the
  // buyer pays and never gets Pro. Refuse the sale until the amount is added.
  if (
    plan === "lifetime" &&
    !HONOURED_LIFETIME_CENTS.has(Math.round(PRICING.lifetime.amount * 100))
  ) {
    throw new PriceNotConfiguredError(
      plan,
      `PRICING.lifetime.amount ($${PRICING.lifetime.amount}) is not in HONOURED_LIFETIME_CENTS in lib/stripe.ts, so its buyers would be refused Pro. Add the amount there (keeping the old ones) before selling at it.`,
    );
  }
  const pinned = process.env[PRICE_ID_ENV_VARS[plan]];
  if (pinned) {
    if (!isStripeId(pinned, "price_")) {
      throw new Error(
        `${PRICE_ID_ENV_VARS[plan]} is set but doesn't look like a Stripe price id.`,
      );
    }
    const price = await getStripe().prices.retrieve(pinned);
    if (!priceMatchesPlan(plan, price)) {
      throw new PriceMismatchError(plan, price);
    }
    return price.id;
  }

  const { data } = await getStripe().prices.list({
    lookup_keys: [CHECKOUT_PRICE_LOOKUP_KEYS[plan]],
    active: true,
    limit: 1,
  });
  if (!data[0] && !provisionMissing) throw new PriceNotConfiguredError(plan);
  // New monthly checkouts use the existing subscription price. Callers that
  // provision missing prices retain the existing setup and redemption flow.
  const price = data[0] ?? (await provisionPrice(plan));
  // Stripe holds cents, PRICING dollars.
  if (!priceMatchesPlan(plan, price)) {
    throw new PriceMismatchError(plan, price);
  }
  return price.id;
}

const PRODUCT_NAME = "Suede Pro";

/**
 * The product description Stripe shows at checkout, kept word for word with
 * scripts/stripe-setup.mjs. It names what Pro adds as benefits (every step of
 * the daily plan, not what free withholds) and sells no songbook, since every
 * song is free. scripts/stripe-setup.mjs brings a reused product up to date.
 *
 * Owner to-do (round 27 audit): this undersells /pro, which promises "two
 * books plus three practice workbooks, all five PDFs to keep". A fix
 * ("…two books and three workbooks, all five PDFs to keep, cloud sync.")
 * goes here and in scripts/stripe-setup.mjs together, and only lands on the
 * live Stripe product when the owner runs that script, so it is left as is
 * until then. The purchase terms (lifetime, nothing renews, money-back
 * policy, the Pro key) are on Stripe's page through custom_text in
 * app/api/checkout/route.ts instead.
 */
export const PRODUCT_DESCRIPTION =
  "The coach's full plan on top of the free vocal studio: every step of the adaptive daily plan, no daily limit on guided practice, per-note analytics, take pitch analysis, two books with PDFs, cloud sync.";

/** Finds the Suede Pro product in this Stripe account, creating it if absent. */
async function resolveProductId(): Promise<string> {
  const stripe = getStripe();
  for (const lookupKey of [
    ...Object.values(CHECKOUT_PRICE_LOOKUP_KEYS),
    ...LEGACY_SUBSCRIPTION_LOOKUP_KEYS,
  ]) {
    const { data } = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
    const existing = data[0];
    if (existing) {
      return typeof existing.product === "string"
        ? existing.product
        : existing.product.id;
    }
  }
  const search = await stripe.products.search({
    query: `active:'true' AND name:'${PRODUCT_NAME}'`,
    limit: 1,
  });
  if (search.data[0]) return search.data[0].id;
  const created = await stripe.products.create({
    name: PRODUCT_NAME,
    description: PRODUCT_DESCRIPTION,
  });
  return created.id;
}

/**
 * Creates the plan's price at exactly the amount PRICING quotes, mirroring
 * scripts/stripe-setup.mjs. Idempotent in effect: the lookup key is
 * transferred, so a rare concurrent double-create still leaves one price
 * answering for the key.
 */
async function provisionPrice(plan: CheckoutPlan): Promise<Stripe.Price> {
  const lookupKey = CHECKOUT_PRICE_LOOKUP_KEYS[plan];
  try {
    const product = await resolveProductId();
    const price = await getStripe().prices.create({
      product,
      currency: "usd",
      unit_amount: Math.round(PRICING[plan].amount * 100),
      ...(plan === "monthly" ? { recurring: { interval: "month" as const } } : {}),
      lookup_key: lookupKey,
      nickname: `Suede Pro ${plan} - Early Access`,
      transfer_lookup_key: true,
    });
    console.warn(`[stripe] provisioned missing price ${lookupKey} -> ${price.id}`);
    return price;
  } catch (error) {
    console.error(`[stripe] could not provision price ${lookupKey}`, error);
    throw new PriceNotConfiguredError(plan);
  }
}

/** True when a subscription is one of ours, so restore ignores unrelated ones. */
export function isOurSubscription(sub: Stripe.Subscription): boolean {
  if (sub.metadata.app === "suede-sing") return true;
  return sub.items.data.some((item) => {
    const lookupKey = item.price.lookup_key;
    if (lookupKey && SUBSCRIPTION_LOOKUP_KEYS.has(lookupKey)) return true;
    const product = item.price.product;
    const productId = typeof product === "string" ? product : product?.id;
    return productId === SUEDE_PRO_PRODUCT_ID;
  });
}

function planFromSubscription(sub: Stripe.Subscription): ProPlan | null {
  const price = sub.items.data[0]?.price;
  if (!price) return null;
  if (price.lookup_key === "suede_pro_annual") return "annual";
  if (
    price.lookup_key === "suede_pro_monthly" ||
    price.lookup_key === CHECKOUT_PRICE_LOOKUP_KEYS.monthly
  ) {
    return "monthly";
  }
  if (sub.metadata.plan === "annual") return "annual";
  if (sub.metadata.plan === "monthly") return "monthly";
  return price.recurring?.interval === "year" ? "annual" : "monthly";
}

/**
 * Maps a Stripe subscription onto the app's entitlement shape. Note that
 * `current_period_end` lives on the subscription *item* in current Stripe
 * API versions, not on the subscription itself.
 */
export function entitlementFrom(
  sub: Stripe.Subscription,
  email?: string | null,
): Entitlement {
  const granted = (ENTITLING_STATUSES as readonly string[]).includes(sub.status);
  if (!granted) return { ...INACTIVE, status: sub.status };
  const periodEnd = sub.items.data[0]?.current_period_end ?? null;
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  // A missing signing secret shouldn't cost a paying singer their access —
  // they just don't get a restore key until it's configured.
  let proKey: string | null = null;
  try {
    proKey = mintProKey(customerId, sub.id);
  } catch (error) {
    console.error("[stripe] could not mint pro key", error);
  }

  return {
    active: true,
    plan: planFromSubscription(sub),
    status: sub.status,
    subscriptionId: sub.id,
    paymentIntentId: null,
    customerId,
    email: email ?? null,
    currentPeriodEnd: periodEnd
      ? new Date(periodEnd * 1000).toISOString()
      : null,
    cancelAtPeriodEnd: sub.cancel_at_period_end,
    proKey,
  };
}

/**
 * Every amount a lifetime purchase has been sold at, in cents. Append only.
 *
 * A lifetime buyer is checked against Stripe again every twelve hours, on
 * restore, on sync and on every locked chapter. Testing the payment against
 * the price on display today would revoke everyone who paid an earlier one
 * the moment PRICING.lifetime.amount changes, and wipe the Pro key from their
 * browser with it. When the price changes, add the new amount here and keep
 * the old ones: removing an entry revokes the people who paid it. Until the
 * new amount is here, resolvePriceId refuses to sell lifetime at it.
 */
export const HONOURED_LIFETIME_CENTS: ReadonlySet<number> = new Set([7_900]);

/**
 * What each dispute status means for lifetime access, given the rest of the
 * purchase checks out. An open dispute suspends access while it is open; a
 * lost one ends it. A won dispute, an inquiry closed without a chargeback
 * (`warning_closed`) and a `prevented` dispute leave the purchase standing.
 * A status Stripe adds later is not in this table and grants nothing.
 */
const DISPUTE_STATUS_KEEPS_ACCESS: Readonly<Record<string, boolean>> = {
  warning_needs_response: false,
  warning_under_review: false,
  needs_response: false,
  under_review: false,
  lost: false,
  won: true,
  warning_closed: true,
  prevented: true,
} satisfies Record<Stripe.Dispute.Status, boolean>;

/**
 * A disputed lifetime charge whose dispute could not be read. Access is never
 * granted without the outcome, so every caller treats this like any other
 * Stripe failure: a retryable 502, not an answer.
 */
export class DisputeLookupError extends Error {
  constructor(chargeId: string, cause?: unknown) {
    super(`Could not read the dispute on charge ${chargeId}.`, { cause });
    this.name = "DisputeLookupError";
  }
}

/**
 * The status of the most recent dispute on the payment's charge, or null when
 * the charge was never disputed. Only a disputed charge costs a Stripe call.
 * Throws DisputeLookupError when the charge says it is disputed but its
 * dispute cannot be read.
 */
export async function lifetimeDisputeStatus(
  payment: Stripe.PaymentIntent,
): Promise<Stripe.Dispute.Status | null> {
  const charge = payment.latest_charge;
  if (!charge || typeof charge === "string" || !charge.disputed) return null;
  let disputes: Stripe.Dispute[];
  try {
    ({ data: disputes } = await getStripe().disputes.list({
      charge: charge.id,
      limit: 10,
    }));
  } catch (error) {
    throw new DisputeLookupError(charge.id, error);
  }
  const latest = disputes.reduce<Stripe.Dispute | null>(
    (newest, dispute) =>
      !newest || dispute.created > newest.created ? dispute : newest,
    null,
  );
  if (!latest) throw new DisputeLookupError(charge.id);
  return latest.status;
}

/**
 * The lifetime access policy: a purchase of ours at an honoured price that
 * has not been fully refunded and whose dispute, if any, has not been lost
 * and is not open. A partial refund keeps access.
 *
 * Pure: `disputeStatus` is what lifetimeDisputeStatus returned for this
 * payment. A disputed charge with no status passed grants nothing. Callers
 * use lifetimeAccess, which looks the dispute up only when there is one.
 */
export function isOurLifetimePayment(
  payment: Stripe.PaymentIntent,
  disputeStatus: Stripe.Dispute.Status | null,
): boolean {
  if (!isOurLifetimePurchase(payment)) return false;
  const charge = payment.latest_charge as Stripe.Charge;
  if (!charge.disputed) return true;
  return !!disputeStatus && DISPUTE_STATUS_KEEPS_ACCESS[disputeStatus] === true;
}

/**
 * Everything in the lifetime policy except the dispute outcome: ours, paid at
 * an honoured price, by a Stripe customer, and not fully refunded.
 */
function isOurLifetimePurchase(payment: Stripe.PaymentIntent): boolean {
  const customerId =
    typeof payment.customer === "string"
      ? payment.customer
      : payment.customer?.id;
  const charge = payment.latest_charge;
  if (!charge || typeof charge === "string") return false;
  return (
    payment.status === "succeeded" &&
    !!customerId?.startsWith("cus_") &&
    payment.currency === "usd" &&
    HONOURED_LIFETIME_CENTS.has(payment.amount_received) &&
    payment.metadata.app === "suede-sing" &&
    payment.metadata.offer === LIFETIME_OFFER &&
    payment.metadata.plan === "lifetime" &&
    charge.paid &&
    charge.status === "succeeded" &&
    // Fully refunded ends access; a partial refund does not.
    !charge.refunded &&
    charge.amount_refunded < charge.amount_captured
  );
}

/**
 * Whether a lifetime payment grants Pro right now: the one check every route
 * uses (directly, or through entitlementFromLifetime). An undisputed payment
 * is decided without another Stripe call; a disputed one by its most recent
 * dispute. Throws DisputeLookupError rather than guess when that dispute
 * cannot be read. The customer-ownership check stays with each caller.
 */
export async function lifetimeAccess(
  payment: Stripe.PaymentIntent,
): Promise<boolean> {
  if (!isOurLifetimePurchase(payment)) return false;
  return isOurLifetimePayment(payment, await lifetimeDisputeStatus(payment));
}

/**
 * Maps a one-time purchase onto the same client entitlement shape, after
 * checking it with lifetimeAccess. Throws DisputeLookupError like it.
 */
export async function entitlementFromLifetime(
  payment: Stripe.PaymentIntent,
  email?: string | null,
): Promise<Entitlement> {
  if (!(await lifetimeAccess(payment))) {
    return { ...INACTIVE, status: payment.status };
  }
  const customerId =
    typeof payment.customer === "string"
      ? payment.customer
      : payment.customer?.id;
  if (!customerId) return { ...INACTIVE, status: payment.status };

  let proKey: string | null = null;
  try {
    proKey = mintProKey(customerId, payment.id);
  } catch (error) {
    console.error("[stripe] could not mint lifetime pro key", error);
  }

  return {
    active: true,
    plan: "lifetime",
    status: payment.status,
    subscriptionId: null,
    paymentIntentId: payment.id,
    customerId,
    email: email ?? null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    proKey,
  };
}

export function emailOf(
  customer: Stripe.Customer | Stripe.DeletedCustomer | string | null,
): string | null {
  if (!customer || typeof customer === "string") return null;
  return "email" in customer ? customer.email ?? null : null;
}

/** Guards ids that arrive from the client before they reach the Stripe API. */
export function isStripeId(value: unknown, prefix: string): value is string {
  return (
    typeof value === "string" &&
    value.startsWith(prefix) &&
    value.length <= 255 &&
    /^[A-Za-z0-9_]+$/.test(value)
  );
}

/**
 * The origin Stripe should return a customer to.
 *
 * Deployed, this is always the configured canonical origin rather than
 * whatever Host the request carried. Two reasons: entitlement lives in
 * localStorage and localStorage is per origin, so a checkout begun on a
 * vercel.app host would unlock Pro on that host and leave the singer looking
 * unsubscribed on the real domain; and a redirect target should not be
 * derived from a request header when the canonical value is already in
 * config. Vercel currently rejects a forged Host at the edge, but that is the
 * platform protecting this, not the code.
 *
 * Local development still follows the request, so localhost keeps working.
 */
export function siteOrigin(request: Request): string {
  const host = request.headers.get("host");
  const local =
    !!host && (host.startsWith("localhost") || host.startsWith("127.0.0.1"));
  if (local) return `http://${host}`;
  if (SITE_URL) return SITE_URL;
  if (host) return `https://${host}`;
  return new URL(request.url).origin;
}
