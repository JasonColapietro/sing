import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, withCanonicalOpenGraph } from "@/lib/og";
import Link from "next/link";
import { Fragment } from "react";
import {
  BOOK_CONTENTS,
  BOOK_PARTS,
  BOOK_TITLE,
  BOOK_WORDS,
} from "@/lib/book-data";
import { AUTHOR_NAME, AUTHOR_NODE } from "@/lib/author";
import { ORG_PUBLISHER_NODE } from "@/lib/organization";
import { PROGRAMME_PART } from "@/lib/programme-exit-tests";
import { SITE_URL } from "@/lib/site";
import { AuthorByline } from "@/components/book/byline";
import { edition } from "@/lib/library-schema";
import { BookCover } from "@/components/book/cover";
import { BookCta } from "@/components/book/cta";
import { PullQuote } from "@/components/book/pull-quote";
import { SafetyLine } from "@/components/learn/safety-note";
import { BookProgramNote } from "@/components/book/program-link";
import { Card, PageShell, SectionLabel, Stat } from "@/components/ui";
import { routeKeywords } from "@/lib/keywords";
import { LIBRARY_LINE } from "@/lib/pro-inventory";

const DESCRIPTION = `${BOOK_TITLE}: a ${BOOK_CONTENTS.length}-chapter singing book on how the voice works, reading your measurements, a twelve-week program and song choice. Included with Pro.`;

/** The search-facing title: the book's name plus the term people search for. */
const PAGE_TITLE = `${BOOK_TITLE}: A Singing Book`;

/** Chapters readable without Pro, counted from the contents rather than stated. */
const FREE_COUNT = BOOK_CONTENTS.filter((c) => c.free).length;

export const metadata: Metadata = withCanonicalOpenGraph({
  keywords: routeKeywords("/book"),
  title: PAGE_TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/book` },
  openGraph: {
    title: PAGE_TITLE,
    description: DESCRIPTION,
    type: "book",
    images: [DEFAULT_OG_IMAGE],
  },
});

export default function BookPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    ...edition("the-measured-voice", "/book"),
    name: BOOK_TITLE,
    description: DESCRIPTION,
    // Was an Organization named "Suede Sing" — the product name, not the
    // publisher entity and not a person. A paid book needs a named human
    // author, and the byline below is its on-page counterpart.
    author: AUTHOR_NODE,
    // Joins the estate graph the singer pages already use, so a consumer that
    // lands on the book can resolve the publisher and the site around it.
    publisher: ORG_PUBLISHER_NODE,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    hasPart: BOOK_CONTENTS.filter((c) => c.free).map((c) => ({
      "@type": "Chapter",
      name: c.title,
      url: `${SITE_URL}/book/${c.slug}`,
      isAccessibleForFree: true,
    })),
  };

  return (
    <PageShell
      kicker={`Included with Pro · ${FREE_COUNT} chapters free`}
      title={
        <>
          {BOOK_TITLE}
          <span className="mt-2 block text-2xl italic text-cool sm:text-3xl">A singing book with a twelve-week practice plan</span>
        </>
      }
      subtitle={`You can hit the high note once. Can you sing the whole chorus three times? In ${BOOK_TITLE}, ${AUTHOR_NAME} shows you how to find the keys that fit your voice and build a twelve-week practice plan around what you hear.`}
      // In the header, not at the foot of the first card: on a phone the card's
      // stats and paragraphs pushed "Read a free chapter" a screen and a half
      // below the subtitle that promises it.
      actions={
        <div className="grid max-w-lg grid-cols-[36%_minmax(0,1fr)] items-center gap-5 lg:max-w-sm lg:grid-cols-[43%_minmax(0,1fr)]">
          <BookCover slug="the-measured-voice" />
          <BookCta />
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
            <Stat label="Chapters" value={BOOK_CONTENTS.length} tone="ink" />
            <Stat
              label="Words"
              value={BOOK_WORDS.toLocaleString("en-US")}
              tone="ink"
            />
            <Stat label="Parts" value={BOOK_PARTS.length} tone="cool" />
          </div>
          <AuthorByline className="mt-5">. Published by Suede.</AuthorByline>
          <p className="mt-5 max-w-2xl text-mut">
            Start with a recording of a line that keeps giving you trouble. Find
            where your voice changes gear, learn what a pitch trace can tell
            you, then try that line a step lower. The twelve-week program takes
            you from a first range test to a set of songs you can sing with confidence.
          </p>
          <p className="mt-3 max-w-2xl text-sm text-mut">
            Read {FREE_COUNT} chapters free. Every Pro plan includes all {BOOK_CONTENTS.length} chapters
            and a PDF you can keep.
          </p>
        </Card>

        {BOOK_PARTS.map((part, i) => (
          <Fragment key={part.part}>
          {/* One sentence from chapter 7 between the first two parts,
              verbatim: it must still be in content/book/07-*.md. */}
          {i === 1 && (
            <PullQuote
              quote="No test hands you your tessitura; you find it by feel."
              emphasis="feel"
              byline="Chapter 7 · Your range is not one number"
            />
          )}
          <Card>
            <SectionLabel>
              Part {["one", "two", "three", "four", "five"][i] ?? i + 1}
            </SectionLabel>
            <h2 className="mt-3 text-xl">{part.part}</h2>
            <ol className="mt-4 divide-y divide-line/50">
              {part.chapters.map((c) => (
                <li key={c.slug}>
                  <Link
                    href={`/book/${c.slug}`}
                    className="grid grid-cols-[2rem_minmax(0,1fr)] gap-3 rounded-xl px-2 py-3 transition-colors hover:bg-panel"
                  >
                    <span className="tabular font-mono text-xs text-dim">
                      {String(c.order).padStart(2, "0")}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-baseline gap-x-3 text-sm font-medium text-ink">
                        {c.title}
                        {c.free && (
                          <span className="shrink-0 rounded-full border border-violet/50 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-violet-ink">
                            free
                          </span>
                        )}
                      </span>
                      {c.summary && (
                        <span className="mt-0.5 block text-sm text-mut">
                          {c.summary}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            {/* The plan this part describes, run day by day in the app. */}
            {part.part === PROGRAMME_PART && (
              <BookProgramNote scope="plan" className="mt-4 max-w-2xl text-sm text-mut" />
            )}
          </Card>
          </Fragment>
        ))}

        <Card>
          <SectionLabel>The other book</SectionLabel>
          <p className="mt-3 max-w-2xl text-sm text-mut">
            Every Pro plan includes {LIBRARY_LINE}. <em>The Voice Atlas</em> is the reference:
            the range, tone and technique of every voice in the singer library,
            with the songs where the extreme notes happened.{" "}
            <Link href="/atlas" prefetch={false} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              Its contents page and first three chapters are free
            </Link>
            .
          </p>
          <p className="mt-3 max-w-2xl text-sm text-mut">
            The PDF of this book is part of the same library:{" "}
            <Link href="/pro/books/the-measured-voice" prefetch={false} className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              The Measured Voice PDF details
            </Link>
            .
          </p>
        </Card>

        {/* The contents end on a next step: the header's pair again. */}
        <BookCta />

        <SafetyLine />
      </div>
    </PageShell>
  );
}
