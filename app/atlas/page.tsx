import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, withCanonicalOpenGraph } from "@/lib/og";
import Link from "next/link";
import { Fragment } from "react";
import {
  ATLAS_CONTENTS,
  ATLAS_PARTS,
  ATLAS_TITLE,
  ATLAS_WORDS,
} from "@/lib/atlas-data";
import { AUTHOR_NAME, AUTHOR_NODE } from "@/lib/author";
import { ORG_PUBLISHER_NODE } from "@/lib/organization";
import { SITE_URL, rangeTestHref } from "@/lib/site";
import { balancedChunks } from "@/lib/singers-core";
import { SINGERS_LITE } from "@/lib/singers-lite";
import { AtlasCta } from "@/components/atlas/cta";
import { AuthorByline } from "@/components/book/byline";
import { edition } from "@/lib/library-schema";
import { BookCover } from "@/components/book/cover";
import { PullQuote } from "@/components/book/pull-quote";
import { SafetyLine } from "@/components/learn/safety-note";
import { RosterFold } from "@/components/atlas/roster-fold";
import { Card, PageShell, SectionLabel, Stat } from "@/components/ui";
import { routeKeywords } from "@/lib/keywords";
import { LIBRARY_LINE } from "@/lib/pro-inventory";

const DESCRIPTION =
  "How famous singers sing, voice by voice: The Voice Atlas covers cited ranges, tone in plain language and techniques to borrow safely.";

/** Leads with the book's name and the query it owns; the range chart owns "famous singers' vocal ranges". */
const TITLE = `${ATLAS_TITLE}: How Famous Singers Sing`;

/** Chapters readable without Pro, counted from the contents rather than stated. */
const ATLAS_FREE_COUNT = ATLAS_CONTENTS.filter((c) => c.free).length;

/** Every singer the chapters cover, counted once. */
const ATLAS_SINGER_COUNT = new Set(
  ATLAS_CONTENTS.flatMap((c) => c.singers.map((s) => s.slug)),
).size;

