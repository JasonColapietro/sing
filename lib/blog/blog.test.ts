import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import sitemap from "@/app/sitemap";
import { MEDIA_LINE } from "@/components/blog/article-body";
import { labelToMidi } from "@/lib/audio/notes";
import { POSTS, relatedPosts } from "@/lib/blog";
import { MAX_DESCRIPTION, MAX_TITLE_BODY } from "@/lib/meta-fit";
import { SITE_URL } from "@/lib/site";

/**
 * The Singer's Column contract. A post is data, so everything a reviewer would
 * check by eye is checked here: the SEO fields fit, every media directive
 * resolves, every internal link lands on a real page, and the article is long
 * enough to be worth ranking.
 */

const ROUTES = new Set(sitemap().map((e) => e.url.replace(SITE_URL, "") || "/"));
/** Real rooms that are noindexed or query-addressed, so not in the sitemap. */
const EXTRA_ROUTES = new Set(["/range", "/warmups", "/studio", "/pro"]);

function internalPath(href: string): string {
  return href.split("#")[0].split("?")[0] || "/";
}

function bodyLinks(body: string): string[] {
  return [...body.matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
}

/** The Suede estate: suedeai.ai subdomains, GuitarHub by Suede AI and Suede Social. */
const SIBLING_HOSTS = /^https:\/\/(([a-z0-9-]+\.)?suedeai\.(ai|org)|guitarhub\.org|suede\.social)(\/|$)/;

describe("blog posts", () => {
  it("links every guide from a peer when its category has multiple guides", () => {
    const incoming = new Set(POSTS.flatMap((p) => relatedPosts(p).map((link) => link.slug)));
    for (const post of POSTS) {
      expect(relatedPosts(post)).not.toContain(post);
      if (POSTS.some((p) => p.slug !== post.slug && p.category === post.category)) {
        expect(incoming.has(post.slug), post.slug).toBe(true);
      }
    }
  });

  it("has at least eight posts with unique slugs, titles and primary keywords", () => {
    expect(POSTS.length).toBeGreaterThanOrEqual(8);
    for (const key of ["slug", "title", "seoTitle", "description", "primaryKeyword"] as const) {
      expect(new Set(POSTS.map((p) => p[key])).size, key).toBe(POSTS.length);
    }
  });

  it.each(POSTS.map((p) => [p.slug, p]))("%s meets the post contract", (_slug, post) => {
    expect(post.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(post.seoTitle.length, "seoTitle").toBeLessThanOrEqual(MAX_TITLE_BODY);
    expect(post.description.length, "description").toBeGreaterThanOrEqual(70);
    expect(post.description.length, "description").toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(post.keywords[0]).toBe(post.primaryKeyword);
    expect(post.keywords.length).toBeGreaterThanOrEqual(3);
    expect(post.keywords.length).toBeLessThanOrEqual(9);
    for (const k of post.keywords) {
      expect(k, k).toBe(k.toLowerCase());
      expect(k, k).not.toMatch(/[,.:;!?"()']/);
      expect(k, k).not.toMatch(/suede/);
    }
    // The primary keyword is in the H1 and the <title>, in some word order.
    const words = post.primaryKeyword.split(" ").filter((w) => w.length > 3);
    for (const w of words) {
      expect(post.title.toLowerCase(), `title has "${w}"`).toContain(w);
    }
    expect(post.published <= post.updated).toBe(true);
    expect(post.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const wordCount = post.body.split(/\s+/).filter(Boolean).length;
    expect(wordCount, "body words").toBeGreaterThanOrEqual(1200);
    expect(post.readMinutes).toBe(Math.max(1, Math.round((wordCount + post.answer.split(/\s+/).length) / 230)));
    expect((post.body.match(/^## /gm) ?? []).length, "h2 sections").toBeGreaterThanOrEqual(4);
    expect(post.body, "no h1 in body").not.toMatch(/^# /m);

    // Media: every directive resolves, every asset is placed, and each post has both kinds.
    const directives = post.body
      .split("\n")
      .map((l) => MEDIA_LINE.exec(l.trim()))
      .filter((m): m is RegExpExecArray => m !== null);
    const used = new Set(directives.map((m) => `${m[1]}:${m[2]}`));
    for (const m of directives) {
      const pool = m[1] === "infographic" ? post.infographics : post.videos;
      expect(pool[m[2]], `${m[1]} ${m[2]}`).toBeDefined();
    }
    for (const key of Object.keys(post.infographics)) expect(used.has(`infographic:${key}`), key).toBe(true);
    for (const key of Object.keys(post.videos)) expect(used.has(`video:${key}`), key).toBe(true);
    expect(Object.keys(post.infographics).length, "infographics").toBeGreaterThanOrEqual(2);
    expect(Object.keys(post.videos).length, "videos").toBeGreaterThanOrEqual(1);
    for (const v of Object.values(post.videos)) expect(v.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
    for (const g of Object.values(post.infographics)) {
      if (g.kind === "range") {
        for (const s of g.spans) {
          expect(labelToMidi(s.low), s.low).not.toBeNull();
          expect(labelToMidi(s.high), s.high).not.toBeNull();
          expect(labelToMidi(s.high)!, s.label).toBeGreaterThan(labelToMidi(s.low)!);
        }
      }
      if (g.kind === "compare") for (const r of g.rows) expect(r.cells.length, r.label).toBe(g.columns.length);
    }

    // Links: internal ones land on real pages; external ones stay in the Suede estate.
    const internal = [...bodyLinks(post.body), ...post.related.map((l) => l.href), post.cta.href].filter((h) =>
      h.startsWith("/"),
    );
    expect(internal.length, "internal links").toBeGreaterThanOrEqual(6);
    for (const h of internal) {
      const path = internalPath(h);
      expect(ROUTES.has(path) || EXTRA_ROUTES.has(path), h).toBe(true);
    }
    for (const l of post.related) {
      if (!l.href.startsWith("/")) expect(l.href, l.href).toMatch(SIBLING_HOSTS);
    }
    expect(post.related.length).toBeGreaterThanOrEqual(4);
    expect(post.faq.length).toBeGreaterThanOrEqual(4);

    // A HowTo restates a routine the body teaches, with the duration the body names.
    if (post.howTo) {
      expect(post.howTo.totalTime).toMatch(/^PT\d+M$/);
      const minutes = Number(post.howTo.totalTime.slice(2, -1));
      expect(post.body, "body names the HowTo's duration").toMatch(new RegExp(`\\b${minutes}-minute\\b`));
      expect(post.howTo.steps.length, "howTo steps").toBeGreaterThanOrEqual(3);
      for (const s of post.howTo.steps) {
        expect(s.name.length, s.name).toBeGreaterThan(0);
        expect(s.text.length, s.name).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("marks up a routine post's HowTo inside the article's graph", async () => {
    const withHowTo = POSTS.filter((p) => p.howTo);
    expect(withHowTo.length).toBeGreaterThanOrEqual(1);
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Page } = await import("@/app/guides/[slug]/page");
    for (const post of withHowTo) {
      const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: post.slug }) }));
      const json = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1];
      const graph = JSON.parse(json)["@graph"] as Array<Record<string, unknown>>;
      const url = `${SITE_URL}/guides/${post.slug}`;
      const howTo = graph.find((n) => n["@type"] === "HowTo")!;
      expect(howTo["@id"]).toBe(`${url}#howto`);
      expect(howTo.totalTime).toBe(post.howTo!.totalTime);
      expect((howTo.step as unknown[]).length).toBe(post.howTo!.steps.length);
      const article = graph.find((n) => n["@type"] === "Article")!;
      expect(article.hasPart).toEqual({ "@id": `${url}#howto` });
    }
    // Posts without a routine carry no HowTo.
    const plain = POSTS.find((p) => !p.howTo)!;
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: plain.slug }) }));
    expect(html).not.toContain('"@type":"HowTo"');
  });

  it("offers the guide's CTA right after the short answer, ahead of the body and FAQ", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Page } = await import("@/app/guides/[slug]/page");
    for (const post of POSTS) {
      const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: post.slug }) }));
      const answer = html.indexOf("The short answer");
      const top = html.indexOf('data-guide-cta="top"');
      const faq = html.indexOf('id="faq-heading"');
      expect(answer, post.slug).toBeGreaterThan(-1);
      expect(top, post.slug).toBeGreaterThan(answer);
      expect(top, post.slug).toBeLessThan(faq);
      const block = html.slice(top, html.indexOf("</div>", html.indexOf("</p>", top)));
      const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");
      expect(block, post.slug).toContain(`href="${esc(post.cta.href)}"`);
      expect(block, post.slug).toContain(esc(post.cta.label));
    }
  });

  it("prints the short answer once: no body section restates it under a label heading", () => {
    const words = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3));
    for (const post of POSTS) {
      for (const line of post.body.split("\n")) {
        expect(line, post.slug).not.toMatch(/^##+ .*(short (answer|version)|in one paragraph)/i);
      }
      const first = post.body.split("\n").map((l) => l.trim()).find((l) => l && !/^(#|\||::|-|>|\d+\.)/.test(l)) ?? "";
      const a = words(post.answer);
      const b = words(first);
      const shared = [...a].filter((w) => b.has(w)).length / a.size;
      expect(shared, `${post.slug} first paragraph repeats the answer box`).toBeLessThan(0.5);
    }
  });

  it("shows every HowTo step's text on the page and renders numbered lists as <ol>", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { default: Page } = await import("@/app/guides/[slug]/page");
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
    for (const post of POSTS) {
      const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ slug: post.slug }) }));
      for (const step of post.howTo?.steps ?? []) expect(html, `${post.slug}: ${step.name}`).toContain(esc(step.text));
      if (post.body.split("\n").some((l) => /^\d+\.\s/.test(l))) {
        expect(html, post.slug).toMatch(/<ol\b/);
        expect(html, post.slug).not.toMatch(/<p[^>]*>1\. [^<]*\s2\. /);
      }
      expect(html, post.slug).not.toContain("i.ytimg.com");
    }
  });

  it("points the self-teaching guide's 12-week plan at the 12-week program", () => {
    const post = POSTS.find((p) => p.slug === "how-to-teach-yourself-to-sing")!;
    expect(post.body).toContain("](/programs?program=measured-voice-12w)");
  });
});
