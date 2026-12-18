import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const stripe = vi.hoisted(() => ({
  createSession: vi.fn(),
  resolvePriceId: vi.fn(),
}));

vi.mock("server-only", () => ({}));
// null lets every request through; a test that needs the 429 sets it.
const rate = vi.hoisted(() => ({ limited: null as Response | null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => rate.limited }));
vi.mock("@/lib/stripe", () => ({
  getStripe: () => ({
    checkout: { sessions: { create: stripe.createSession } },
  }),
  PriceMismatchError: class PriceMismatchError extends Error {},
  PriceNotConfiguredError: class PriceNotConfiguredError extends Error {},
  resolvePriceId: stripe.resolvePriceId,
  siteOrigin: () => "https://sing.suedeai.ai",
}));

const { POST } = await import("./route");

function checkout(plan: unknown, from?: unknown) {
  return POST(
    new Request("https://sing.suedeai.ai/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(from === undefined ? { plan } : { plan, from }),
    }),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
  rate.limited = null;
  stripe.resolvePriceId.mockReset().mockImplementation(async (plan: string) =>
    plan === "lifetime" ? "price_lifetime" : "price_monthly",
  );
  stripe.createSession.mockReset().mockResolvedValue({
    id: "cs_live_should_not_exist",
    url: "https://checkout.stripe.com/c/pay/cs_live_should_not_exist",
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("POST /api/checkout", () => {
  it("rejects annual before resolving a price or creating a Stripe session", async () => {
    const response = await checkout("annual");
    const body = (await response.json()) as { error?: string };

    expect(response.status).toBe(409);
    expect(body.error).toBe("The yearly plan is no longer on sale.");
    expect(stripe.resolvePriceId).not.toHaveBeenCalled();
    expect(stripe.createSession).not.toHaveBeenCalled();
  });

  it.each(["2026-11-30T00:00:00Z", "2027-01-01T05:00:00Z"])(
    "rejects new monthly enrollment at %s before consulting Stripe",
    async (at) => {
      vi.setSystemTime(new Date(at));
      const response = await checkout("monthly");
      const body = (await response.json()) as { error?: string };

      expect(response.status).toBe(409);
      expect(body.error).toBe("Monthly enrollment is closed.");
      expect(stripe.resolvePriceId).not.toHaveBeenCalled();
      expect(stripe.createSession).not.toHaveBeenCalled();
    },
  );

  it("starts a recurring subscription at the existing monthly price through December 31 ET", async () => {
    vi.setSystemTime(new Date("2027-01-01T04:59:59.999Z"));
    const response = await checkout("monthly");
    expect(response.status).toBe(200);
    expect(stripe.resolvePriceId).toHaveBeenCalledWith("monthly", { provisionMissing: false });
    const params = stripe.createSession.mock.calls[0][0];
    const metadata = { app: "suede-sing", plan: "monthly", offer: "holiday-2026" };
    expect(params).toMatchObject({
      mode: "subscription",
      line_items: [{ price: "price_monthly", quantity: 1 }],
      metadata,
      subscription_data: { metadata },
    });
    expect(params).not.toHaveProperty("customer_creation");
    expect(params).not.toHaveProperty("payment_intent_data");
  });

  it("creates a one-time Checkout Session for the Early Access lifetime plan", async () => {
    const response = await checkout("lifetime");

    expect(response.status).toBe(200);
    // The id too: the browser parks it before leaving, so a return that
    // never arrives can still be resolved (lib/pro.ts resolveStartedCheckout).
    expect(await response.json()).toEqual({
      url: "https://checkout.stripe.com/c/pay/cs_live_should_not_exist",
      id: "cs_live_should_not_exist",
    });
    expect(stripe.resolvePriceId).toHaveBeenCalledWith("lifetime", { provisionMissing: true });
    expect(stripe.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "payment",
        payment_method_types: ["card"],
        customer_creation: "always",
        line_items: [{ price: "price_lifetime", quantity: 1 }],
        metadata: {
          app: "suede-sing",
          offer: "early-access",
          plan: "lifetime",
        },
        payment_intent_data: {
          metadata: {
            app: "suede-sing",
            offer: "early-access",
            plan: "lifetime",
          },
        },
      }),
    );
    expect(stripe.createSession.mock.calls[0]?.[0]).not.toHaveProperty(
      "subscription_data",
    );
  });

  it("states the lifetime terms on Stripe's page: one payment, no renewal, the money-back policy and the Pro key", async () => {
    await checkout("lifetime");
    const params = stripe.createSession.mock.calls[0][0];
    expect(params.custom_text).toEqual({
      submit: {
        message:
          "One payment of $79 for lifetime Suede Pro. Nothing renews. 90-day money-back policy: [terms](https://suedeai.ai/terms#money-back-policy).",
      },
      after_submit: {
        message:
          "You'll return to Suede Sing, where Pro unlocks and your Pro key appears. Save that key: it unlocks Pro in any other browser.",
      },
    });
  });

  it("states the monthly renewal and where to cancel on Stripe's page", async () => {
    await checkout("monthly");
    const params = stripe.createSession.mock.calls[0][0];
    expect(params.custom_text.submit.message).toBe(
      '$4.99 a month until you cancel. Cancel any time with "Manage or cancel" on sing.suedeai.ai/pro. 90-day money-back policy: [terms](https://suedeai.ai/terms#money-back-policy).',
    );
    expect(params.custom_text.after_submit.message).toContain("Save that key");
  });

  it("derives the Stripe-page prices from PRICING and stays within Stripe's 1,200 characters", async () => {
    const { PRICING, formatPrice } = await import("@/lib/pro-shared");
    for (const plan of ["lifetime", "monthly"] as const) {
      stripe.createSession.mockClear();
      await checkout(plan);
      const text = stripe.createSession.mock.calls[0][0].custom_text;
      expect(text.submit.message).toContain(formatPrice(PRICING[plan].amount));
      for (const part of Object.values(text) as Array<{ message: string }>) {
        expect(part.message.length).toBeLessThanOrEqual(1200);
        expect(part.message).not.toContain("\u2014");
      }
    }
  });

  it("records which of our buttons sent the buyer, and nothing unlisted", async () => {
    await checkout("lifetime", "range-result");
    const tagged = stripe.createSession.mock.calls[0][0];
    expect(tagged.metadata).toEqual({
      app: "suede-sing",
      offer: "early-access",
      plan: "lifetime",
      source: "range-result",
    });
    expect(tagged.payment_intent_data.metadata.source).toBe("range-result");

    await checkout("monthly", "practice");
    expect(stripe.createSession.mock.calls[1][0].subscription_data.metadata.source).toBe("practice");

    for (const junk of ["https://evil.example/", "/singers/adele", 42, { x: 1 }]) {
      stripe.createSession.mockClear();
      const response = await checkout("lifetime", junk);
      expect(response.status).toBe(200);
      expect(stripe.createSession.mock.calls[0][0].metadata).not.toHaveProperty("source");
    }
  });

  it("rejects unknown plans without touching Stripe", async () => {
    const response = await checkout("weekly");
    const body = (await response.json()) as { error?: string };

    expect(response.status).toBe(400);
    expect(body.error).toBe("Choose a listed Pro plan.");
    expect(stripe.resolvePriceId).not.toHaveBeenCalled();
    expect(stripe.createSession).not.toHaveBeenCalled();
  });

  it("marks every answer private and no-store: success, error and rate limit", async () => {
    // A success carries a one-time Checkout URL; no shared cache may keep it.
    const success = await checkout("lifetime");
    expect(success.status).toBe(200);
    expect(success.headers.get("cache-control")).toBe("private, no-store");

    vi.setSystemTime(new Date("2027-01-01T05:00:00Z"));
    const soldOut = await checkout("monthly");
    expect(soldOut.status).toBe(409);
    expect(soldOut.headers.get("cache-control")).toBe("private, no-store");

    const invalid = await checkout("weekly");
    expect(invalid.status).toBe(400);
    expect(invalid.headers.get("cache-control")).toBe("private, no-store");

    rate.limited = Response.json({ error: "Too many requests." }, { status: 429 });
    const limited = await checkout("lifetime");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("cache-control")).toBe("private, no-store");
  });
});
