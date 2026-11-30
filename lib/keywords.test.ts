import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  HEAD_TERM_OWNERS,
  MAX_TERMS,
  ROUTE_KEYWORDS,
  chapterKeywords,
  lessonKeywords,
  normalizeKeywords,
  popSongKeywords,
  singerGenreKeywords,
  singerKeywords,
  singerVoiceTypeKeywords,
  songKeywords,
  vsKeywords,
  alternativesKeywords,
  blogPostKeywords,
} from "@/lib/keywords";
import { POSTS as BLOG_POSTS } from "@/lib/blog";
import { COMPETITORS } from "@/lib/comparisons";
import { HUB_GENRES, SINGERS, VOICE_KINDS } from "@/lib/singers";
import { ALL_SONGS } from "@/components/songs/data";
import { POP_SONGS } from "@/lib/pop-songs";
import { BOOK_CONTENTS } from "@/lib/book-data";
import { ATLAS_CONTENTS } from "@/lib/atlas-data";
import { LESSONS } from "@/lib/lesson-data";
import { COURSE } from "@/lib/voice-lessons";

const APP_DIR = join(__dirname, "..", "app");

/** Auth-only routes: Clerk sign-in/up are noindex and carry no search intent. */
const SKIP = [/^sign-in\//, /^sign-up\//];

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return pageFiles(p);
    return name === "page.tsx" ? [p] : [];
  });
}

