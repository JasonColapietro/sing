/**
 * One page per glossary term, built only from what the site already says.
 *
 * /glossary defines each term in one sentence. A term page adds nothing of its
 * own: it gathers the entry's definition and room, the free drill and course
 * module that train the word, and the sentences in the free guides, lessons,
 * book chapters, tool guides and singer profiles that actually use it, each
 * linked to its source. Every sentence on a term page is quoted from one of
 * those sources, so the pages cannot say more than the site does.
 *
 * A term with too little of that material stays on the hub only
 * (MIN_TERM_PAGE_WORDS), rather than getting a page that is a definition and
 * nothing else.
 */
import { EXERCISES, type WarmupExercise } from "@/components/warmups/exercises";
import { ATLAS } from "@/lib/atlas-data";
import { POSTS, postPath } from "@/lib/blog";
import { BOOK } from "@/lib/book-data";
import {
  SING_GLOSSARY,
  SING_GLOSSARY_TERMS,
  termId,
  type GlossaryEntry,
} from "@/lib/glossary";
import { TOOL_GUIDES } from "@/lib/guides";
import { LESSONS } from "@/lib/lesson-data";
import { courseModuleForTerm } from "@/lib/lesson-glossary";
import { SINGERS } from "@/lib/singers";
import { lessonHref } from "@/lib/voice-lessons";

export const GLOSSARY_PATH = "/glossary";

/** Quoted words a term needs, across every source, before it gets a page. */
export const MIN_TERM_PAGE_WORDS = 150;

/** How many quoted uses one source kind contributes to a page. */
const MAX_PER_KIND = 4;
const MAX_SINGERS = 6;

/**
 * Words that are also ordinary English, or that carry another sense in the
 * same prose ("mix the take", "a run of days", "the fifth step"). A bare text
 * match would file those sentences under the wrong meaning, so these terms
 * count only the passages that link to their glossary entry by name.
 */
const LINKED_USES_ONLY: ReadonlySet<string> = new Set([
  "Mix",
  "Register",
  "Tone",
  "Run",
  "Turn",
  "Call",
  "Rep",
  "Root",
  "Release",
  "Sustain",
  "Leap",
  "Sequence",
  "Fourth",
  "Fifth",
  "Sixth",
  "Tenth",
  "Glide",
  "Scoop",
  "Hum",
  "Phrase",
  "Check-in",
  "Sharp and flat",
]);

export type TermUseKind = "guide" | "lesson" | "chapter" | "room";

/** One place the site uses a term: the page, and the sentence that uses it. */
export interface TermUse {
  kind: TermUseKind;
  href: string;
  label: string;
  /** The sentence from that page, as plain text. */
  quote: string;
}

export interface TermSingerUse {
  slug: string;
  name: string;
  /** The sentence from the profile's technique note or blurb. */
  quote: string;
}

