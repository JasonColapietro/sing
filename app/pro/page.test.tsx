import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import Home from "@/app/page";
import BookPage from "@/app/book/page";
import AtlasPage from "@/app/atlas/page";
import { SITE_URL } from "@/lib/site";
import { fitDescription, MAX_DESCRIPTION } from "@/lib/meta-fit";
import { formatPrice, PRICING } from "@/lib/pro-shared";
import ProPage, { metadata } from "./page";

function jsonLdFrom(html: string) {
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  expect(match, "missing pricing JSON-LD").not.toBeNull();
  return JSON.parse(match?.[1] ?? "null") as {
    "@graph": Array<Record<string, unknown>>;
  };
}

describe("/pro Early Access offers", () => {
  beforeEach(() => {
    vi.spyOn(Date, "now").mockReturnValue(Date.parse("2026-12-15T12:00:00Z"));
  });
  afterEach(() => vi.restoreAllMocks());

  it("server-renders both prices and the holiday enrollment deadline", () => {
    const html = renderToStaticMarkup(<ProPage />);

    expect(html).toContain("$4.99");
    expect(html).toContain("$79");
    expect(html).toContain("December 31");
    expect(html).not.toMatch(/\b(?:annual|yearly)\b/i);
  });

  it("marks both offers available and dates the monthly signup deadline", () => {
    const data = jsonLdFrom(renderToStaticMarkup(<ProPage />));
    const app = data["@graph"].find((node) =>
      String(node["@id"]).endsWith("/pro#product"),
    );
    // SoftwareApplication, never Product — a Product node enrols the page in
    // Google's Merchant listings report, which demands shipping fields that
    // do not exist for a subscription.
    expect(app?.["@type"]).toBe("SoftwareApplication");
    // One name for the paid tier: the page, its OG card and llms.txt all say
    // "Suede Pro"; this node used to say "Suede Sing Pro".
    expect(app?.name).toBe("Suede Pro");
    const offers = app?.offers as Array<{
      name: string;
      price: string;
      description: string;
    }>;

    expect(offers).toHaveLength(2);
    expect(offers.map((offer) => offer.name)).toEqual([
      "Suede Pro monthly",
      "Suede Pro lifetime access",
    ]);
    expect(offers[0]).toMatchObject({
      price: "4.99",
      availability: "https://schema.org/InStock",
      availabilityEnds: "2027-01-01T05:00:00.000Z",
      description: expect.stringContaining("Billed monthly until canceled"),
      priceCurrency: "USD",
    });
    expect(offers[1]).toMatchObject({
      price: "79.00",
      availability: "https://schema.org/InStock",
      description: expect.stringContaining("One payment for lifetime access. No renewal."),
      priceCurrency: "USD",
    });
    // Google rejects UnitPriceSpecification for this software-app field.
    // Offer.price is sufficient; don't duplicate prices in an unsupported node.
    for (const offer of offers) expect(offer).not.toHaveProperty("priceSpecification");
    expect(JSON.stringify(offers)).not.toMatch(/annual|yearly|ANN/i);
    expect(JSON.stringify(offers)).not.toContain("—");
  });

  it("connects both offers to the same five paid books shown on the page", () => {
    const html = renderToStaticMarkup(<ProPage />);
    const graph = jsonLdFrom(html)["@graph"];
    const paid = graph.find((node) => node["@type"] === "SoftwareApplication")!;
    const books = graph.filter((node) => node["@type"] === "Book");
    expect(books.map((book) => book.name)).toEqual([
      "The Measured Voice", "The Voice Atlas", "Finding the Note", "Inside the Beat", "Making a Song Your Own",
    ]);
    expect(new Set(books.map((book) => book["@id"])).size).toBe(5);
    expect(paid.hasPart).toEqual(books.map((book) => ({ "@id": book["@id"] })));
    expect(graph.find((node) => node["@type"] === "WebApplication")).not.toHaveProperty("hasPart");
    for (const offer of paid.offers as Record<string, unknown>[]) {
      expect(offer.itemOffered).toEqual({ "@id": paid["@id"] });
      expect(offer.description).toContain("All five PDFs are included");
    }
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
    for (const book of books) {
      expect(book).toMatchObject({
        bookFormat: "https://schema.org/EBook",
        encodingFormat: "application/pdf",
        isAccessibleForFree: false,
        isPartOf: { "@id": paid["@id"] },
      });
      const image = new URL(String(book.image));
      expect(image.origin).toBe(SITE_URL);
      expect(visible).toContain(`src="${image.pathname}"`);
      expect(visible).toContain(String(book.name));
      const url = new URL(String(book.url));
      if (url.pathname === "/pro") {
        expect(visible).toContain(`id="${url.hash.slice(1)}"`);
      } else {
        const hub = renderToStaticMarkup(url.pathname === "/book" ? <BookPage /> : <AtlasPage />);
        expect(jsonLdFrom(hub)).toMatchObject({
          "@id": book["@id"], name: book.name, url: book.url, image: book.image,
        });
      }
    }
  });

  it("closes monthly signups at midnight Eastern with no rebuild", () => {
    vi.mocked(Date.now).mockReturnValue(Date.parse("2027-01-01T05:00:00Z"));
    const html = renderToStaticMarkup(<ProPage />);
    const app = jsonLdFrom(html)["@graph"].find((node) => node["@type"] === "SoftwareApplication");
    expect(app?.offers).toEqual([
      expect.objectContaining({ price: "4.99", availability: "https://schema.org/SoldOut" }),
      expect.objectContaining({ price: "79.00", availability: "https://schema.org/InStock" }),
    ]);
    expect(html).toContain("Monthly signups are closed");
    expect(html).not.toContain("Billed monthly until canceled");
  });
});

