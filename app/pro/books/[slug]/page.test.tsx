import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bookActionPath, LIBRARY_BOOKS, LIBRARY_NODES } from "@/lib/library-schema";
import { MONTHLY_SIGNUP_END } from "@/lib/pro-shared";
import { SITE_URL } from "@/lib/site";
import BookActionPage, { generateMetadata } from "./page";

vi.mock("server-only", () => ({}));
const member = vi.hoisted(() => ({ active: false }));
vi.mock("@/lib/pro", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/pro")>()),
  useProState: () => ({ active: member.active, plan: member.active ? "monthly" : null }),
}));

describe("Book Actions landing pages", () => {
  afterEach(() => {
    member.active = false;
    vi.restoreAllMocks();
  });

  it.each(LIBRARY_BOOKS)("uses the actual cover dimensions for $slug in Open Graph", async ({ slug, title }) => {
    const cover = `/covers/${slug}.webp`;
    const { width, height } = await sharp(`public${cover}`).metadata();
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.openGraph?.images).toEqual([
      { url: `${SITE_URL}${cover}`, alt: title, width, height },
    ]);
  });

  it.each(LIBRARY_BOOKS)("offers $title directly and unlocks its own PDF for members", async ({ slug, title }) => {
    vi.spyOn(Date, "now").mockReturnValue(MONTHLY_SIGNUP_END - 1);
    const props = { params: Promise.resolve({ slug }) };
    const url = `${SITE_URL}${bookActionPath(slug)}`;
    expect((await generateMetadata(props)).alternates?.canonical).toBe(url);
    const page = await BookActionPage(props);
    const html = renderToStaticMarkup(page);
    expect(html.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1]).toBe(title);
    expect(html).toContain(`src="/covers/${slug}.webp"`);
    expect(html).toContain("Subscribe for $4.99/month");
    expect(html).toContain("Get lifetime Pro: $79 once");
    expect(html).not.toContain("Download the PDF");
    member.active = true;
    const owned = renderToStaticMarkup(page);
    expect(owned).toContain(`aria-label="Download the PDF of ${title}"`);
    expect(owned).not.toContain("Subscribe for $4.99/month");
  });

  it.each([
    ["the-measured-voice", "vocal practice", "/book/reading-the-range-test"],
    ["the-voice-atlas", "vocal range", "/atlas/how-to-read-an-entry"],
    ["finding-the-note", "intervals", "/ear-training"],
    ["inside-the-beat", "rhythm", "/tools"],
    ["making-a-song-your-own", "lyrics", "/recorder"],
  ])("helps a singer try %s with the matching public resource", async (slug, topic, href) => {
    const page = await BookActionPage({ params: Promise.resolve({ slug }) });
    for (const active of [false, true]) {
      member.active = active;
      const markup = renderToStaticMarkup(page);
      const section = markup.match(/<section[^>]*aria-labelledby="practice-title"[^>]*>([\s\S]*?)<\/section>/)?.[1];
      expect(section).toBeDefined();
      expect(section).toMatch(/<h2 id="practice-title"/);
      expect(section?.toLowerCase()).toContain(topic);
      expect(section).toContain(`href="${href}"`);
      expect(section).not.toContain("/api/");
      expect(markup.indexOf('id="practice-title"')).toBeGreaterThan(
        markup.indexOf(active ? "Download the PDF" : 'id="buy"'),
      );
    }
  });

  it("keeps the lifetime action when monthly signup closes", async () => {
    vi.spyOn(Date, "now").mockReturnValue(MONTHLY_SIGNUP_END);
    const page = await BookActionPage({ params: Promise.resolve({ slug: LIBRARY_BOOKS[0].slug }) });
    const html = renderToStaticMarkup(page);
    expect(html).not.toContain("Subscribe for $4.99/month");
    expect(html).toContain("Get lifetime Pro: $79 once");
  });

  it("gives each @id one URL: the edition keeps its own, the lander is its own WebPage", async () => {
    const editions = new Map(LIBRARY_NODES.map((n) => [n["@id"], n.url]));
    for (const { slug } of LIBRARY_BOOKS) {
      const html = renderToStaticMarkup(await BookActionPage({ params: Promise.resolve({ slug }) }));
      const raw = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1];
      const graph = JSON.parse(raw)["@graph"] as Array<Record<string, unknown>>;
      const pageUrl = `${SITE_URL}${bookActionPath(slug)}`;
      for (const node of graph) {
        const id = node["@id"] as string;
        if (editions.has(id)) expect(node.url, slug).toBe(editions.get(id));
        else expect(node.url, slug).toBe(pageUrl);
      }
      const page = graph.find((n) => n["@type"] === "WebPage")!;
      expect(page["@id"]).toBe(`${pageUrl}#webpage`);
      expect(editions.has((page.mainEntity as { "@id": string })["@id"])).toBe(true);
    }
  });

  it("rejects unknown editions", async () => {
    await expect(BookActionPage({ params: Promise.resolve({ slug: "unknown" }) })).rejects.toThrow(/404/);
  });
});
