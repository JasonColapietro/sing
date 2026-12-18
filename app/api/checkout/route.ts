import { NextResponse } from "next/server";
import { SUPPORT_EMAIL } from "@/lib/organization";
import {
  formatPrice,
  isCheckoutPlan,
  isPlanOnSale,
  LIFETIME_OFFER,
  MONEY_BACK_DAYS,
  MONEY_BACK_POLICY_URL,
  PRICING,
  type CheckoutPlan,
} from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";
import { isProSource } from "@/lib/pro-source";
import { rateLimit } from "@/lib/rate-limit";
import {
  getStripe,
  PriceMismatchError,
  PriceNotConfiguredError,
  resolvePriceId,
  siteOrigin,
} from "@/lib/stripe";

/**
 * Every answer from this route is for one buyer's browser only: a success
 * carries a one-time Stripe Checkout URL and session id. So no shared cache
 * (Vercel's edge, a proxy, a CDN) may keep it, and the browser must not reuse
 * it either. With no Cache-Control of its own, the platform sent `public,
 * max-age=0, must-revalidate`. Errors and the rate limit's 429 get the same
 * header.
 */
const NO_STORE = "private, no-store";

function noStore<T extends Response>(response: T): T {
  response.headers.set("Cache-Control", NO_STORE);
  return response;
}

/** NextResponse.json, marked private and no-store. */
function json(body: unknown, init?: ResponseInit) {
  return noStore(NextResponse.json(body, init));
}

/**
 * The lines Stripe prints by the pay button (`submit`) and under it
 * (`after_submit`). Stripe's page otherwise shows only "Suede Pro" and a
 * price, and a product with that name and no terms reads like a hidden
 * subscription; these restate what /pro said. Prices come from PRICING, never
 * typed. Stripe renders Markdown links here and allows 1,200 characters per
 * message (route.test.ts holds both under that). Not exported: a route
 * module may export only its handlers and route config.
 */
function checkoutCustomText(plan: CheckoutPlan) {
  const proPage = `${new URL(SITE_URL).host}/pro`;
  const afterSubmit = {
    message:
      "You'll return to Suede Sing, where Pro unlocks and your Pro key appears. Save that key: it unlocks Pro in any other browser.",
  };
  return plan === "lifetime"
    ? {
        submit: {
          message: `One payment of ${formatPrice(PRICING.lifetime.amount)} for lifetime Suede Pro. Nothing renews. ${MONEY_BACK_DAYS}-day money-back policy: [terms](${MONEY_BACK_POLICY_URL}).`,
        },
        after_submit: afterSubmit,
      }
    : {
        submit: {
          message: `${formatPrice(PRICING.monthly.amount)} a month until you cancel. Cancel any time with "Manage or cancel" on ${proPage}. ${MONEY_BACK_DAYS}-day money-back policy: [terms](${MONEY_BACK_POLICY_URL}).`,
        },
        after_submit: afterSubmit,
      };
}

/**
 * Starts a Stripe Checkout Session for a Pro purchase and hands the
 * hosted URL back to the client. Hosted Checkout (rather than embedded)
 * means Stripe owns card entry, SCA, and receipts — no card data ever
 * touches this app.
 */
export async function POST(request: Request) {
  const limited = rateLimit(request, "checkout", { limit: 8, windowMs: 60_000 });
  if (limited) return noStore(limited);

  let plan: unknown;
  let from: unknown;
  try {
    const body = (await request.json()) as { plan?: unknown; from?: unknown };
    plan = body?.plan;
    from = body?.from;
  } catch {
    return json({ error: "Expected a JSON body." }, { status: 400 });
  }

  // Annual remains a valid legacy entitlement, but it must never begin a new
  // sale. Keep this guard ahead of every Stripe lookup and client call.
  if (plan === "annual") {
    return json({ error: "The yearly plan is no longer on sale." }, { status: 409 });
  }

  if (!isCheckoutPlan(plan)) {
    return json(
      { error: "Choose a listed Pro plan." },
      { status: 400 },
    );
  }

  // The deadline controls new checkout starts. A session already opened can
  // finish, and Stripe renews existing subscriptions independently.
  if (!isPlanOnSale(plan)) {
    return json({ error: "Monthly enrollment is closed." }, { status: 409 });
  }

  try {
    const priceId = await resolvePriceId(plan, { provisionMissing: plan === "lifetime" });
    const origin = siteOrigin(request);
    const metadata = {
      app: "suede-sing",
      offer: plan === "lifetime" ? LIFETIME_OFFER : "holiday-2026",
      plan,
      // Which of our own buttons led here (lib/pro-source.ts), so purchases
      // can be counted by the page that asked. Anything unlisted is dropped.
      ...(isProSource(from) ? { source: from } : {}),
    };
    const common = {
      line_items: [{ price: priceId, quantity: 1 }],
      // This app confirms purchases synchronously after Checkout returns and
      // has no async-payment webhook, so this asks for cards only, to keep a
      // bank payment from settling later after the browser discarded its
      // handle. It no longer limits the live page to plain card entry: live
      // Checkout (December 2026) also shows Apple Pay and Link, and Link
      // offers Klarna and crypto as funding sources. Owner check, behaviour
      // unchanged here: buy once in test mode with each Link source, and turn
      // off any that returns "processing" (Dashboard > Settings > Payment
      // methods > Link). A processing payment is resolved only by the id
      // parked in the buying browser; no webhook grants Pro.
      payment_method_types: ["card" as const],
      success_url: `${origin}/pro?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/pro?checkout=cancelled`,
      billing_address_collection: "auto" as const,
      custom_text: checkoutCustomText(plan),
      metadata,
    };
    const session = await getStripe().checkout.sessions.create(
      plan === "monthly"
        ? { ...common, mode: "subscription", subscription_data: { metadata } }
        : {
            ...common,
            mode: "payment",
            customer_creation: "always",
            payment_intent_data: { metadata },
          },
    );

    if (!session.url) {
      throw new Error("Stripe returned a session without a redirect URL.");
    }
    // The id goes back too: the browser parks it before leaving for Stripe,
    // so a return that never arrives (a tab closed on the receipt page, a
    // phone asleep) can still be resolved on the next visit to /pro.
    return json({ url: session.url, id: session.id });
  } catch (error) {
    if (
      error instanceof PriceNotConfiguredError ||
      error instanceof PriceMismatchError
    ) {
      // Same answer to the buyer either way: the plan can't be sold at the
      // price they were shown. The log carries which of the two it is.
      console.error(
        "[api/checkout] no sellable price for plan",
        error.plan,
        error.message,
      );
      // Under a card that says "$79 once", a bare "not on sale" is a dead
      // end: name the way out, since nothing the buyer does will fix a
      // price that disagrees with Stripe.
      return json(
        {
          error: `That plan can't be sold right now. Email ${SUPPORT_EMAIL} and we'll fix it.`,
        },
        { status: 409 },
      );
    }
    console.error("[api/checkout]", error);
    return json(
      { error: "Could not reach Stripe. Try again in a moment." },
      { status: 502 },
    );
  }
}
