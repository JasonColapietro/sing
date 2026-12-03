import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { NextResponse } from "next/server";
import { INACTIVE } from "@/lib/pro-shared";
import { rateLimit } from "@/lib/rate-limit";
import workbooks from "@/lib/workbooks.json";
import {
  entitlementFrom,
  entitlementFromLifetime,
  getStripe,
  isOurSubscription,
  isStripeId,
} from "@/lib/stripe";

/**
 * Every answer from this route is for one browser only, so no shared cache
 * (Vercel's edge, a proxy, a CDN) may keep it and the browser must not reuse
 * it. Errors and the rate limit's 429 get the same header.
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
 * Serves a book PDF to a verified Pro customer.
 *
 * The PDFs used to live in public/, which made them world-readable at a
 * stable URL — the whole book, free, to anyone who ever saw the link. They
 * now live in content/pdfs/ (bundled into this function via
 * outputFileTracingIncludes) and are only streamed after the same Stripe
 * subscription or lifetime-payment check /api/book performs for chapters.
 */

const PDFS = new Map([
  ["measured-voice", "the-measured-voice.pdf"],
  ["atlas", "the-voice-atlas.pdf"],
  ...workbooks.map(({ slug }) => [slug, `${slug}.pdf`] as const),
]);

export async function POST(request: Request) {
  const limited = rateLimit(request, "book-pdf", { limit: 10, windowMs: 60_000 });
  if (limited) return noStore(limited);

  let subscriptionId: unknown;
  let paymentIntentId: unknown;
  let book: unknown;
  try {
    const body = (await request.json()) as {
      subscriptionId?: unknown;
      paymentIntentId?: unknown;
      book?: unknown;
    };
    subscriptionId = body?.subscriptionId;
    paymentIntentId = body?.paymentIntentId;
    book = body?.book;
  } catch {
    return json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const pdf = typeof book === "string" ? PDFS.get(book) : undefined;
  if (!pdf) {
    return json({ error: "Unknown book." }, { status: 400 });
  }
  let billing:
    | { kind: "subscription"; id: string }
    | { kind: "lifetime"; id: string };
  if (paymentIntentId == null && isStripeId(subscriptionId, "sub_")) {
    billing = { kind: "subscription", id: subscriptionId };
  } else if (
    subscriptionId == null &&
    isStripeId(paymentIntentId, "pi_")
  ) {
    billing = { kind: "lifetime", id: paymentIntentId };
  } else {
    return json(
      { error: "Suede Pro is required to download this." },
      { status: 403 },
    );
  }

  try {
    const stripe = getStripe();
    let entitlement = INACTIVE;
    if (billing.kind === "subscription") {
      const sub = await stripe.subscriptions.retrieve(billing.id, {
        expand: ["customer"],
      });
      // Same guard as /api/restore: an id from another product on this Stripe
      // account must not unlock a Suede Sing book.
      if (isOurSubscription(sub)) entitlement = entitlementFrom(sub, null);
    } else {
      const payment = await stripe.paymentIntents.retrieve(billing.id, {
        expand: ["customer", "latest_charge"],
      });
      entitlement = await entitlementFromLifetime(payment, null);
    }
    if (!entitlement.active) {
      return json(
        {
          error:
            billing.kind === "subscription"
              ? "That subscription is no longer active."
              : "That lifetime purchase is no longer active.",
        },
        { status: 403 },
      );
    }

    // The illustrated Atlas exceeds Vercel's buffered response limit.
    // Open first so a missing file still reaches the error handler.
    const file = await open(path.join(process.cwd(), "content", "pdfs", pdf));
    const stream = Readable.toWeb(file.createReadStream());
    return new Response(stream as ReadableStream<Uint8Array>, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `attachment; filename="${pdf}"`,
        "cache-control": "private, no-store",
      },
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      (error as { type?: string }).type === "StripeInvalidRequestError" &&
      (error as { code?: string }).code === "resource_missing"
    ) {
      return json(
        { error: "Suede Pro is required to download this." },
        { status: 403 },
      );
    }
    console.error("[api/book/pdf]", error);
    return json(
      { error: "Could not verify your Pro access. Try again in a moment." },
      { status: 502 },
    );
  }
}
