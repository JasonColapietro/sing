import { describe, expect, it } from "vitest";
import { ATLAS, ATLAS_WORDS } from "./atlas-data";
import { BOOK, BOOK_WORDS } from "./book-data";
import { SING_GLOSSARY_TERMS } from "./glossary";
import { SINGERS } from "./singers-data";
import { SONGS, PRO_SONGS } from "@/components/songs/data";
import { ALL_EXERCISES, EXERCISES, PRO_PACKS } from "@/components/warmups/exercises";
import { PLAN_ROWS, PRO_PERKS } from "./pro";
import { FREE_WEEKS, PROGRAMS } from "./programs";
import { PRO_FAQ } from "./pro-shared";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import workbooks from "./workbooks.json";
import {
  ATLAS_PROFILES_NOTE,
  ATLAS_VOICE_COUNT,
  BOOKS,
  FREE_CHAPTERS,
  FREE_EXERCISES,
  FREE_PROGRAM_COUNT,
  GLOSSARY_COUNT,
  LIBRARY_LINE,
  LIBRARY_PDF_COUNT,
  WORKBOOK_COUNT,
  WORKBOOK_LESSONS,
  MELODY_COUNT,
  PRO_EXERCISES,
  PRO_PACK_COUNT,
  PRO_PROGRAM_COUNT,
  PRO_PROGRAM_NAMES,
  SINGER_COUNT,
  SONG_COUNT,
  TOTAL_CHAPTERS,
  TOTAL_EXERCISES,
  TOTAL_WORDS,
} from "./pro-inventory";

/**
 * Every number in `pro-inventory.ts` is a literal, so that a pricing page can
 * print it without dragging the whole songbook and the 636-singer table into
 * the client bundle. This is the thing that stops those literals from becoming
 * a lie: each one is re-derived here from the data that actually ships.
 *
 * A failure here is not a broken test, it is a pricing page that overstates
 * the product. Fix the number, not the assertion.
 */
describe("pro inventory matches what actually ships", () => {
  it("counts the books", () => {
    const measured = BOOKS.find((b) => b.title === "The Measured Voice")!;
    const atlas = BOOKS.find((b) => b.title === "The Voice Atlas")!;

    expect(measured.chapters).toBe(BOOK.length);
    expect(measured.words).toBe(BOOK_WORDS);
    expect(measured.free).toBe(BOOK.filter((c) => c.free).length);

    expect(atlas.chapters).toBe(ATLAS.length);
    expect(atlas.words).toBe(ATLAS_WORDS);
    expect(atlas.free).toBe(ATLAS.filter((c) => c.free).length);

    expect(TOTAL_CHAPTERS).toBe(BOOK.length + ATLAS.length);
    expect(TOTAL_WORDS).toBe(BOOK_WORDS + ATLAS_WORDS);
    expect(FREE_CHAPTERS).toBe(
      BOOK.filter((c) => c.free).length + ATLAS.filter((c) => c.free).length,
    );
  });

  it("counts the workbooks, their lessons and the five PDFs", () => {
    expect(WORKBOOK_COUNT).toBe(workbooks.length);
    const lessons = workbooks.reduce((n, { slug }) => {
      const book = JSON.parse(readFileSync(join(process.cwd(), "content/workbooks", `${slug}.json`), "utf8"));
      return n + book.lessons.length;
    }, 0);
    expect(WORKBOOK_LESSONS).toBe(lessons);
    const pdfs = [...BOOKS.map((b) => b.slug), ...workbooks.map((w) => w.slug)];
    for (const slug of pdfs) expect(existsSync(join(process.cwd(), "content/pdfs", `${slug}.pdf`)), slug).toBe(true);
    expect(LIBRARY_PDF_COUNT).toBe(pdfs.length);
    expect(LIBRARY_LINE).toBe("two books and three practice workbooks, five PDFs to keep");
  });

  it("counts the songs, and every one of them is free", () => {
    expect(SONG_COUNT).toBe(SONGS.length + PRO_SONGS.length);
    // The songbook was un-gated deliberately: six public-domain folk tunes
    // against twenty free ones was a paywall that argued against buying.
    expect(PRO_SONGS.length).toBe(0);
  });

  it("counts the melodies behind the songs", () => {
    // Two entries are longer arrangements of a melody already in the list, so
    // "N melodies" and "N songs" are different numbers.
    expect(MELODY_COUNT).toBe(SONGS.filter((s) => !s.arrangementOf).length);
    expect(MELODY_COUNT).toBeLessThanOrEqual(SONG_COUNT);
  });

  it("counts the warmups on both sides of the paywall", () => {
    const gated = PRO_PACKS.reduce((n, p) => n + p.exercises.length, 0);
    expect(FREE_EXERCISES).toBe(EXERCISES.length);
    expect(PRO_EXERCISES).toBe(gated);
    expect(PRO_PACK_COUNT).toBe(PRO_PACKS.length);
    expect(TOTAL_EXERCISES).toBe(ALL_EXERCISES.length);
  });

  it("counts the singers and the glossary", () => {
    expect(SINGER_COUNT).toBe(SINGERS.length);
    expect(GLOSSARY_COUNT).toBe(SING_GLOSSARY_TERMS.length);
  });

  it("counts the programs on both sides of the paywall", () => {
    // The comparison table promises "no asterisks", so the two programs that
    // need Pro after week 1 have to be named and counted from the real list.
    expect(FREE_PROGRAM_COUNT).toBe(PROGRAMS.filter((p) => !p.pro).length);
    expect(PRO_PROGRAM_COUNT).toBe(PROGRAMS.filter((p) => p.pro).length);
    expect([...PRO_PROGRAM_NAMES]).toEqual(
      PROGRAMS.filter((p) => p.pro).map((p) => p.name),
    );
    // The copy says "week 1" is free.
    expect(FREE_WEEKS).toBe(1);
    const row = PLAN_ROWS.find((r) => r.label === "Programs")!;
    expect(row.free).toContain(String(FREE_PROGRAM_COUNT));
    expect(row.pro).toContain(String(FREE_PROGRAM_COUNT + PRO_PROGRAM_COUNT));
  });
});

