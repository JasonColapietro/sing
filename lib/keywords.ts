/**
 * Per-route `<meta name="keywords">` terms.
 *
 * In the App Router a child segment's `keywords` replaces its parent's instead
 * of merging, so every list here is complete on its own. Google ignores meta
 * keywords; their value is as a per-page target map, so the rules are:
 *
 * - One owner page per head term (see HEAD_TERM_OWNERS). No other page,
 *   static or data-driven, carries that exact term.
 * - Each list leads with the page's own primary term, has 3-10 terms, and
 *   ends with at most one brand term.
 * - Terms are lowercase phrases with punctuation stripped, so a comma inside a
 *   title never splits into fragments when the list is comma-joined.
 *
 * `lib/keywords.test.ts` enforces all of this.
 */

import { POSTS as BLOG_POSTS } from "@/lib/blog/posts";

/** Each Singer's Column post owns the one query it was written for. */
const BLOG_HEAD_TERMS: Readonly<Record<string, string>> = Object.fromEntries(
  BLOG_POSTS.map((p) => [p.primaryKeyword, `/guides/${p.slug}`]),
);

/** Hard cap on terms per page, brand included. */
export const MAX_TERMS = 10;

/** The one brand term a data-driven page appends after its own terms. */
const BRAND = "suede sing";

/**
 * Head terms and the single route that owns each. This is an editorial intent
 * map, not a search-volume or keyword-difficulty dataset.
 */
export const HEAD_TERM_OWNERS: Readonly<Record<string, string>> = {
  "vocal range test": "/range",
  "find my vocal range": "/range",
  "what is my vocal range": "/range",
  "how to find your vocal range": "/range",
  "vocal range chart": "/singers",
  "singers vocal range": "/singers",
  "famous singers vocal ranges": "/singers",
  "online singing practice": "/",
  "online vocal coach": "/pro",
  "pitch training": "/studio",
  "voice spectrogram": "/analyze",
  "voice analyzer": "/analyze",
  "vocal analyzer": "/analyze",
  "vocal warm up exercises": "/warmups",
  "learn to sing": "/learn",
  "free singing lessons online": "/learn",
  "free voice lessons": "/learn/voice",
  "singing book": "/book",
  "vocal range by voice type": "/atlas/vocal-range-by-voice-type",
  "voice types": "/atlas/vocal-range-by-voice-type",
  "can i sing this song": "/can-you-sing",
  "song vocal range": "/can-you-sing",
  "public domain songs to sing": "/songs",
  "singing app": "/voice",
  "singing tips": "/guides",
  "singing guides": "/guides",
  "how to sing": "/guides/how-to-teach-yourself-to-sing",
  // The Singer's Column: each post owns its primary keyword (lib/blog/posts).
  ...BLOG_HEAD_TERMS,
};

