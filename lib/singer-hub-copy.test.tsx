import { postBySlug, postPath } from "@/lib/blog";
/**
 * Binds `lib/singer-hub-copy.ts` to the genre and voice-type hubs.
 *
 * The 2026-10-03 sweep found 36 hub pairs that a search engine could not tell
 * apart, because every hub was one template with a word swapped. These checks
 * run on the rendered HTML and the real metadata, so a hub that loses its own
 * intro, or two hubs that drift back to the same title or description, fail
 * here rather than in the next sweep.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import GenrePage, { generateMetadata as genreMetadata } from "@/app/singers/genre/[genre]/page";
import VoiceTypePage, {
  generateMetadata as voiceMetadata,
} from "@/app/singers/voice-type/[type]/page";
import { GENRE_HUB_COPY, VOICE_TYPE_HUB_COPY, type HubCopy } from "@/lib/singer-hub-copy";
import { HUB_GENRES, VOICE_KINDS, genreSlug, rangeLabel, singersByGenre, singersByVoiceType, voiceTypeSlug } from "@/lib/singers";
import { SITE_URL } from "@/lib/site";

const GENRE_SLUGS = HUB_GENRES.map(genreSlug);
const VOICE_SLUGS = VOICE_KINDS.map(voiceTypeSlug);

/** The sweep's worst pairs, kept as named regressions on top of the all-pairs check. */
const SWEEP_PAIRS: Array<[string, string]> = [
  ["/singers/genre/j-pop", "/singers/genre/k-pop"],
  ["/singers/genre/k-pop", "/singers/genre/pop"],
  ["/singers/genre/j-pop", "/singers/genre/pop"],
  ["/singers/genre/hard-rock", "/singers/genre/rock"],
  ["/singers/genre/randb", "/singers/genre/soul"],
  ["/singers/genre/pop", "/singers/genre/synth-pop"],
  ["/singers/voice-type/bass", "/singers/voice-type/bass-baritone"],
  ["/singers/voice-type/baritone", "/singers/voice-type/bass-baritone"],
  ["/singers/voice-type/mezzo-soprano", "/singers/voice-type/soprano"],
];

