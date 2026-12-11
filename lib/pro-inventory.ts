/**
 * What a subscriber gets, counted.
 *
 * These are literals rather than `SONGS.length` on purpose: every number here
 * is rendered on marketing surfaces that are client components, and importing
 * the arrays to measure them would pull the whole songbook, the 636-singer
 * table and both books' contents into the bundle just to print an integer.
 * `lib/book-data.ts` already takes this approach with BOOK_WORDS.
 *
 * Literals drift, so `pro-inventory.test.ts` re-derives every one of them from
 * the real data and fails the build when they disagree. A number on a pricing
 * page that overstates what ships is worse than no number: the subscriber can
 * check it in ten seconds, and the one they catch poisons the ones that were
 * true.
 *
 * Rules for anything added here: it must be verifiable from a file in this
 * repo, and it must be a thing that exists *today*. No cadence promises — the
 * catalogues are checked-in arrays, so "new songs every week" is a claim only
 * a weekly deploy could keep.
 */

export interface BookInventory {
  slug: string;
  download: "measured-voice" | "atlas";
  description: string;
  title: string;
  chapters: number;
  words: number;
  /** Chapters readable without paying. */
  free: number;
  href: "/book" | "/atlas";
}

export const BOOKS: BookInventory[] = [
  {
    title: "The Measured Voice",
    slug: "the-measured-voice",
    download: "measured-voice",
    description: "Find the spot where your voice changes gear, then build a twelve-week routine around the songs you love.",
    chapters: 28,
    words: 39582,
    free: 3,
    href: "/book",
  },
  {
    title: "The Voice Atlas",
    slug: "the-voice-atlas",
    download: "atlas",
    description: "Put on a favorite record. Hear where the singer changes color, bends a note or lifts a chorus, then try it in your key.",
    chapters: 27,
    words: 70658,
    free: 3,
    href: "/atlas",
  },
];

export const TOTAL_CHAPTERS = BOOKS.reduce((n, b) => n + b.chapters, 0);
export const TOTAL_WORDS = BOOKS.reduce((n, b) => n + b.words, 0);
export const FREE_CHAPTERS = BOOKS.reduce((n, b) => n + b.free, 0);

/**
 * The practice workbooks (lib/workbooks.json, content/workbooks/*.json), and
 * what every Pro plan's library adds up to. Re-derived from the JSON and the
 * PDFs in content/pdfs by pro-inventory.test.ts.
 */
export const WORKBOOK_COUNT = 3;
export const WORKBOOK_LESSONS = 42;
export const LIBRARY_PDF_COUNT = BOOKS.length + WORKBOOK_COUNT;

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
/** "two", "five": a count as running copy spells it (falls back to digits past ten). */
export function countWord(n: number): string {
  return NUMBER_WORDS[n] ?? String(n);
}

/**
 * What every Pro plan includes, in one phrase, for copy that says it in
 * passing: "two books and three practice workbooks, five PDFs to keep".
 * Built from the counts, so a sixth title changes every sentence at once and
 * nothing goes on saying "two books" after the library grew.
 */
export const LIBRARY_LINE = `${countWord(BOOKS.length)} books and ${countWord(WORKBOOK_COUNT)} practice workbooks, ${countWord(LIBRARY_PDF_COUNT)} PDFs to keep`;

/** Songs in the practice catalogue. All public domain, all free. */
export const SONG_COUNT = 26;

/**
 * Distinct melodies behind those songs. Two catalogue entries are longer
 * arrangements of a melody that is already in the list (`arrangementOf`), so
 * /songs counts melodies, and any copy that says "melodies" has to use this
 * number rather than SONG_COUNT.
 */
export const MELODY_COUNT = 24;

/** Warmup exercises, split by tier. */
export const FREE_EXERCISES = 39;
export const PRO_EXERCISES = 59;
export const PRO_PACK_COUNT = 8;
export const TOTAL_EXERCISES = FREE_EXERCISES + PRO_EXERCISES;

/**
 * Where the Pro packs start on /warmups: the id on the first Pro routine card.
 * The packs render after every free routine, about eight phone screens down,
 * so a buyer told to sing a pro warmup is sent straight to them rather than
 * to a page whose only start button on screen runs a free set.
 */
export const PRO_PACKS_ANCHOR = "pro-packs";
export const PRO_PACKS_HREF = `/warmups#${PRO_PACKS_ANCHOR}`;

/**
 * Where /pro demonstrates the paid charts (components/pro/pro-showcase.tsx):
 * the section's id, and the address the homepage teaser sends a reader to.
 * One constant, so the section, /pro's own jump link and the homepage cannot
 * name different anchors.
 */
export const PRO_SHOWCASE_ANCHOR = "showcase";
export const PRO_SHOWCASE_HREF = `/pro#${PRO_SHOWCASE_ANCHOR}`;

/**
 * Singers with a reported range and a page of their own. Free to read. The
 * ranges are cited catalog spans, not measurements we took, so copy built on
 * this number says "reported" or "singer ranges", never "measured".
 */
export const SINGER_COUNT = 636;

/** Singer entries in The Voice Atlas's genre chapters, one per profile. */
export const ATLAS_VOICE_COUNT = 636;

/**
 * Terms defined in the free glossary on this site. The shared set is larger:
 * the guitar senses live in it too, and the guitar hub publishes those, so
 * counting them here would promise a singer pages this site does not have.
 */
export const GLOSSARY_COUNT = 84;

/** Practice rooms, all free. */
export const ROOM_COUNT = 10;

/**
 * Guided programs at /programs. Week 1 of a Pro program is free (FREE_WEEKS
 * in lib/programs.ts); the weeks after it need Pro. /pro's "Exactly where
 * free ends" table has to say so, or a free singer meets the day-8 wall
 * after reading "no asterisks".
 */
export const PRO_PROGRAM_NAMES: readonly string[] = [
  "Mix in 4 weeks",
  "The Measured Voice: 12 weeks",
  "Belt in 6 weeks",
  "Head voice in 4 weeks",
  "Riffs and runs in 4 weeks",
  "Low notes in 3 weeks",
  "Longer phrases in 4 weeks",
];
export const PRO_PROGRAM_COUNT = PRO_PROGRAM_NAMES.length;
export const FREE_PROGRAM_COUNT = 4;

/**
 * What the Atlas adds to a singer's free page, said under the Atlas on /pro
 * (components/pro/unlock-stack.tsx). The profiles, not the ranges: every
 * singer page and its range is free, so a line under "opens the second you
 * upgrade" that counted the ranges would sell a free asset.
 */
export const ATLAS_PROFILES_NOTE =
  "Tone and technique for each voice; the ranges stay free on every singer page.";