export const ROUTE_KEYWORDS = {
  "/": [
    "online singing practice",
    "online vocal studio",
    "singing practice app",
    "pitch detector for singing",
    "vocal training online",
    "singing exercises",
    "suede sing",
  ],
  "/range": [
    "vocal range test",
    "find my vocal range",
    "what is my vocal range",
    "how to find your vocal range",
    "vocal range finder",
    "singing range test",
    "voice range test",
    "vocal range calculator",
    "voice type test",
    "suede sing",
  ],
  "/voice": [
    "singing app",
    "vocal range test app",
    "pitch detector app",
    "vocal practice app",
    "singing app for iphone",
    "suede voice app",
  ],
  "/analyze": [
    "voice spectrogram",
    "voice analyzer",
    "vocal analyzer",
    "vocal tone analyzer",
    "singing harmonics",
    "voice frequency analyzer",
    "suede sing",
  ],
  "/atlas": [
    "voice atlas",
    "famous singers tone and technique",
    "how famous singers sing",
    "singer vocal technique",
    "singers by genre",
    "suede sing",
  ],
  "/atlas/vocal-range-by-voice-type": [
    "vocal range by voice type",
    "voice types",
    "soprano alto tenor baritone bass range",
    "what is my voice type",
    "voice type ranges",
    "suede sing",
  ],
  "/book": [
    "singing book",
    "singing technique",
    "vocal training guide",
    "the measured voice",
    "voice science for singers",
    "suede sing",
  ],
  "/breath": [
    "breathing exercises for singers",
    "breath support singing",
    "breath control for singing",
    "singing breathing technique",
    "suede sing",
  ],
  "/can-you-sing": [
    "can i sing this song",
    "song vocal range",
    "songs for my vocal range",
    "popular songs vocal range",
    "song key finder for singers",
    "suede sing",
  ],
  "/guides": [
    "singing guides",
    "singing tips",
    "singing advice",
    "vocal technique guides",
    "suede sing",
  ],
  "/changelog": [
    "suede sing changelog",
    "singing app updates",
    "vocal practice app release notes",
  ],
  "/compare": [
    "singing app comparison",
    "singing apps compared",
    "vocal training app comparison",
    "singing app alternatives",
    "suede sing",
  ],
  "/contact": [
    "singer range correction",
    "contact suede sing",
  ],
  "/ear-training": [
    "ear training for singers",
    "pitch ear training",
    "interval training",
    "pitch matching game",
    "ear training games",
    "suede sing",
  ],
  "/extension": [
    "pitch detector chrome extension",
    "singing browser extension",
    "vocal coach chrome extension",
    "pitch tuner extension",
    "suede sing",
  ],
  "/glossary": [
    "singing terms glossary",
    "vocal terms",
    "singing terminology",
    "passaggio meaning",
    "tessitura meaning",
    "suede sing",
  ],
  "/learn": [
    "learn to sing",
    "free singing lessons online",
    "singing lessons for beginners",
    "vocal training plan",
    "singing practice plan for beginners",
    "suede sing",
  ],
  "/learn/voice": [
    "free voice lessons",
    "singing lessons online",
    "voice training curriculum",
    "free singing course",
    "beginner voice lessons",
    "suede sing",
  ],
  "/pro": [
    "online vocal coach",
    "vocal coaching app",
    "singing coach subscription",
    "suede pro",
  ],
  "/programs": [
    "singing practice programs",
    "vocal training program",
    "singing practice routine",
    "multi week vocal training plan",
    "suede sing",
  ],
  "/progress": [
    "singing progress tracker",
    "vocal range progress",
    "pitch accuracy tracker",
    "singing practice streak",
    "suede sing",
  ],
  "/recorder": [
    "voice recorder for singing",
    "singing recorder",
    "record yourself singing",
    "vocal practice recorder",
    "suede sing",
  ],
  "/singers": [
    "vocal range chart",
    "singers vocal range",
    "famous singers vocal ranges",
    "singer vocal range comparison",
    "famous singers voice types",
    "suede sing",
  ],
  "/singers/methodology": [
    "why singer vocal ranges differ",
    "singer vocal range sources",
    "how vocal ranges are measured",
    "vocal range methodology",
    "suede sing",
  ],
  "/singers/records": [
    "widest vocal range",
    "highest note ever sung",
    "lowest note ever sung",
    "who has the widest vocal range",
    "suede sing",
  ],
  "/songs": [
    "public domain songs to sing",
    "songs to practice singing",
    "song lyrics and key",
    "singing practice songs",
    "suede sing",
  ],
  "/studio": [
    "pitch training",
    "real time pitch feedback",
    "pitch detector for singing practice",
    "sing in tune",
    "pitch training for singers",
    "suede sing",
  ],
  "/tools": [
    "singing practice tools",
    "online metronome",
    "online piano keyboard",
    "drone tone",
    "pitch pipe",
    "suede sing",
  ],
  "/warmups": [
    "vocal warm up exercises",
    "vocal warmups",
    "singing warm ups",
    "voice warm up",
    "suede sing",
  ],
} as const satisfies Record<string, readonly string[]>;

export type KeywordRoute = keyof typeof ROUTE_KEYWORDS;

export function routeKeywords(route: KeywordRoute): string[] {
  return [...ROUTE_KEYWORDS[route]];
}

