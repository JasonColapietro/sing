import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/singers-data", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/singers-data")>();
  return {
    ...original,
    SINGERS: [...original.SINGERS, {
      ...original.SINGERS[0],
      slug: "future-public-singer",
      name: "Future Public Singer",
    }],
  };
});

import { renderToStaticMarkup } from "react-dom/server";
import SingerPage, { generateMetadata } from "@/app/singers/[slug]/page";
import sitemap from "@/app/sitemap";
import { getSingerEvidence, isSingerReviewed } from "@/lib/singer-evidence";
import { INDEXABLE_ROBOTS } from "@/lib/robots-meta";
import { SITE_URL } from "@/lib/site";

// A new published record must not inherit a past review confirmation, and its
// actual pending status must never silently exclude it from public discovery.
describe("future published singer indexing", () => {
  it("keeps a new pending profile indexable and included in the sitemap", async () => {
    const slug = "future-public-singer";
    expect(getSingerEvidence(slug)).toEqual({ status: "pending", sources: [] });
    expect(isSingerReviewed(slug)).toBe(false);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(metadata.robots).toEqual(INDEXABLE_ROBOTS);
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/singers/${slug}`);
    expect(sitemap().filter((entry) => entry.url === `${SITE_URL}/singers/${slug}`)).toHaveLength(1);
  });

  it("answers the vocal-range question on a pending profile, naming its evidence limit", async () => {
    const slug = "future-public-singer";
    const html = renderToStaticMarkup(await SingerPage({ params: Promise.resolve({ slug }) }));
    const heading = html.indexOf('id="vocal-range"');
    expect(heading).toBeGreaterThan(-1);
    expect(html.slice(heading, heading + 200)).toContain("What is the vocal range of Future Public Singer?");
    const answer = html.slice(html.indexOf("</h2>", heading), html.indexOf("</p>", heading));
    expect(answer).toContain("Future Public Singer");
    expect(answer).toMatch(/[A-G]#?\d.* to [A-G]#?\d/);
    expect(answer).toContain("neither note is a verified limit");
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
    expect(ld).toContain("What is the vocal range of Future Public Singer?");
    expect(ld).toContain("neither note is a verified limit");
  });
});
