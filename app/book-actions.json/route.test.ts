import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTHOR_NAME } from "@/lib/author";
import { LIBRARY_NODES } from "@/lib/library-schema";
import { ORG_NAME } from "@/lib/organization";
import { MONTHLY_SIGNUP_END, MONTHLY_SIGNUP_START } from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";
import { GET } from "./route";

async function fetchFeed(time: number) {
  vi.spyOn(Date, "now").mockReturnValue(time);
  const response = GET();
  expect(response.headers.get("content-type")).toContain("application/json");
  expect(response.headers.get("cache-control")).toBe("no-store");
  return response.json();
}

describe("Google Book Actions", () => {
  afterEach(() => vi.restoreAllMocks());

  it("publishes five distinct works with the same editions members see on Pro", async () => {
    const now = Date.parse("2026-12-05T12:00:00Z");
    const feed = await fetchFeed(now);
    expect(feed).toMatchObject({ "@context": "https://schema.org", "@type": "DataFeed" });
    expect(Date.parse(feed.dateModified)).toBeLessThanOrEqual(now);
    expect((await fetchFeed(now + 1000)).dateModified).toBe(feed.dateModified);
    expect(feed.dataFeedElement).toHaveLength(5);
    const ids = new Set<string>();
    const links = new Set<string>();
    const urls = new Set<string>();
    for (const work of feed.dataFeedElement) {
      const published = LIBRARY_NODES.find((book) => book.name === work.name)!;
      expect(work).toMatchObject({
        "@context": "https://schema.org", "@type": "Book", image: published.image,
        author: "author" in published
          ? { "@type": "Person", name: AUTHOR_NAME }
          : { "@type": "Organization", name: ORG_NAME },
      });
      expect(new URL(work.url).origin).toBe(SITE_URL);
      expect(work.workExample).toHaveLength(1);
      const [pdf] = work.workExample;
      expect(pdf).toMatchObject({
        "@type": "Book", "@id": published["@id"], bookFormat: "https://schema.org/EBook",
        inLanguage: "en", encodingFormat: "application/pdf", isAccessibleForFree: false,
      });
      const action = pdf.potentialAction;
      expect(action).toMatchObject({
        "@type": "ReadAction",
        target: { "@type": "EntryPoint", urlTemplate: pdf.url },
      });
      expect(pdf.url).toBe(published.image.replace("/covers/", "/pro/books/").replace(".webp", ""));
      expect(action.expectsAcceptanceOf).toEqual([
        expect.objectContaining({
          category: "subscription", price: 4.99,
          availabilityStarts: new Date(MONTHLY_SIGNUP_START).toISOString(),
          availabilityEnds: "2027-01-01T05:00:00.000Z",
        }),
        expect.objectContaining({ category: "purchase", price: 79 }),
      ]);
      for (const offer of action.expectsAcceptanceOf) {
        expect(offer).toMatchObject({
          "@type": "Offer", priceCurrency: "USD", eligibleRegion: { "@type": "Country", name: "US" },
        });
      }
      ids.add(work["@id"]);
      ids.add(pdf["@id"]);
      urls.add(work.url);
      links.add(action.target.urlTemplate);
    }
    expect(ids.size).toBe(10);
    expect(links.size).toBe(5);
    expect(urls.size).toBe(5);
    expect(JSON.stringify(feed)).not.toMatch(/\/api\/|\/content\/pdfs\//);
  });

  it("withdraws monthly enrollment at midnight Eastern and retains all lifetime options", async () => {
    const before = await fetchFeed(MONTHLY_SIGNUP_END - 1);
    const after = await fetchFeed(MONTHLY_SIGNUP_END);
    expect(after.dateModified).toBe(new Date(MONTHLY_SIGNUP_END).toISOString());
    expect(after.dataFeedElement).toHaveLength(5);
    for (const [i, work] of after.dataFeedElement.entries()) {
      const prior = before.dataFeedElement[i].workExample[0].potentialAction.expectsAcceptanceOf;
      expect(prior).toHaveLength(2);
      expect(work.workExample[0].potentialAction.expectsAcceptanceOf).toEqual([prior[1]]);
    }
  });
});
