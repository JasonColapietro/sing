import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import SingerPage from "@/app/singers/[slug]/page";
import rawEvidence from "@/data/singer-evidence.json";
import { getSingerEvidence, validateSingerEvidence } from "@/lib/singer-evidence";
import { SINGERS } from "@/lib/singers";

/**
 * Every published profile either lists sources someone opened and checked, or
 * says plainly that its span is the circulated figure and not a measurement.
 * A profile that does neither states facts about a real person with nothing
 * behind them, so this runs over the whole catalog, not a sample.
 */
const UNSOURCED_PROVENANCE = [
  // Owner-confirmed catalog review, no individual sources.
  "The span is the figure that circulates in public discussion, not a measurement: no recording or score has been checked for both endpoints.",
  // No individual review at all (a newly published profile).
  "Individual evidence review is pending. The displayed range is a reported reference span, not an independently verified physiological limit: no recording or score has been checked for both endpoints.",
];

const REQUIRED_SOURCE_FIELDS = [
  "title",
  "publisher",
  "url",
  "accessedAt",
  "supportedClaim",
  "scope",
  "confidence",
  "kind",
] as const;

function decode(html: string): string {
  return html
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

async function page(slug: string) {
  const html = renderToStaticMarkup(await SingerPage({ params: Promise.resolve({ slug }) }));
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  if (!ld) throw new Error(`${slug} emitted no JSON-LD`);
  const graph = JSON.parse(decode(ld[1])) as { "@graph": Array<Record<string, unknown>> };
  const webPage = graph["@graph"].find((node) => node["@type"] === "WebPage") ?? {};
  const visible = decode(html.replace(/<script[\s\S]*?<\/script>/g, " "));
  return {
    visible,
    words: visible.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
    citation: (webPage.citation ?? []) as Array<{ url: string; name: string }>,
  };
}

describe("singer source records", () => {
  it("gives every source entry the fields a reader needs to check it", () => {
    const records = rawEvidence as Record<string, { sources: Array<Record<string, unknown>> }>;
    expect(() => validateSingerEvidence(rawEvidence)).not.toThrow();
    for (const [slug, record] of Object.entries(records)) {
      const urls = record.sources.map((source) => source.url);
      expect(new Set(urls).size, `${slug} repeats a source URL`).toBe(urls.length);
      record.sources.forEach((source, index) => {
        for (const field of REQUIRED_SOURCE_FIELDS) {
          const value = source[field];
          expect(typeof value === "string" && value.trim().length > 0, `${slug}.sources[${index}].${field}`).toBe(true);
        }
        expect(String(source.url), `${slug}.sources[${index}].url`).toMatch(/^https?:\/\/[^\s/]+\.[^\s/]+/);
        expect(String(source.accessedAt), `${slug}.sources[${index}].accessedAt`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      });
    }
  });
});

describe("every published singer profile", () => {
  it("lists checked sources or states that its span is not a measurement", async () => {
    const missing: string[] = [];
    let sourced = 0;
    for (const singer of SINGERS) {
      const { visible, words, citation } = await page(singer.slug);
      const sources = getSingerEvidence(singer.slug).sources;

      // The way to report an error and the method page sit on every profile.
      if (!visible.includes('href="/contact"') || !words.includes("Suggest a correction")) {
        missing.push(`${singer.slug}: no correction link`);
      }
      if (!visible.includes('href="/singers/methodology"')) missing.push(`${singer.slug}: no methodology link`);

      if (sources.length > 0) {
        sourced += 1;
        for (const source of sources) {
          if (!visible.includes(`href="${source.url}"`)) missing.push(`${singer.slug}: ${source.url} is not a visible link`);
          for (const text of [source.supportedClaim, source.scope, `Checked ${source.accessedAt}`]) {
            if (!words.includes(text.replace(/\s+/g, " "))) missing.push(`${singer.slug}: "${text}" is not visible`);
          }
        }
        // Structured data cites exactly what the page shows.
        if (citation.map((c) => c.url).join("\n") !== sources.map((s) => s.url).join("\n")) {
          missing.push(`${singer.slug}: JSON-LD citation does not match its sources`);
        }
      } else {
        if (citation.length > 0) missing.push(`${singer.slug}: JSON-LD cites sources the page does not list`);
        if (!UNSOURCED_PROVENANCE.some((note) => words.includes(note))) {
          missing.push(`${singer.slug}: no sources and no provenance note`);
        }
      }
    }
    expect(missing).toEqual([]);
    // The count only moves when a source is added or removed on purpose.
    expect(sourced).toBe(Object.values(rawEvidence).filter((record) => record.sources.length > 0).length);
  }, 120_000);
});
