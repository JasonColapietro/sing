import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import { ATLAS } from "@/lib/atlas-data";
import { BOOK } from "@/lib/book-data";
import workbooks from "@/lib/workbooks.json";
import { POST as chapter } from "./route";
import { POST as pdf } from "./pdf/route";

// Exercise the actual plan recognition, chapter catalog and PDF files. Only
// the billing provider, restore-key signing and request limits are stubbed.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/pro-key", () => ({ mintProKey: () => "fixture" }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => null }));
vi.mock("@/lib/stripe", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/stripe")>()),
  getStripe: () => ({
    subscriptions: {
      retrieve: async (id: string) => ({
        id,
        customer: "cus_reader",
        status: "active",
        metadata: {},
        items: { data: [{ price: { lookup_key: id.slice("sub_".length) } }] },
      }),
    },
    paymentIntents: {
      retrieve: async (id: string) => ({
        id,
        customer: "cus_reader",
        status: "succeeded",
        currency: "usd",
        amount_received: 7900,
        metadata: { app: "suede-sing", offer: "early-access", plan: "lifetime" },
        latest_charge: {
          paid: true, status: "succeeded", refunded: false, disputed: false,
          amount_captured: 7900, amount_refunded: 0,
        },
      }),
    },
  }),
}));

describe.each([
  { plan: "monthly", billing: { subscriptionId: "sub_suede_pro_monthly_early_access" } },
  { plan: "legacy monthly", billing: { subscriptionId: "sub_suede_pro_monthly" } },
  { plan: "legacy annual", billing: { subscriptionId: "sub_suede_pro_annual" } },
  { plan: "lifetime", billing: { paymentIntentId: "pi_lifetime" } },
])("$plan Pro", ({ billing }) => {
  it.each([
    { book: "measured-voice", chapters: BOOK },
    { book: "atlas", chapters: ATLAS },
  ])("includes every paid chapter of $book", async ({ book, chapters }) => {
    for (const entry of chapters.filter((c) => !c.free)) {
      const response = await chapter(new Request("https://sing.suedeai.ai/api/book", {
        method: "POST",
        body: JSON.stringify({ ...billing, book, slug: entry.slug }),
      }));
      expect(response.status, entry.slug).toBe(200);
      const data = await response.json();
      expect(data.body).toBe(entry.body);
      if ("entries" in entry) expect(data.entries).toEqual(entry.entries);
    }
  });

  it.each([
    { book: "measured-voice", filename: "the-measured-voice.pdf" },
    { book: "atlas", filename: "the-voice-atlas.pdf" },
    ...workbooks.map(({ slug }) => ({ book: slug, filename: `${slug}.pdf` })),
  ])("includes the $book PDF", async ({ book, filename }) => {
    const download = await pdf(new Request("https://sing.suedeai.ai/api/book/pdf", {
      method: "POST",
      body: JSON.stringify({ ...billing, book }),
    }));
    expect(download.status).toBe(200);
    expect(download.headers.get("content-disposition")).toContain(filename);
    expect(download.headers.get("content-type")).toBe("application/pdf");
    const file = Buffer.from(await download.arrayBuffer());
    expect(file.subarray(0, 5).toString()).toBe("%PDF-");
    const original = await readFile(`content/pdfs/${filename}`);
    expect(file.equals(original)).toBe(true);
  });
});

it.each(workbooks)("requires Pro to download $title", async ({ slug }) => {
  const response = await pdf(new Request("https://sing.suedeai.ai/api/book/pdf", {
    method: "POST",
    body: JSON.stringify({ book: slug }),
  }));
  expect(response.status).toBe(403);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});