export interface GlossaryTermPage {
  entry: GlossaryEntry;
  slug: string;
  path: string;
  /** The hub section the term sits in. */
  section: string;
  drill?: WarmupExercise;
  module?: { name: string; href: string };
  uses: TermUse[];
  singers: TermSingerUse[];
  /** Other terms from the same hub section, and terms either definition names. */
  related: GlossaryEntry[];
  /** Words of quoted source material on the page. */
  words: number;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The term and its other names as whole words, with a plain plural allowed. */
function mentionPattern(entry: GlossaryEntry): RegExp {
  const names = [entry.term, ...(entry.aka ?? [])]
    .map((name) => escapeRegExp(name).replace(/['\u2019]/g, "['\u2019]"))
    .join("|");
  return new RegExp(`(?<![A-Za-z0-9-])(?:${names})(?:e?s)?(?![A-Za-z0-9-])`, "i");
}

/** Markdown inline syntax to the text a reader sees. */
function plain(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Prose sentences of a markdown source, each still carrying its inline links
 * so a `/glossary#term` link can be seen. Headings, tables, media directives
 * and code are not sentences anyone would quote.
 */
function sentences(markdown: string): string[] {
  const out: string[] = [];
  for (const block of markdown.split(/\n+/)) {
    const line = block.trim().replace(/^(?:[-*>]|\d+\.)\s+/, "");
    if (!line || /^(?:#|\||::|```)/.test(line)) continue;
    for (const sentence of line.split(/(?<=[.!?])\s+(?=[A-Z"“\[*])/)) {
      const words = wordCount(plain(sentence));
      if (words >= 7 && words <= 60 && /[.!?]["”)]?$/.test(plain(sentence))) out.push(sentence);
    }
  }
  return out;
}

interface Source {
  kind: TermUseKind;
  href: string;
  label: string;
  sentences: string[];
}

const SOURCES: readonly Source[] = [
  ...POSTS.map((post) => ({
    kind: "guide" as const,
    href: postPath(post),
    label: post.title,
    sentences: sentences(`${post.answer}\n\n${post.body}`),
  })),
  ...LESSONS.map((lesson) => ({
    kind: "lesson" as const,
    href: lessonHref(lesson),
    label: lesson.title,
    sentences: sentences(
      [lesson.explanation, lesson.objective, ...lesson.steps.map((step) => step.body)].join("\n\n"),
    ),
  })),
  ...[
    ...ATLAS.filter((chapter) => chapter.free).map((chapter) => ({ ...chapter, base: "/atlas" })),
    ...BOOK.filter((chapter) => chapter.free).map((chapter) => ({ ...chapter, base: "/book" })),
  ].map((chapter) => ({
    kind: "chapter" as const,
    href: `${chapter.base}/${chapter.slug}`,
    label: chapter.title,
    sentences: sentences(chapter.body),
  })),
  ...TOOL_GUIDES.map((guide) => ({
    kind: "room" as const,
    href: guide.path,
    label: guide.pageName,
    sentences: sentences(
      [guide.answer, ...guide.body, ...guide.faq.map((item) => item.a)].join("\n\n"),
    ),
  })),
];

function usesFor(entry: GlossaryEntry): TermUse[] {
  const anchor = `(${GLOSSARY_PATH}#${termId(entry.term)})`;
  const mention = LINKED_USES_ONLY.has(entry.term) ? undefined : mentionPattern(entry);
  const found: Array<TermUse & { rank: number }> = [];
  for (const source of SOURCES) {
    const linked = source.sentences.find((sentence) => sentence.includes(anchor));
    const mentions = mention ? source.sentences.filter((s) => mention.test(plain(s))) : [];
    const sentence = linked ?? mentions[0];
    if (!sentence) continue;
    found.push({
      kind: source.kind,
      href: source.href,
      label: source.label,
      quote: plain(sentence),
      // A passage that links the entry by name is about the term, then a page
      // titled for it, then the pages that use the word most.
      rank:
        (linked ? 1000 : 0) +
        (mention?.test(source.label) ? 500 : 0) +
        Math.min(mentions.length, 100),
    });
  }
  const kinds: TermUseKind[] = ["guide", "lesson", "chapter", "room"];
  // Lessons in one module repeat a shared line; a sentence is quoted once.
  const quoted = new Set<string>();
  return kinds.flatMap((kind) =>
    found
      .filter((use) => use.kind === kind)
      .sort((a, b) => b.rank - a.rank)
      .filter((use) => !quoted.has(use.quote) && Boolean(quoted.add(use.quote)))
      .slice(0, MAX_PER_KIND)
      .map(({ kind: k, href, label, quote }) => ({ kind: k, href, label, quote })),
  );
}

function singersFor(entry: GlossaryEntry): TermSingerUse[] {
  if (LINKED_USES_ONLY.has(entry.term)) return [];
  const mention = mentionPattern(entry);
  const matches: TermSingerUse[] = [];
  for (const singer of SINGERS) {
    const quote = sentences(`${singer.technique ?? ""}\n\n${singer.blurb}`).find((s) =>
      mention.test(s),
    );
    if (quote) matches.push({ slug: singer.slug, name: singer.name, quote: plain(quote) });
  }
  if (matches.length <= MAX_SINGERS) return matches;
  // Spread across the catalog rather than taking the first names alphabetically.
  const step = matches.length / MAX_SINGERS;
  return Array.from({ length: MAX_SINGERS }, (_, i) => matches[Math.floor(i * step)]);
}

function relatedFor(entry: GlossaryEntry, section: GlossaryEntry[]): GlossaryEntry[] {
  const named = SING_GLOSSARY_TERMS.filter(
    (other) =>
      other !== entry &&
      !LINKED_USES_ONLY.has(other.term) &&
      (mentionPattern(other).test(entry.definition) ||
        (!LINKED_USES_ONLY.has(entry.term) && mentionPattern(entry).test(other.definition))),
  );
  const neighbours = section.filter((other) => other !== entry);
  return [...new Set([...named, ...neighbours])].slice(0, 8);
}

function build(entry: GlossaryEntry, section: { heading: string; entries: GlossaryEntry[] }): GlossaryTermPage {
  const slug = termId(entry.term);
  const drill = entry.drill
    ? EXERCISES.find((exercise) => exercise.id === entry.drill)
    : undefined;
  const uses = usesFor(entry);
  const singers = singersFor(entry);
  const words = wordCount(
    [
      entry.definition,
      entry.where,
      drill ? `${drill.desc} ${drill.tip}` : "",
      ...uses.map((use) => use.quote),
      ...singers.map((singer) => singer.quote),
    ].join(" "),
  );
  return {
    entry,
    slug,
    path: `${GLOSSARY_PATH}/${slug}`,
    section: section.heading,
    drill,
    module: courseModuleForTerm(entry.term),
    uses,
    singers,
    related: relatedFor(entry, section.entries),
    words,
  };
}

/** Every published term with enough source material for a page, in hub order. */
export const GLOSSARY_TERM_PAGES: readonly GlossaryTermPage[] = SING_GLOSSARY.flatMap((section) =>
  section.entries.map((entry) => build(entry, section)),
).filter((page) => page.words >= MIN_TERM_PAGE_WORDS && page.uses.length > 0);

const BY_SLUG = new Map(GLOSSARY_TERM_PAGES.map((page) => [page.slug, page]));
const BY_TERM = new Map(GLOSSARY_TERM_PAGES.map((page) => [page.entry.term, page]));

export function glossaryTermPage(slug: string): GlossaryTermPage | undefined {
  return BY_SLUG.get(slug);
}

/** The term's own page when it has one, otherwise its anchor on the hub. */
export function glossaryTermHref(term: string): string {
  return BY_TERM.get(term)?.path ?? `${GLOSSARY_PATH}#${termId(term)}`;
}

export function hasGlossaryTermPage(term: string): boolean {
  return BY_TERM.has(term);
}

/** True when the page shows a drill, a breath-room test or a course module. */
export function hasPractice(page: GlossaryTermPage): boolean {
  return Boolean(page.drill || page.entry.tryIt || page.module);
}