export const metadata: Metadata = withCanonicalOpenGraph({
  keywords: routeKeywords("/atlas"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/atlas` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "book",
    images: [DEFAULT_OG_IMAGE],
  },
});

const PART_WORDS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];

const MAX_SINGERS_PER_CHAPTER_SECTION = 24;
type AtlasSinger = (typeof ATLAS_CONTENTS)[number]["singers"][number];

function SingerLinks({ singers }: { singers: AtlasSinger[] }) {
  return (
    <ul className="grid grid-cols-1 gap-x-6 pl-2 sm:grid-cols-2 lg:grid-cols-3">
      {singers.map((s) => (
        <li key={s.slug}>
          {/* No prefetch: the contents list every singer the book covers,
              several hundred links, and on a phone each one scrolling into
              view would otherwise download a singer page nobody asked for. */}
          <Link
            href={`/singers/${s.slug}`}
            prefetch={false}
            className="flex items-baseline justify-between gap-3 rounded-lg px-2 py-1 text-sm transition-colors hover:bg-panel"
          >
            <span className="min-w-0 truncate text-mut">{s.name}</span>
            <span className="tabular shrink-0 font-mono text-[11px] text-dim">
              {s.low}–{s.high}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The year each singer first became prominent, as their atlas entry gives it. */
const FIRST_PROMINENT = new Map(SINGERS_LITE.map((s) => [s.slug, s.activeFrom]));

/**
 * A chapter roster is in order of when each singer first became prominent
 * (scripts/compile-atlas.mjs), not by name, so a group is headed by that year
 * span. "Singers X through Y" read as an alphabetical range and pointed a
 * reader scanning for a name at the wrong group.
 */
function rosterGroupLabel(group: readonly { slug: string }[]): string {
  const a = FIRST_PROMINENT.get(group[0].slug);
  const b = FIRST_PROMINENT.get(group[group.length - 1].slug);
  return a === b ? `First prominent in ${a}` : `First prominent ${a}–${b}`;
}

function ChapterSingerIndex({
  chapterSlug,
  singers,
}: {
  chapterSlug: string;
  singers: AtlasSinger[];
}) {
  if (singers.length <= MAX_SINGERS_PER_CHAPTER_SECTION) {
    return (
      <RosterFold count={singers.length}>
        <SingerLinks singers={singers} />
      </RosterFold>
    );
  }

  const groups = balancedChunks(singers, MAX_SINGERS_PER_CHAPTER_SECTION);

  return (
    <RosterFold count={singers.length}>
      {groups.map((group, index) => {
        const headingId = `${chapterSlug}-singers-${index + 1}`;
        return (
          <section
            key={headingId}
            aria-labelledby={headingId}
            className="mt-4 first:mt-0"
          >
            <h4
              id={headingId}
              className="pl-2 font-mono text-[10px] uppercase tracking-[0.14em] text-dim"
            >
              {rosterGroupLabel(group)}
            </h4>
            <div className="mt-1">
              <SingerLinks singers={group} />
            </div>
          </section>
        );
      })}
    </RosterFold>
  );
}

export default function AtlasPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    ...edition("the-voice-atlas", "/atlas"),
    name: ATLAS_TITLE,
    description: DESCRIPTION,
    // Was an Organization named "Suede Sing" — the product name, not the
    // publisher entity and not a person. A paid book needs a named human
    // author, and the byline below is its on-page counterpart.
    author: AUTHOR_NODE,
    // Joins the estate graph the singer pages already use, so a consumer that
    // lands on the book can resolve the publisher and the site around it.
    publisher: ORG_PUBLISHER_NODE,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    hasPart: ATLAS_CONTENTS.filter((c) => c.free).map((c) => ({
      "@type": "Chapter",
      name: c.title,
      url: `${SITE_URL}/atlas/${c.slug}`,
      isAccessibleForFree: true,
    })),
  };

  return (
    <PageShell
      kicker={`Included with Pro · ${ATLAS_FREE_COUNT} chapters free`}
      title={
        <>
          {ATLAS_TITLE}
          <span className="mt-2 block text-2xl italic text-cool sm:text-3xl">How famous singers sing, voice by voice</span>
        </>
      }
      subtitle={`How do you recognize a voice in the first few seconds of a song? ${AUTHOR_NAME} takes you inside the sound of ${ATLAS_SINGER_COUNT} singers, from the weight of a low note to the way a chorus lifts.`}
      // In the header, so the free chapter the subtitle promises is one tap
      // away on the first phone screen rather than below the stats and prose.
      actions={
        <div className="grid max-w-lg grid-cols-[36%_minmax(0,1fr)] items-center gap-5 lg:max-w-sm lg:grid-cols-[43%_minmax(0,1fr)]">
          <BookCover slug="the-voice-atlas" />
          <AtlasCta />
        </div>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap gap-8">
            <Stat label="Chapters" value={ATLAS_CONTENTS.length} tone="ink" />
            <Stat
              label="Words"
              value={ATLAS_WORDS.toLocaleString("en-US")}
              tone="ink"
            />
            <Stat label="Parts" value={ATLAS_PARTS.length} tone="cool" />
          </div>
          <AuthorByline className="mt-5">. Published by Suede.</AuthorByline>
          <p className="mt-5 max-w-3xl text-mut">
            The Voice Atlas is a listening guide to the singers behind the numbers.
            Pick a voice you love and open the{" "}
            <Link href="/singers" prefetch={false} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              famous vocal ranges chart
            </Link>
            . Compare their span with your own on the keyboard, then turn to
            their entry in the book with a favorite recording playing.
          </p>
          <p className="mt-5 max-w-3xl text-mut">
            Six opening chapters teach you how to read a range claim and
            describe what you hear. The genre chapters trace extreme notes
            back to recordings and point out details you can try in your own
            key. Two appendices collect the records and group the singers by voice type.
          </p>
          <p className="mt-3 max-w-3xl text-mut">
            Looking for the conventional range of a tenor, soprano or bass
            rather than a particular singer? The free{" "}
            <Link
              href="/atlas/vocal-range-by-voice-type"
              className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet"
            >
              vocal range by voice type
            </Link>{" "}
            reference puts all eight voice types in one table.
          </p>
          <p className="mt-3 max-w-3xl text-sm text-mut">
            The contents below list every chapter and every singer covered. They are
            free, along with the first three chapters and each singer&rsquo;s{" "}
            <Link href="/singers" prefetch={false} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              range page
            </Link>
            . Pro unlocks the chapter text, the entry notes and the PDF, and
            the{" "}
            <Link href={rangeTestHref()} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              range test
            </Link>{" "}
            gives you your own numbers to read it with.
          </p>
        </Card>

        {ATLAS_PARTS.map((part, i) => (
          <Fragment key={part.part}>
          {/* One sentence from chapter 1 between the first two parts. */}
          {i === 1 && (
            <PullQuote
              quote="The atlas is a map of other people's territory. The point of a map is to plan your own route, not to stand on it."
              emphasis="own"
              byline="Chapter 1 · How to read an entry"
            />
          )}
          <Card>
            <SectionLabel>Part {PART_WORDS[i] ?? i + 1}</SectionLabel>
            <h2 className="mt-3 text-xl">{part.part}</h2>
            <ol className="mt-4 divide-y divide-line/50">
              {part.chapters.map((c) => (
                <li key={c.slug} className="py-3">
                  <Link
                    href={`/atlas/${c.slug}`}
                    className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 rounded-xl px-2 py-1 transition-colors hover:bg-panel"
                  >
                    <span className="tabular font-mono text-xs text-dim">
                      {String(c.order).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <h3 className="flex items-baseline gap-x-3 text-sm text-ink">
                        {c.title}
                        {c.free && (
                          <span className="shrink-0 rounded-full border border-violet/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-violet-ink">
                            free
                          </span>
                        )}
                      </h3>
                      {c.summary && (
                        <span className="mt-0.5 block text-sm text-mut">
                          {c.summary}
                        </span>
                      )}
                    </span>
                  </Link>
                  {c.singers.length > 0 && (
                    <ChapterSingerIndex
                      chapterSlug={c.slug}
                      singers={c.singers}
                    />
                  )}
                </li>
              ))}
            </ol>
          </Card>
          </Fragment>
        ))}

        <Card>
          <SectionLabel>The other book</SectionLabel>
          <p className="mt-3 max-w-2xl text-sm text-mut">
            Every Pro plan includes {LIBRARY_LINE}. <em>The Measured Voice</em> is the training
            manual: how the voice works, how to read your own measurements,
            and a twelve-week program.{" "}
            <Link href="/book" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              Its contents page and three of its chapters are free too
            </Link>
            .
          </p>
          <p className="mt-3 max-w-2xl text-sm text-mut">
            The PDF of this book is part of the same library:{" "}
            <Link href="/pro/books/the-voice-atlas" prefetch={false} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              The Voice Atlas PDF details
            </Link>
            .
          </p>
        </Card>

        <p className="max-w-3xl text-xs text-dim">
          Ranges are commonly cited figures compiled from recordings and public
          discussion, not lab measurements, and the extremes are one-off
          recorded moments rather than anyone&rsquo;s everyday voice. The
          technique notes describe how voices sound on record.
        </p>
        <SafetyLine />
      </div>
    </PageShell>
  );
}