describe("/pro meta description", () => {
  const description = String(metadata.description ?? "");

  it("reaches search whole, with the lifetime price", () => {
    // The old one was 163 characters, and fitDescription cut it to a sentence
    // with no price and no "lifetime".
    expect(description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(fitDescription(description)).toBe(description);
    expect(description).toMatch(/^Online vocal coach/);
    expect(description).toContain(`${formatPrice(PRICING.lifetime.amount)} once for lifetime access.`);
  });

  it("stays true all year: no monthly offer, which a cached snippet would outlive", () => {
    expect(description).not.toMatch(/month|\$4\.99|holiday|december/i);
  });
});

describe("/pro structured data references", () => {
  it("marks up the money-back answer exactly as the page shows it", () => {
    const html = renderToStaticMarkup(<ProPage />);
    const faq = jsonLdFrom(html)["@graph"].find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    const refund = faq.mainEntity.find((q) => q.name === "What if Pro isn't right for me?");
    expect(refund?.acceptedAnswer.text).toMatch(/^Suede offers a full refund within 90 days/);
    expect(html.replaceAll("&#x27;", "'")).toContain(refund?.acceptedAnswer.text);
  });

  it("includes the homepage's accurate free offer on its free app node", () => {
    const home = jsonLdFrom(renderToStaticMarkup(<Home />));
    const pro = jsonLdFrom(renderToStaticMarkup(<ProPage />));
    const appId = "https://sing.suedeai.ai/#app";
    const homeApp = home["@graph"].find((node) => node["@id"] === appId);
    const proApp = pro["@graph"].find((node) => node["@id"] === appId);

    expect(proApp?.offers).toEqual(homeApp?.offers);
    expect(proApp?.offers).toMatchObject({
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      description: expect.stringContaining("five free minutes a day"),
    });
    for (const node of pro["@graph"]) {
      expect(node).not.toHaveProperty("aggregateRating");
      expect(node).not.toHaveProperty("review");
    }
  });

  it("defines every node its isPartOf pointers name, so each resolves on this page alone", () => {
    const data = jsonLdFrom(renderToStaticMarkup(<ProPage />));
    const ids = new Set(data["@graph"].map((node) => node["@id"]));
    const pointers = data["@graph"].flatMap((node) => {
      const ref = node.isPartOf as { "@id"?: string } | undefined;
      return ref?.["@id"] ? [ref["@id"]] : [];
    });
    // The page, the paid tier and the FAQ each point at something.
    expect(pointers.length).toBeGreaterThanOrEqual(3);
    for (const id of pointers) expect(ids, id).toContain(id);
    // Both site-level nodes carry the homepage's @ids and names.
    const site = data["@graph"].find((n) => n["@id"] === "https://sing.suedeai.ai/#website");
    const app = data["@graph"].find((n) => n["@id"] === "https://sing.suedeai.ai/#app");
    expect(site).toMatchObject({ "@type": "WebSite", name: "Suede Sing" });
    expect(app).toMatchObject({
      "@type": "WebApplication",
      name: "Suede Sing",
      applicationCategory: "EducationalApplication",
    });
  });
});

describe("homepage Pro teaser", () => {
  it("keeps a valid price and plan link in the cached homepage", () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain("View Pro pricing");
    expect(html).toContain('href="/pro#buy"');
    expect(html).not.toMatch(/sold out/i);
    expect(html.match(/\$79/g)).toHaveLength(1);
  });
});