/** Lowercase, strip punctuation, trim, drop empties and duplicates, cap at MAX_TERMS. */
export function normalizeKeywords(terms: readonly (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  for (const raw of terms) {
    const t = (raw ?? "")
      .toLowerCase()
      .replace(/[\u2018\u2019]/g, "'")
      // Commas, colons, periods, quotes and the like would split or clutter a
      // comma-joined keywords tag; keep letters, digits, apostrophes, & and -.
      .replace(/[^\p{L}\p{N}\s'&-]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (t) seen.add(t);
  }
  return [...seen].slice(0, MAX_TERMS);
}

/** Page-specific terms first (head terms owned elsewhere removed), then one brand term. */
function pageKeywords(terms: readonly (string | null | undefined)[], route: string): string[] {
  const own = normalizeKeywords(terms).filter(
    (t) => !t.includes("suede") && (HEAD_TERM_OWNERS[t] ?? route) === route,
  );
  return [...own.slice(0, MAX_TERMS - 1), BRAND];
}

/**
 * /compare/suede-sing-vs-<x>. The lead term names both products, so it is the
 * page's one brand term and no separate brand term follows it.
 */
export function vsKeywords(competitor: string): string[] {
  const n = competitor;
  return normalizeKeywords([
    `suede sing vs ${n}`,
    `${n} comparison`,
    `${n} for singers`,
    `${n} price`,
    `${n} features`,
  ]);
}

/** /compare/<x>-alternatives: the product's alternatives terms, then the brand. */
export function alternativesKeywords(competitor: string): string[] {
  const n = competitor;
  return pageKeywords(
    [
      `${n} alternatives`,
      `apps like ${n}`,
      `${n} alternative for singing`,
      `free ${n} alternative`,
    ],
    `/compare/${n}-alternatives`,
  );
}

/** The keyword map for either kind of /compare/<slug> page. */
export function comparisonPageKeywords(kind: "vs" | "alternatives", competitor: string): string[] {
  return kind === "vs" ? vsKeywords(competitor) : alternativesKeywords(competitor);
}

export function singerKeywords(s: {
  slug?: string;
  name: string;
  voiceType?: string | null;
}): string[] {
  const n = s.name;
  return pageKeywords(
    [
      `${n} vocal range`,
      `${n} voice type`,
      `${n} highest note`,
      `${n} lowest note`,
      `how many octaves does ${n} have`,
      `${n} octave range`,
      s.voiceType ? `${n} ${s.voiceType}` : null,
    ],
    `/singers/${s.slug ?? ""}`,
  );
}

export function singerGenreKeywords(genre: string): string[] {
  // "singer-songwriters", not "singer-songwriter singers", matching the hub's
  // title and H1. No "best" term: the hubs rank catalog figures, not singers.
  const singers =
    genre === "Singer-Songwriter" ? "singer-songwriters" : `${genre} singers`;
  return pageKeywords(
    [
      `${singers} vocal range`,
      singers,
      `famous ${singers}`,
      `${genre} vocalists`,
    ],
    `/singers/genre/${genre}`,
  );
}

export function singerVoiceTypeKeywords(voice: string): string[] {
  return pageKeywords(
    [
      ...(["Contralto", "Mezzo-soprano", "Tenor"].includes(voice)
        ? [`${voice} singers`, `${voice} vocal range`]
        : [`${voice} vocal range`, `famous ${voice} singers`]),
      `${voice} voice type`,
      `${voice} range chart`,
    ],
    `/singers/voice-type/${voice}`,
  );
}

export function popSongKeywords(song: { slug?: string; title: string; artist: string }): string[] {
  return pageKeywords(
    [
      `${song.title} vocal range`,
      `${song.title} key`,
      `can i sing ${song.title}`,
      `${song.artist} ${song.title}`,
      `${song.title} highest note`,
    ],
    `/can-you-sing/${song.slug ?? ""}`,
  );
}

/**
 * Song pages. Most entries transcribe only a song's opening phrase
 * (`form: "phrase"`), so they do not answer "<song> lyrics" or "<song> vocal
 * range" and lead with "sing <song>" instead. A phrase entry that holds another
 * part of the song (`excerpt`, e.g. "chorus hook") names that part, as its
 * page does. A longer arrangement (`arrangementOf`) sings selected lines, so it
 * is treated the same way; only whole-song transcriptions keep the lyrics, key
 * and range terms.
 */
export function songKeywords(song: {
  slug?: string;
  title: string;
  form?: string;
  excerpt?: string;
  arrangementOf?: string;
}): string[] {
  const route = `/songs/${song.slug ?? ""}`;
  if (song.arrangementOf !== undefined) {
    return pageKeywords(
      [
        `sing ${song.title}`,
        `${song.title} melody`,
        `${song.title} notes`,
        `${song.title} note range`,
      ],
      route,
    );
  }
  if (song.form === "phrase") {
    return pageKeywords(
      [
        `sing ${song.title}`,
        `${song.title} melody`,
        `${song.title} notes`,
        `${song.title} ${song.excerpt ?? "opening phrase"}`,
      ],
      route,
    );
  }
  return pageKeywords(
    [
      `${song.title} lyrics`,
      `${song.title} key`,
      `${song.title} vocal range`,
      `sing ${song.title}`,
    ],
    route,
  );
}

export function chapterKeywords(chapterTitle: string, section: "atlas" | "book"): string[] {
  const extra =
    section === "atlas"
      ? ["voice atlas chapter", "how famous singers sing", "singer tone and technique"]
      : ["singing technique guide", "voice science for singers", "the measured voice"];
  return pageKeywords([chapterTitle, ...extra], `/${section}/chapter`);
}

/**
 * Voice-course pages: a stage ({ name }), a module ({ name, skill }) or a
 * lesson ({ name: lesson title, group: module name }).
 */
export function lessonKeywords(page: { name: string; skill?: string; group?: string }): string[] {
  return pageKeywords(
    [
      page.name,
      page.skill,
      page.group,
      `${page.group ?? page.name} voice lessons`,
      "free voice course",
    ],
    "/learn/voice/lesson",
  );
}

/** A Singer's Column post: its own terms, primary first, then the brand. */
export function blogPostKeywords(post: { slug: string; keywords: readonly string[] }): string[] {
  return pageKeywords([...post.keywords], `/guides/${post.slug}`);
}

/** /glossary/<term>: the definition queries for one term; the hub keeps the head term. */
export function glossaryTermKeywords(term: string, aka: readonly string[] = []): string[] {
  const t = term.toLowerCase();
  return pageKeywords(
    [
      `${t} in singing`,
      `${t} definition`,
      `what is ${t} in singing`,
      `${t} meaning`,
      ...aka.map((name) => `${name.toLowerCase()} singing`),
    ],
    `/glossary/${term}`,
  );
}
