import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import ContactPage, { metadata as contactMetadata } from "@/app/contact/page";
import MethodologyPage, {
  metadata as methodologyMetadata,
} from "@/app/singers/methodology/page";
import SingerPage from "@/app/singers/[slug]/page";
import SingersPage from "@/app/singers/page";
import sitemap from "@/app/sitemap";
import SiteFooter from "@/components/site-footer";
import { SINGER_RANGE_DISCLAIMER } from "@/lib/singer-editorial";
import {
  CATALOG_ENDPOINTS_REVISED,
  SINGER_DATA_REVISED,
  SINGER_PAGE_REVISED,
  getSingerLastModified,
  getSingerListingLastModified,
  getSingerPageLastModified,
  getSingerEvidence,
} from "@/lib/singer-evidence";
import { SINGERS } from "@/lib/singers";
import { SITE_URL } from "@/lib/site";

function graphFrom(html: string) {
  const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error("page emitted no JSON-LD");
  return JSON.parse(
    match[1]
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">"),
  ) as { "@graph": Array<Record<string, unknown>> };
}

function visibleText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
}

describe("singer editorial trust routes", () => {
  it("publishes canonical methodology content with the shared range disclaimer", () => {
    const html = renderToStaticMarkup(<MethodologyPage />);

    expect(methodologyMetadata.alternates?.canonical).toBe(`${SITE_URL}/singers/methodology`);
    expect(html).toContain(SINGER_RANGE_DISCLAIMER);
    for (const heading of [
      "Scope of this index",
      "Source hierarchy",
      "Song scores have limited scope",
      "Studio, live, and register distinctions",
      "Disputes, confidence, and human review",
      "Corrections",
      "Reported range is not comfortable tessitura",
    ]) {
      expect(html).toContain(heading);
    }
  });

  it("publishes a canonical correction workflow at the verified support address", () => {
    const html = renderToStaticMarkup(<ContactPage />);

    expect(contactMetadata.alternates?.canonical).toBe(`${SITE_URL}/contact`);
    expect(html).toContain('href="mailto:support@suedeai.ai"');
    for (const field of [
      "Artist or page URL",
      "Disputed claim",
      "Recording or version",
      "Timestamp",
      "Supporting URL",
      "Suggested correction",
    ]) {
      expect(html).toContain(field);
    }
  });

  it("tells search engines the correction page is the publisher's contact page", () => {
    const graph = graphFrom(renderToStaticMarkup(<ContactPage />));
    const page = graph["@graph"].find((n) => n["@type"] === "ContactPage");

    expect(page).toMatchObject({
      url: `${SITE_URL}/contact`,
      name: "Singer Range Correction Requests",
      description: contactMetadata.description,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    });
    expect(graph["@graph"].some((n) => n["@type"] === "Organization")).toBe(true);
  });

  it("helps readers compare sources and reach their own test", () => {
    const html = renderToStaticMarkup(<MethodologyPage />);
    expect(html).toContain("Why do vocal range websites disagree?");
    expect(html).toContain("same recording");
    expect(html).toContain("octave numbering");
    expect(html).toContain('href="/range?mode=range#start"');
    expect(html).toContain('href="/singers/olivia-rodrigo#evidence"');
  });

  it("states the catalog caveat on the hub, and once in an artist page's evidence card", async () => {
    const hub = renderToStaticMarkup(<SingersPage />);
    const artist = renderToStaticMarkup(
      await SingerPage({ params: Promise.resolve({ slug: "rihanna" }) }),
    );

    expect(hub).toContain(SINGER_RANGE_DISCLAIMER);
    expect(artist).toContain("no recording or score has been checked for both endpoints");
    const visible = artist.replace(/<script[\s\S]*?<\/script>/g, "");
    expect(visible.split("not an independently verified physiological limit").length - 1).toBe(2);
  });

  it("renders every singer hub FAQ question as a visible heading with matching schema text", () => {
    const html = renderToStaticMarkup(<SingersPage />);
    const visible = visibleText(html);
    const graph = graphFrom(html);
    const faq = graph["@graph"].find((node) => node["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };

    expect(faq.mainEntity.length).toBeGreaterThan(0);
    for (const item of faq.mainEntity) {
      expect(visible).toContain(`<h3 class="text-sm">${item.name}</h3>`);
      expect(visible).toContain(item.acceptedAnswer.text);
    }
  });

  it("links the methodology and correction routes from the server-rendered footer", () => {
    const html = renderToStaticMarkup(<SiteFooter />);

    expect(html).toContain('href="/singers/methodology"');
    expect(html).toContain('href="/contact"');
  });
});

describe("singer sitemap editorial freshness", () => {
  it("lists each editorial route exactly once", () => {
    const entries = sitemap();
    for (const path of ["/singers/methodology", "/contact"]) {
      expect(entries.filter((entry) => entry.url === `${SITE_URL}${path}`)).toHaveLength(1);
    }
  });

  it("dates singer pages by the latest of their review, the page revision and their data revision", () => {
    const entries = sitemap();
    const reviewed = SINGERS.filter((singer) => getSingerLastModified(singer.slug));
    const confirmed = SINGERS.filter((singer) => getSingerEvidence(singer.slug).reviewConfirmation);

    expect(reviewed.length).toBeGreaterThan(0);
    expect(confirmed.length).toBeGreaterThan(0);
    expect(SINGER_PAGE_REVISED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const singer of reviewed) {
      const entry = entries.find((item) => item.url === `${SITE_URL}/singers/${singer.slug}`)!;
      const review = getSingerLastModified(singer.slug)!;
      const floor = review > SINGER_PAGE_REVISED ? review : SINGER_PAGE_REVISED;
      const dataRevised = SINGER_DATA_REVISED[singer.slug];
      expect(entry.lastModified).toBe(getSingerPageLastModified(singer.slug));
      expect(getSingerListingLastModified(singer.slug)).toBe(dataRevised && dataRevised > floor ? dataRevised : floor);
    }
    // The template revision of December 24 (note song and training cards) is
    // later than every data revision and than the source card change.
    for (const slug of ["alex-warren", "reba-mcentire", "sam-smith", "arijit-singh"]) {
      expect(SINGER_DATA_REVISED[slug]).toBe("2026-10-13");
      expect(getSingerListingLastModified(slug)).toBe(SINGER_PAGE_REVISED);
    }
    // The December 26 "reported" wording moves only pages with a catalog
    // endpoint song, and never their rows on other pages.
    expect(CATALOG_ENDPOINTS_REVISED > SINGER_PAGE_REVISED).toBe(true);
    expect(getSingerPageLastModified("alex-warren")).toBe(CATALOG_ENDPOINTS_REVISED);
    for (const slug of ["reba-mcentire", "sam-smith", "arijit-singh"]) {
      expect(getSingerPageLastModified(slug)).toBe(SINGER_PAGE_REVISED);
    }
    // The template change also postdates adele's December 19 data revision.
    expect(SINGER_DATA_REVISED.adele).toBe("2026-12-19");
    expect(getSingerPageLastModified("adele")).toBe(SINGER_PAGE_REVISED);
    expect(getSingerListingLastModified("adele")).toBe(SINGER_PAGE_REVISED);
    expect(getSingerPageLastModified("olivia-rodrigo")).toBe(SINGER_PAGE_REVISED);
    expect(getSingerPageLastModified("celine-dion")).toBe(SINGER_PAGE_REVISED);
    for (const slug of ["olivia-rodrigo", "celine-dion"]) {
      expect(getSingerListingLastModified(slug)).toBe(SINGER_PAGE_REVISED);
    }
    // A profile with no sources keeps the shared template date, unless the
    // catalog names a song for one of its endpoints.
    for (const [slug, date] of [["aaron-tveit", SINGER_PAGE_REVISED], ["aaliyah", CATALOG_ENDPOINTS_REVISED]]) {
      expect(getSingerEvidence(slug).sources).toEqual([]);
      expect(getSingerPageLastModified(slug)).toBe(date);
      expect(getSingerListingLastModified(slug)).toBe(SINGER_PAGE_REVISED);
    }
    for (const date of Object.values(SINGER_DATA_REVISED)) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    // Status reconciliation changes these pages on the confirmation date,
    // while leaving the unknown original review date unset. A later change
    // to the shared template (SINGER_PAGE_REVISED) moves them again.
    for (const singer of confirmed) {
      const entry = entries.find((item) => item.url === `${SITE_URL}/singers/${singer.slug}`)!;
      expect(getSingerLastModified(singer.slug)).toBeUndefined();
      expect(entry.lastModified).toBe(getSingerPageLastModified(singer.slug));
      const confirmedAt = getSingerEvidence(singer.slug).reviewConfirmation?.confirmedAt ?? "";
      expect(confirmedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // A catalog figure that changed after both (a corrected voice type) moves the row again.
      const floor = confirmedAt > SINGER_PAGE_REVISED ? confirmedAt : SINGER_PAGE_REVISED;
      const dataRevised = SINGER_DATA_REVISED[singer.slug];
      expect(getSingerListingLastModified(singer.slug)).toBe(dataRevised && dataRevised > floor ? dataRevised : floor);
    }
    expect(getSingerListingLastModified("willie-nelson")).toBe(SINGER_PAGE_REVISED);

    const sitemapSource = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
    expect(sitemapSource).not.toMatch(/Date\.now|new Date\(/);
  });
});