describe("singer-range copy", () => {
  it("counts the voices the Atlas actually profiles", () => {
    const profiled = new Set(ATLAS.flatMap((c) => c.entries.map((e) => e.slug)));
    expect(ATLAS_VOICE_COUNT).toBe(profiled.size);
    // One entry per singer: no profile is printed twice under two chapters.
    expect(ATLAS.reduce((n, c) => n + c.entries.length, 0)).toBe(profiled.size);
  });

  it("calls catalog spans reported, not measured", () => {
    // The ranges are cited figures from public sources, not measurements this
    // site took. "The Measured Voice" is a book title and stays.
    // Was UNLOCK_TILES' labels: /pro's numeral tiles are gone (each figure is
    // now stated once, in a perk sentence); the Atlas line they left is here.
    const copy = [
      ATLAS_PROFILES_NOTE,
      ...PRO_PERKS.map((p) => p.desc.replaceAll("The Measured Voice", "")),
    ];
    expect(copy.filter((c) => /\bmeasured\b/i.test(c))).toEqual([]);
  });

  it("never counts the free singer ranges as something Pro unlocks", () => {
    // Under "opens the second you upgrade": what Pro adds is the Atlas
    // profiles. Every singer page and its range is free.
    // Was the Atlas numeral tile: the tiles are gone from /pro, so the same
    // two facts are held on the copy that replaced it, the Atlas's own line
    // in the unlock stack and the perk sentence that counts the profiles.
    expect(ATLAS_PROFILES_NOTE).not.toMatch(/singer ranges?/i);
    expect(ATLAS_PROFILES_NOTE).toMatch(/ranges stay free/);
    const book = PRO_PERKS.find((p) => p.id === "book")!;
    expect(book.desc).toContain(`${ATLAS_VOICE_COUNT} singer profiles`);
    expect(book.desc).not.toMatch(/singer ranges?/i);
  });

  it("prints the book totals it can prove", () => {
    const book = PRO_PERKS.find((p) => p.id === "book")!;
    expect(book.desc).toContain(`${TOTAL_CHAPTERS} chapters`);
    expect(book.desc).toContain(`${TOTAL_WORDS.toLocaleString("en-US")} words`);
    expect(book.desc).toContain(`${ATLAS_VOICE_COUNT} singer profiles`);
  });

  it("gives the FAQ (and its FAQPage markup) the same book totals", () => {
    // This answer once hard-coded a word count ~21,000 words stale, while the
    // buy card beside it printed TOTAL_WORDS.
    const answer = PRO_FAQ.find((f) => f.q.startsWith("What do I get"))!.a;
    expect(answer).toContain(`${TOTAL_CHAPTERS} chapters`);
    expect(answer).toContain(`${TOTAL_WORDS.toLocaleString("en-US")} words`);
  });

  it("never sells the one-time purchase with subscription words", () => {
    // Lifetime is the only plan on sale. "The moment you subscribe" beside a
    // one-time price raises the "will this renew?" doubt the page removes.
    // Was also UNLOCK_TILES' captions; the tiles are gone from /pro.
    const copy = [
      ATLAS_PROFILES_NOTE,
      ...PRO_PERKS.map((p) => p.desc),
      ...PRO_FAQ.map((f) => f.a),
    ];
    expect(copy.filter((c) => /\bsubscribe\b/i.test(c))).toEqual([]);
  });
});
