import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { generateMetadata } from "@/app/songs/[slug]/page";
import sitemap from "@/app/sitemap";
import { PRO_SONGS, SONGS } from "@/components/songs/data";
import { canonicalSongSlug } from "./song-canonical";
import { SITE_URL } from "./site";

/**
 * A melody with a phrase page and a longer arrangement has one canonical URL,
 * the melody's own page, and the sitemap lists only that one.
 */
describe("song page canonicals", () => {
  const pairs = SONGS.filter((s) => s.arrangementOf).map((full) => ({
    full,
    phrase: SONGS.find((s) => s.id === full.arrangementOf),
  }));

  it("has pairs to check", () => {
    expect(pairs.length).toBeGreaterThan(0);
  });

  it.each(pairs.map(({ full, phrase }) => [phrase?.slug, full.slug]))(
    "%s is canonical for %s",
    async (phraseSlug, fullSlug) => {
      expect(phraseSlug).toBeDefined();
      const phraseMeta = await generateMetadata({ params: Promise.resolve({ slug: phraseSlug! }) });
      const fullMeta = await generateMetadata({ params: Promise.resolve({ slug: fullSlug! }) });
      expect(phraseMeta.alternates?.canonical).toBe(`${SITE_URL}/songs/${phraseSlug}`);
      expect(fullMeta.alternates?.canonical).toBe(`${SITE_URL}/songs/${phraseSlug}`);
      const urls = sitemap().map(({ url }) => url);
      expect(urls).toContain(`${SITE_URL}/songs/${phraseSlug}`);
      expect(urls).not.toContain(`${SITE_URL}/songs/${fullSlug}`);
    },
  );

  it("leaves every other song self-canonical and never crosses the free and Pro tiers", () => {
    for (const song of [...SONGS, ...PRO_SONGS]) {
      const canonical = canonicalSongSlug(song);
      if (canonical === song.slug) continue;
      const target = [...SONGS, ...PRO_SONGS].find((s) => s.slug === canonical)!;
      expect(song.arrangementOf).toBe(target.id);
      expect(SONGS.includes(target)).toBe(SONGS.includes(song));
    }
  });
});