function text(html: string): string {
  return html
    .replace(/<(?:script|style)\b[\s\S]*?<\/(?:script|style)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;|&apos;|&rsquo;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

/** Hub titles are `{ absolute }` objects so they own the full 60 characters. */
function metaTitle(title: unknown): string {
  return title && typeof title === "object" && "absolute" in title
    ? String((title as { absolute: unknown }).absolute)
    : String(title);
}

async function hubs() {
  const out = new Map<string, { title: string; description: string; html: string }>();
  for (const genre of GENRE_SLUGS) {
    const meta = await genreMetadata({ params: Promise.resolve({ genre }) });
    out.set(`/singers/genre/${genre}`, {
      title: metaTitle(meta.title),
      description: String(meta.description),
      html: renderToStaticMarkup(await GenrePage({ params: Promise.resolve({ genre }) })),
    });
  }
  for (const type of VOICE_SLUGS) {
    const meta = await voiceMetadata({ params: Promise.resolve({ type }) });
    out.set(`/singers/voice-type/${type}`, {
      title: metaTitle(meta.title),
      description: String(meta.description),
      html: renderToStaticMarkup(await VoiceTypePage({ params: Promise.resolve({ type }) })),
    });
  }
  return out;
}

/** Rendering all 37 hubs is slow; the tests below share one pass. */
let rendered: ReturnType<typeof hubs> | undefined;
function allHubs() {
  rendered ??= hubs();
  return rendered;
}

const ALL_COPY: Array<[string, HubCopy]> = [
  ...Object.entries(GENRE_HUB_COPY),
  ...Object.entries(VOICE_TYPE_HUB_COPY).map(([v, c]) => [voiceTypeSlug(v as never), c] as [string, HubCopy]),
];

describe("hub copy coverage", () => {
  it("has an entry for every generated hub and none for a hub that does not exist", () => {
    expect(Object.keys(GENRE_HUB_COPY).sort()).toEqual([...GENRE_SLUGS].sort());
    expect(Object.keys(VOICE_TYPE_HUB_COPY).sort()).toEqual([...VOICE_KINDS].sort());
  });

  it("points every contrast at a real sibling hub of the same kind", () => {
    for (const [slug, copy] of Object.entries(GENRE_HUB_COPY)) {
      expect(GENRE_SLUGS, slug).toContain(copy.neighbour);
      expect(copy.neighbour, slug).not.toBe(slug);
      expect(copy.contrast, slug).toContain("{link}");
    }
    for (const [voice, copy] of Object.entries(VOICE_TYPE_HUB_COPY)) {
      expect(VOICE_SLUGS, voice).toContain(copy.neighbour);
      expect(copy.neighbour, voice).not.toBe(voiceTypeSlug(voice as never));
      expect(copy.contrast, voice).toContain("{link}");
    }
  });

  it("gives no two hubs the same intro, contrast, title tag or summary", () => {
    for (const field of ["intro", "contrast", "titleTag", "summary"] as const) {
      const seen = new Map<string, string>();
      for (const [slug, copy] of ALL_COPY) {
        const value = copy[field].toLowerCase();
        expect(seen.get(value), `${slug} repeats ${field} of ${seen.get(value)}`).toBeUndefined();
        seen.set(value, slug);
      }
    }
  });

  it("names every pre-2010s singer the Afrobeats hub lists, since its intro dates the genre to the 2010s", () => {
    // The intro defines Afrobeats as 2010s West African pop, so each older
    // profile the hub carries has to be accounted for by name, or the page
    // lists singers its own definition excludes.
    const intro = GENRE_HUB_COPY.afrobeats.intro;
    const older = singersByGenre("Afrobeats").filter((s) => s.activeFrom < 2010);
    expect(older.length).toBeGreaterThan(0);
    for (const s of older) expect(intro, s.name).toContain(s.name);
  });

  it("names the earlier chest-voice shift wherever a female hub prints its belt-or-mix zone", () => {
    // VOICE_TYPE_PASSAGGIO's female zones are the commercial belt-or-mix break,
    // several notes above the first shift out of chest voice. A hub that prints
    // only the higher zone tells a woman who breaks at F4 she is in the wrong
    // category; the atlas and the book name both, and so must the hubs.
    for (const voice of ["Contralto", "Mezzo-soprano", "Soprano"] as const) {
      const intro = VOICE_TYPE_HUB_COPY[voice].intro;
      if (!intro.includes("{pLow}")) continue;
      expect(intro, voice).toContain("belt-or-mix transition");
      expect(intro, voice).toContain("E4 to G4");
    }
  });

  it("keeps an intro plus contrast to two to four sentences, with no em dashes", () => {
    for (const [slug, copy] of ALL_COPY) {
      const sentences = `${copy.intro} ${copy.contrast}`.split(/(?<=[.!?])\s+(?=[A-Z{])/);
      expect(sentences.length, slug).toBeGreaterThanOrEqual(2);
      expect(sentences.length, slug).toBeLessThanOrEqual(4);
      for (const value of Object.values(copy)) expect(value, slug).not.toContain("—");
    }
  });
});

describe("rendered hubs", () => {
  it(
    "print their own intro and link the neighbour, with distinct titles and descriptions",
    async () => {
      const pages = await allHubs();

      for (const [slug, copy] of Object.entries(GENRE_HUB_COPY)) {
        const page = pages.get(`/singers/genre/${slug}`)!;
        expect(text(page.html), slug).toContain(copy.intro);
        expect(postBySlug(copy.practice.slug), slug).toBeDefined();
        expect(page.html, slug).toContain(`href="${postPath(copy.practice)}"`);
        expect(text(page.html), slug).toContain(copy.practice.drill);
        expect(page.html, slug).toContain(`href="/singers/genre/${copy.neighbour}"`);
        expect(page.title, slug).toContain(copy.titleTag);
        expect(page.description, slug).toContain(copy.summary);
      }
      for (const [voice, copy] of Object.entries(VOICE_TYPE_HUB_COPY)) {
        const page = pages.get(`/singers/voice-type/${voiceTypeSlug(voice as never)}`)!;
        // Tokens are filled from REFERENCE_BANDS, so compare the fixed prefix.
        expect(text(page.html), voice).toContain(copy.intro.split("{")[0].trim());
        expect(text(page.html), voice).not.toMatch(/\{(low|high|pLow|pHigh|link)\}/);
        expect(page.html, voice).toContain(`href="/singers/voice-type/${copy.neighbour}"`);
        expect(page.title, voice).toContain(copy.titleTag);
        expect(page.description, voice).toContain(copy.summary);
      }

      const titles = new Map<string, string>();
      const descriptions = new Map<string, string>();
      for (const [href, page] of pages) {
        expect(titles.get(page.title), `${href} shares a title`).toBeUndefined();
        expect(descriptions.get(page.description), `${href} shares a description`).toBeUndefined();
        titles.set(page.title, href);
        descriptions.set(page.description, href);
      }

      for (const [a, b] of SWEEP_PAIRS) {
        expect(pages.get(a)!.title, `${a} vs ${b}`).not.toBe(pages.get(b)!.title);
        expect(pages.get(a)!.description, `${a} vs ${b}`).not.toBe(pages.get(b)!.description);
      }
    },
    60_000,
  );
});

describe("hub snippets, next steps and structured data", () => {
  it.each([
    ["Contralto", "F3–F5", ["amy-winehouse", "nina-simone"]],
    ["Mezzo-soprano", "A3–A5", ["adele", "olivia-rodrigo"]],
    ["Tenor", "C3–C5", ["jeff-buckley", "luciano-pavarotti"]],
  ] as const)("counts %s profiles and links reported examples before the chart", async (voice, band, slugs) => {
    const list = singersByVoiceType(voice);
    const page = (await allHubs()).get(`/singers/voice-type/${voiceTypeSlug(voice)}`)!;
    expect(page.title.toLowerCase()).toContain(`${list.length} ${voice.toLowerCase()} singers`);
    expect(page.title.length).toBeLessThanOrEqual(60);
    expect(page.description).toContain(`conventional ${band}`);
    expect(page.description).toContain(`reported catalog ranges for ${list.length}`);
    expect(page.html.match(/id="range-chart"/g)).toHaveLength(1);
    const beforeChart = page.html.slice(0, page.html.indexOf('id="range-chart"'));
    expect(beforeChart).toContain('href="#range-chart"');
    expect(beforeChart).toContain(`See all ${list.length} singers`);
    const examples = beforeChart.split('id="range-examples"')[1].split("</section>")[0];
    for (const slug of slugs) {
      const singer = list.find((s) => s.slug === slug)!;
      expect(examples).toContain(`href="/singers/${slug}"`);
      expect(examples).toContain(singer.name);
      expect(examples).toContain(rangeLabel(singer));
    }
    if (voice === "Mezzo-soprano") expect(examples).toContain("Evidence disputed");
    if (voice === "Contralto") expect(examples).toContain("Catalog estimate");
  });

  it("leaves the soprano comparison page out of the title test", async () => {
    const page = (await allHubs()).get("/singers/voice-type/soprano")!;
    expect(page.title).toBe("Famous Soprano Vocal Ranges: The Highest Female Voice");
    expect(page.html).not.toContain('id="range-examples"');
  });

  it(
    "keeps the singer count and note span in every description",
    async () => {
      // fitDescription drops a whole trailing sentence once the total passes
      // 155 characters, which used to leave 14 hubs with only their summary.
      for (const [href, page] of await allHubs()) {
        expect(page.description, href).toMatch(/\bcatalog ranges\b/i);
        expect(page.description, href).toMatch(/\b\d+ (famous )?[A-Za-z&-]+/);
        expect(page.description, href).toMatch(/\b[A-G]#?\d\b/);
        expect(page.description.length, href).toBeLessThanOrEqual(155);
      }
    },
    60_000,
  );

  it(
    "offers the range test from the page header of every hub",
    async () => {
      for (const [href, page] of await allHubs()) {
        const main = page.html.match(/<main\b[\s\S]*?<\/main>/)?.[0] ?? "";
        const header = main.slice(0, main.search(/<h2\b/));
        expect(header, href).toContain('href="/range?mode=range#start"');
      }
    },
    60_000,
  );

  it(
    "joins the site and publisher entities instead of declaring a second WebSite",
    async () => {
      for (const [href, page] of await allHubs()) {
        const json = page.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] ?? "";
        expect(json, href).toContain(`"isPartOf":{"@id":"${SITE_URL}/#website"}`);
        const nodes: Record<string, unknown>[] = [];
        const walk = (value: unknown): void => {
          if (Array.isArray(value)) value.forEach(walk);
          else if (value && typeof value === 'object') {
            nodes.push(value as Record<string, unknown>);
            Object.values(value).forEach(walk);
          }
        };
        walk(JSON.parse(json));
        const publisher = nodes.find((node) => node['@id'] === 'https://suedeai.ai/#organization' && node['@type'] === 'Organization');
        expect(publisher, href).toMatchObject({
          name: 'Suede',
          parentOrganization: { name: 'JC Investment Group LLC' },
          address: { streetAddress: '138 Victorian Lane' },
          hasMerchantReturnPolicy: { merchantReturnDays: 90 },
        });
        expect(json, href).not.toContain('"@type":"WebSite"');
      }
    },
    60_000,
  );

  it(
    "pluralises voice labels properly",
    async () => {
      for (const [href, page] of await allHubs()) {
        expect(text(page.html), href).not.toMatch(/\bbasss\b/);
      }
    },
    60_000,
  );

  it(
    "links the genres that share the most singers, not the alphabetically first",
    async () => {
      const pages = await allHubs();
      const chips = (href: string) => {
        const html = pages.get(href)!.html;
        const browse = html.slice(html.indexOf("Browse another way"));
        return [...browse.matchAll(/href="\/singers\/genre\/([a-z0-9-]+)"/g)].map((m) => m[1]);
      };
      expect(chips("/singers/genre/metal")).toContain("rock");
      expect(chips("/singers/genre/k-pop")).toContain("pop");
      expect(chips("/singers/genre/pop")).toContain("randb");
      expect(chips("/singers/genre/pop")).toContain("rock");
    },
    60_000,
  );
});

describe("hubs that describe each other", () => {
  it("does not call hard rock clean on the Metal hub while the Hard Rock hub defines it by distortion", () => {
    const metal = GENRE_HUB_COPY.metal.contrast;
    const hardRock = `${GENRE_HUB_COPY["hard-rock"].intro} ${GENRE_HUB_COPY["hard-rock"].summary}`;
    expect(hardRock).toContain("often with deliberate distortion");
    expect(metal).not.toMatch(/\bclean\b/);
    // The same hedge as the Hard Rock hub's own "often".
    expect(metal).toContain("often with some distortion");
  });
});