describe("meta keywords guard", () => {
  const pages = pageFiles(APP_DIR).filter(
    (p) => !SKIP.some((re) => re.test(relative(APP_DIR, p))),
  );

  it("finds the routed pages", () => {
    expect(pages.length).toBeGreaterThan(30);
  });

  it.each(pages.map((p) => [relative(APP_DIR, p), p]))(
    "%s sets keywords from lib/keywords",
    (_rel, file) => {
      const src = readFileSync(file, "utf8");
      expect(src).toMatch(/from "@\/lib\/keywords"/);
      expect(src).toMatch(/\bkeywords:\s*\w+Keywords\(/);
    },
  );

  it("root layout sets default keywords", () => {
    const src = readFileSync(join(APP_DIR, "layout.tsx"), "utf8");
    expect(src).toMatch(/\bkeywords:\s*routeKeywords\("\/"\)/);
  });
});

/** Every keyword list the site stamps, keyed by route, built from the real data. */
function allPageKeywords(): Record<string, readonly string[]> {
  const out: Record<string, readonly string[]> = { ...ROUTE_KEYWORDS };
  for (const s of SINGERS) out[`/singers/${s.slug}`] = singerKeywords(s);
  for (const g of HUB_GENRES) out[`/singers/genre/${g}`] = singerGenreKeywords(g);
  for (const v of VOICE_KINDS) out[`/singers/voice-type/${v}`] = singerVoiceTypeKeywords(v);
  for (const s of ALL_SONGS) out[`/songs/${s.slug}`] = songKeywords(s);
  for (const s of POP_SONGS) out[`/can-you-sing/${s.slug}`] = popSongKeywords(s);
  for (const c of COMPETITORS) {
    out[`/compare/suede-sing-vs-${c.slug}`] = vsKeywords(c.name);
    out[`/compare/${c.slug}-alternatives`] = alternativesKeywords(c.name);
  }
  for (const p of BLOG_POSTS) out[`/guides/${p.slug}`] = blogPostKeywords(p);
  for (const c of BOOK_CONTENTS) out[`/book/${c.slug}`] = chapterKeywords(c.searchTitle || c.title, "book");
  for (const c of ATLAS_CONTENTS) out[`/atlas/${c.slug}`] = chapterKeywords(c.title, "atlas");
  const moduleNames = new Map<string, string>();
  for (const st of COURSE) {
    out[`/learn/voice/${st.slug}`] = lessonKeywords({ name: st.catalog.name });
    for (const m of st.modules) {
      moduleNames.set(`${st.slug}/${m.slug}`, m.catalog.name);
      out[`/learn/voice/${st.slug}/${m.slug}`] = lessonKeywords({
        name: m.catalog.name,
        skill: m.catalog.skill,
      });
    }
  }
  for (const l of LESSONS) {
    out[`/learn/voice/${l.stageSlug}/${l.moduleSlug}/${l.slug}`] = lessonKeywords({
      name: l.title,
      group: moduleNames.get(`${l.stageSlug}/${l.moduleSlug}`),
    });
  }
  return out;
}

describe("keyword map", () => {
  const pages = allPageKeywords();

  it("covers the data-driven pages too", () => {
    expect(Object.keys(pages).length).toBeGreaterThan(500);
  });

  it("every list has 3-10 lowercase, deduped, punctuation-free terms and at most one brand term", () => {
    for (const [route, terms] of Object.entries(pages)) {
      const min = route === "/contact" ? 2 : 3;
      expect(terms.length, route).toBeGreaterThanOrEqual(min);
      expect(terms.length, route).toBeLessThanOrEqual(MAX_TERMS);
      expect(terms.every((t) => t === t.toLowerCase()), route).toBe(true);
      expect(new Set(terms).size, route).toBe(terms.length);
      expect(terms.filter((t) => /[,.:;!?"()]/.test(t)), route).toEqual([]);
      expect(terms.filter((t) => t.includes("suede")).length, route).toBeLessThanOrEqual(1);
    }
  });

  it("static route lists carry exactly one brand term", () => {
    for (const [route, terms] of Object.entries(ROUTE_KEYWORDS)) {
      expect(terms.filter((t) => t.includes("suede")).length, route).toBe(1);
    }
  });

  it("each head term appears only on its owner page, and the owner leads with one", () => {
    for (const [term, owner] of Object.entries(HEAD_TERM_OWNERS)) {
      const carriers = Object.entries(pages)
        .filter(([, terms]) => terms.includes(term))
        .map(([route]) => route);
      expect(carriers, term).toEqual([owner]);
    }
    for (const owner of new Set(Object.values(HEAD_TERM_OWNERS))) {
      expect(HEAD_TERM_OWNERS[pages[owner][0]], owner).toBe(owner);
    }
  });

  it("singer pages carry no song-title terms", () => {
    for (const s of SINGERS) {
      const terms = singerKeywords(s);
      const name = normalizeKeywords([s.name])[0];
      expect(terms.every((t) => t.includes(name) || t.includes("suede")), s.slug).toBe(true);
    }
  });

  it("targets no superlative ranking queries", () => {
    // The singer pages rank catalog figures, never singers; a "best" term
    // targets a question the pages deliberately do not answer. The exception
    // is a Singer's Column guide whose slug starts "best-": it is a ranked
    // list of exercises, so it does answer the superlative query.
    const rankedGuide = /^\/guides\/best-/;
    expect(Object.keys(pages).some((r) => rankedGuide.test(r))).toBe(true);
    for (const [route, terms] of Object.entries(pages)) {
      if (rankedGuide.test(route)) continue;
      expect(terms.filter((t) => /\bbest\b/.test(t)), route).toEqual([]);
    }
  });

  it("names singer-songwriters the way their hub's title does", () => {
    const terms = singerGenreKeywords("Singer-Songwriter");
    expect(terms[0]).toBe("singer-songwriters vocal range");
    expect(terms.filter((t) => t.includes("singer-songwriter singers"))).toEqual([]);
    expect(singerGenreKeywords("Pop")[0]).toBe("pop singers vocal range");
  });

  it("does not target lyrics or vocal-range queries on opening-phrase or arrangement song pages", () => {
    const phrases = ALL_SONGS.filter((s) => s.form === "phrase");
    expect(phrases.length).toBeGreaterThan(0);
    for (const song of phrases) {
      const terms = songKeywords(song);
      expect(terms[0], song.slug).toBe(normalizeKeywords([`sing ${song.title}`])[0]);
      expect(terms.filter((t) => /lyrics|vocal range/.test(t)), song.slug).toEqual([]);
    }
    // Longer arrangements sing selected lines, so they target neither the
    // song's lyrics nor its vocal range; only whole-song pages lead with lyrics.
    const arrangements = ALL_SONGS.filter((s) => s.arrangementOf !== undefined);
    expect(arrangements.length).toBeGreaterThan(0);
    for (const song of arrangements) {
      const terms = songKeywords(song);
      expect(terms[0], song.slug).toBe(normalizeKeywords([`sing ${song.title}`])[0]);
      expect(terms.filter((t) => /lyrics|vocal range/.test(t)), song.slug).toEqual([]);
    }
    for (const song of ALL_SONGS.filter((s) => s.form !== "phrase" && s.arrangementOf === undefined)) {
      expect(songKeywords(song)[0], song.slug).toMatch(/ lyrics$/);
    }
  });

  it("names the part of the song a phrase page holds, not an opening it does not transcribe", () => {
    const home = ALL_SONGS.find((s) => s.slug === "home-on-the-range")!;
    expect(home.excerpt).toBe("chorus hook");
    const terms = songKeywords(home);
    expect(terms).toContain("home on the range chorus hook");
    expect(terms.filter((t) => t.includes("opening phrase"))).toEqual([]);
    // Entries that do open their song keep the opening-phrase term.
    const opener = ALL_SONGS.find((s) => s.form === "phrase" && s.excerpt === undefined)!;
    expect(songKeywords(opener)).toContain(normalizeKeywords([`${opener.title} opening phrase`])[0]);
  });

  it("normalizeKeywords strips punctuation, lowercases, dedupes and caps", () => {
    const out = normalizeKeywords([
      "A b",
      "a  B",
      "Add effects, carefully",
      "Match five, no scoop.",
      null,
      "",
      ...Array.from({ length: 20 }, (_, i) => `t${i}`),
    ]);
    expect(out.slice(0, 3)).toEqual(["a b", "add effects carefully", "match five no scoop"]);
    expect(out.length).toBe(MAX_TERMS);
  });

  it("data-driven helpers keep page terms plus brand", () => {
    const s = singerKeywords({ slug: "adele", name: "Adele", voiceType: "mezzo-soprano" });
    expect(s.slice(0, 6)).toEqual([
      "adele vocal range",
      "adele voice type",
      "adele highest note",
      "adele lowest note",
      "how many octaves does adele have",
      "adele octave range",
    ]);
    expect(s).not.toContain("adele songs");
    expect(s.at(-1)).toBe("suede sing");
    expect(lessonKeywords({ name: "Breath Support" })).toContain("breath support");
  });
});

describe("beginner voice guides", () => {
  const OWNERS: Record<string, string> = {
    "singing lessons": "/guides/singing-lessons",
    "how to teach yourself to sing": "/guides/how-to-teach-yourself-to-sing",
    "how to sing": "/guides/how-to-teach-yourself-to-sing",
    "how to increase your vocal range": "/guides/how-to-increase-your-vocal-range",
    "how to throat sing": "/guides/how-to-throat-sing",
    "how to scream sing": "/guides/how-to-scream-sing",
    "how to sing whistle notes": "/guides/how-to-sing-whistle-notes",
    "vocal warm ups for choir": "/guides/vocal-warm-ups-for-choir",
    "vocal warm ups for actors": "/guides/vocal-warm-ups-for-actors",
    "vocal warm ups by voice type": "/guides/vocal-warm-ups-by-voice-type",
  };

  it("registers each guide as the one owner of its head term", () => {
    for (const [term, route] of Object.entries(OWNERS)) {
      expect(BLOG_POSTS.some((p) => `/guides/${p.slug}` === route), route).toBe(true);
      expect(HEAD_TERM_OWNERS[term], term).toBe(route);
    }
  });

  it("keeps the merged cluster terms on the existing guides that own them", () => {
    const terms = (slug: string) => BLOG_POSTS.find((p) => p.slug === slug)!.keywords;
    expect(terms("how-to-belt-without-straining")).toContain("how to belt sing");
    expect(terms("how-to-belt-without-straining")).toContain("belting warm ups");
    expect(terms("how-to-sing-opera")).toContain("opera warm ups");
    expect(terms("can-anyone-learn-to-sing")).toContain("how to know if you can sing");
    expect(terms("how-to-sing-high-notes")).not.toContain("how to increase vocal range");
  });
});

describe("best warm-ups and Michael Jackson guides", () => {
  it("registers each guide as the one owner of its head term", () => {
    expect(HEAD_TERM_OWNERS["best vocal warm ups"]).toBe("/guides/best-vocal-warm-ups");
    expect(HEAD_TERM_OWNERS["how to sing like michael jackson"]).toBe("/guides/how-to-sing-like-michael-jackson");
  });

  it("keeps the good and great warm-up terms on the ranked guide, not on /warmups", () => {
    const terms = blogPostKeywords(BLOG_POSTS.find((p) => p.slug === "best-vocal-warm-ups")!);
    expect(terms).toContain("good vocal warm ups");
    expect(terms).toContain("great vocal warm ups");
    expect(ROUTE_KEYWORDS["/warmups"]).not.toContain("good vocal warm ups");
  });
});
