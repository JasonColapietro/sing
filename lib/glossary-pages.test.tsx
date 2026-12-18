/**
 * The per-term glossary pages say nothing the site does not already say.
 *
 * Each page is assembled from the entry's own definition and from sentences
 * quoted out of the free guides, lessons, chapters, tool guides and singer
 * profiles. These checks hold the set to that: every page clears the
 * source-material floor, every quote is in the source it is credited to, the
 * hub and sitemap list exactly the pages that exist, and the markup describes
 * the term the page shows.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import GlossaryPage from "@/app/glossary/page";
import GlossaryTermRoute, { generateMetadata, generateStaticParams } from "@/app/glossary/[term]/page";
import sitemap from "@/app/sitemap";
import { POSTS, postPath } from "./blog";
import { SING_GLOSSARY_TERMS, termId } from "./glossary";
import {
  GLOSSARY_TERM_PAGES,
  MIN_TERM_PAGE_WORDS,
  glossaryTermHref,
} from "./glossary-pages";
import { MAX_TITLE_BODY } from "./meta-fit";
import { SINGERS } from "./singers";
import { SITE_URL } from "./site";

const flat = (text: string) => text.replace(/[*_`]/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ");

describe("glossary term pages", () => {
  it("publishes a page only for a term with enough quoted source material", () => {
    expect(GLOSSARY_TERM_PAGES.length).toBeGreaterThan(20);
    expect(GLOSSARY_TERM_PAGES.length).toBeLessThan(SING_GLOSSARY_TERMS.length);
    for (const page of GLOSSARY_TERM_PAGES) {
      expect(page.words, page.slug).toBeGreaterThanOrEqual(MIN_TERM_PAGE_WORDS);
      expect(page.uses.length, page.slug).toBeGreaterThan(0);
    }
    expect(new Set(GLOSSARY_TERM_PAGES.map((p) => p.slug)).size).toBe(GLOSSARY_TERM_PAGES.length);
  });

  it("quotes each guide sentence from the guide it credits", () => {
    const posts = new Map(POSTS.map((post) => [postPath(post), flat(`${post.answer} ${post.body}`)]));
    let checked = 0;
    for (const page of GLOSSARY_TERM_PAGES) {
      for (const use of page.uses.filter((u) => u.kind === "guide")) {
        expect(posts.get(use.href), `${page.slug}: ${use.href}`).toContain(use.quote);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("quotes each singer sentence from that singer's own profile", () => {
    const bySlug = new Map(SINGERS.map((s) => [s.slug, flat(`${s.technique ?? ""} ${s.blurb}`)]));
    for (const page of GLOSSARY_TERM_PAGES) {
      for (const singer of page.singers) {
        expect(bySlug.get(singer.slug), `${page.slug}: ${singer.slug}`).toContain(singer.quote);
      }
    }
  });

  it("lists exactly the term pages in the sitemap and static params", () => {
    const urls = sitemap()
      .map(({ url }) => url)
      .filter((url) => url.startsWith(`${SITE_URL}/glossary/`));
    const expected = GLOSSARY_TERM_PAGES.map((p) => `${SITE_URL}${p.path}`);
    expect(urls.sort()).toEqual([...expected].sort());
    expect(generateStaticParams().map((p) => p.term).sort()).toEqual(
      GLOSSARY_TERM_PAGES.map((p) => p.slug).sort(),
    );
  });

  it("links every term page from the hub, and no page that does not exist", () => {
    const hub = renderToStaticMarkup(<GlossaryPage />);
    const linked = [...hub.matchAll(/href="\/glossary\/([a-z0-9-]+)"/g)].map((m) => m[1]);
    expect(linked.sort()).toEqual(GLOSSARY_TERM_PAGES.map((p) => p.slug).sort());
  });

  it("falls back to the hub anchor for a term without a page", () => {
    const without = SING_GLOSSARY_TERMS.find(
      (entry) => !GLOSSARY_TERM_PAGES.some((p) => p.entry === entry),
    )!;
    expect(glossaryTermHref(without.term)).toBe(`/glossary#${termId(without.term)}`);
  });

  it.each(GLOSSARY_TERM_PAGES.map((p) => p.slug))("%s: self-canonical, fitted title, term and breadcrumb markup", async (slug) => {
    const page = GLOSSARY_TERM_PAGES.find((p) => p.slug === slug)!;
    const params = Promise.resolve({ term: slug });
    const metadata = await generateMetadata({ params });
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/glossary/${slug}`);
    expect(metadata.robots).toBeUndefined();
    expect(String(metadata.title).length).toBeLessThanOrEqual(MAX_TITLE_BODY);
    expect(String(metadata.title)).toContain(page.entry.term);

    const html = renderToStaticMarkup(await GlossaryTermRoute({ params }));
    expect(html.match(/<h1/g)).toHaveLength(1);
    const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
    const graph = (JSON.parse(block) as { "@graph": Array<Record<string, unknown>> })["@graph"];
    const term = graph.find((node) => node["@type"] === "DefinedTerm")!;
    expect(term.name).toBe(page.entry.term);
    expect(term.description).toBe(page.entry.definition);
    const webPage = graph.find((node) => node["@type"] === "WebPage")!;
    const crumbs = (webPage.breadcrumb as { itemListElement: Array<{ item: string }> }).itemListElement;
    expect(crumbs.map((c) => c.item)).toEqual([
      SITE_URL,
      `${SITE_URL}/glossary`,
      `${SITE_URL}/glossary/${slug}`,
    ]);
    // The trail the markup describes is on the page, and so is the way back.
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain(`href="/glossary#${slug}"`);
    expect(html).not.toContain("\u2014");
  });
});
