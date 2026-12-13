"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ATLAS_CONTENTS, ATLAS_TITLE } from "@/lib/atlas-data";
import { BOOK_CONTENTS, BOOK_TITLE } from "@/lib/book-data";
import { bookActionPath } from "@/lib/library-schema";
import { ATLAS_PROFILES_NOTE, BOOKS, countWord, LIBRARY_PDF_COUNT, PRO_PROGRAM_COUNT, WORKBOOK_LESSONS } from "@/lib/pro-inventory";

const PDFS = countWord(LIBRARY_PDF_COUNT);
import { useProReady, useProState } from "@/lib/pro";
import { jumpInPage, SectionLabel } from "@/components/ui";
import { BookCover } from "@/components/book/cover";
import { PdfDownload } from "@/components/book/pdf-download";
import workbooks from "@/lib/workbooks.json";
import { AUTHOR_NAME } from "@/lib/author";
import { Claim } from "./claim";
import { NotPro } from "./gate";

/**
 * What a buyer gets the moment the payment clears, each thing drawn once: the
 * five-volume library with chapter previews, a real pro pack card,
 * and the perks with nothing more to draw. The showcase above the buy card
 * keeps only the charts and the take drawing; the rest of "what Pro adds"
 * lives here, so the card is not a showcase's length down the page.
 *
 * Rules:
 * - Every chapter title is public metadata (BOOK_CONTENTS, ATLAS_CONTENTS
 *   hold no chapter bodies), so the contents ship to everyone while the gated
 *   prose stays on the server. The titles are read from that data, never
 *   typed here.
 * - Figures come from lib/pro-inventory.ts and each is stated once here: the
 *   totals in the "book" and "warmups" perk sentences, each book’s own
 *   figures above its chapter list.
 * - `pack` is the server-rendered pack card (components/pro/pack-sample.tsx):
 *   it reads the exercise catalogue, which this client bundle must not carry.
 * - Nothing here states a price or holds a buy button.
 */
export function UnlockStack({ pack }: { pack?: ReactNode }) {
  // A buyer lands back here seconds after paying, and a lifetime owner opens
  // /pro from the PRO pill: for them every chapter is open, so the list links
  // every chapter instead of locking what they own. The server snapshot is
  // not ready, so the prerendered HTML is the sales version.
  const pro = useProState();
  const owned = useProReady() && pro.active;
  return (
    <section
      id="unlocks"
      className="scroll-mt-20 border-t border-line"
      aria-labelledby="unlocks-heading"
    >
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div id="library" tabIndex={-1} className="scroll-mt-6 focus-visible:outline-none focus-visible:[&>h2]:decoration-violet/50 focus-visible:[&>h2]:underline focus-visible:[&>h2]:decoration-2 focus-visible:[&>h2]:underline-offset-4">
          <SectionLabel className="mb-4">
            {owned ? "Your Pro membership" : "Included with every Pro plan"}
          </SectionLabel>
          {/* The section-heading tier (components/ui.tsx SectionHeading), like
              every other h2 on the page. */}
          <h2 id="unlocks-heading" className="text-2xl sm:text-3xl">
            The Suede Sing library
          </h2>
          <p className="mt-3 max-w-2xl text-mut">
            {owned
              ? `Read either book online or download all ${PDFS} PDFs to keep.`
              : `Bring a song you love. Choose from ${WORKBOOK_LESSONS} workbook lessons to tune a tricky note, hold the beat or make a lyric yours. Read both books online and keep all ${PDFS} PDFs.`}
            {!owned && (
              <NotPro>
                {" "}
                <a
                  href="#buy"
                  onClick={jumpInPage}
                  className="inline-flex min-h-11 items-center font-medium text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
                >
                  See Pro plans
                </a>
              </NotPro>
            )}
          </p>

          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
            {BOOKS.map(({ slug, title, description, href, download }) => (
              <LibraryTitle key={slug} slug={slug} title={title} description={description} href={href}>
                {owned && <PdfDownload book={download} filename={`${slug}.pdf`} title={title} />}
              </LibraryTitle>
            ))}
            <section id="workbooks" aria-label="Singing workbooks" tabIndex={-1}
              className="grid scroll-mt-6 gap-8 focus-visible:outline-violet focus-visible:outline-offset-8 sm:col-span-2 sm:grid-cols-3 sm:gap-6 lg:col-span-3">
              {workbooks.map((workbook) => (
                <LibraryTitle
                  key={workbook.slug}
                  slug={workbook.slug}
                  title={workbook.title}
                  description={workbook.description}
                >
                  {owned && <PdfDownload workbook={workbook} />}
                </LibraryTitle>
              ))}
            </section>
          </div>

          <div className="mt-10 border-t border-line pt-8">
            <Claim id="book" />
            <p className="mt-2 text-sm text-mut">Both books by {AUTHOR_NAME}</p>
          </div>
          <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-2">
            <BookContents title={BOOK_TITLE} href="/book" entries={BOOK_CONTENTS} owned={owned} />
            <BookContents
              title={ATLAS_TITLE}
              href="/atlas"
              entries={ATLAS_CONTENTS}
              note={ATLAS_PROFILES_NOTE}
              owned={owned}
            />
          </div>
        </div>

        {/* Free-only nudges (this one, "Week 1 … is free" and a row's FREE
            badge) are NotPro: in the server HTML and a free visitor's first
            paint as before, hidden by the pre-paint for an owner, for whom
            nothing here is free or paid any more. */}
        <NotPro as="p" className="mt-6 text-sm text-mut">
          Start with the free chapter{" "}
          <Link
            href="/book/when-numbers-lie"
            className="text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
          >
            When the numbers lie to you
          </Link>
          {" "}to hear the difference between a pitch reading and a musical choice.
        </NotPro>

        {/* --- a pro pack as the warmups room draws it, beside the perks with
                nothing more to draw: the plan is the coach report at the top
                of the page, the other two are a limit lifted and a sync. Two
                columns of like weight on a desktop, so neither is a short
                claim beside an empty half. ------------------------------- */}
        <div className="mt-10 grid gap-x-10 gap-y-8 border-t border-line pt-8 lg:grid-cols-2">
          <div>
            <Claim id="warmups" />
            {pack && <div className="mt-4">{pack}</div>}
            <p className="mt-3 text-sm text-mut">
              Pro also opens {PRO_PROGRAM_COUNT} programs in full.
              <NotPro>
                {" "}
                <Link
                  href="/programs"
                  className="inline-flex min-h-11 items-center text-sm text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet"
                >
                  Week 1 of every program is free
                </Link>
              </NotPro>
            </p>
          </div>
          <div className="grid content-start gap-5 sm:grid-cols-3 lg:grid-cols-1 lg:gap-0 lg:divide-y lg:divide-line lg:[&>*]:py-5 lg:[&>*:first-child]:pt-0">
            {(["coach", "songs", "history"] as const).map((id) => (
              <Claim key={id} id={id} compact />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** A5 books and Letter workbooks stand at the same height on a wide shelf. */
function LibraryTitle({
  slug, title, description, href, children,
}: {
  slug: string;
  title: string;
  description: string;
  href?: "/book" | "/atlas";
  children: ReactNode;
}) {
  return (
    <article id={slug} className="relative scroll-mt-6 grid grid-cols-[36%_minmax(0,1fr)] items-start gap-5 sm:flex sm:flex-col sm:items-stretch">
      <BookCover slug={slug} className={href ? "mx-auto w-[91.2%]" : "w-full"} />
      <div className="flex flex-1 flex-col">
        <p className="font-mono text-label uppercase tracking-wider text-amber-ink">
          {href ? "Book" : "32-page workbook"}
        </p>
        <h3 className="mt-1.5 font-display text-[1.75rem] font-normal leading-[1.08] text-ink">
          {href ? (
            <Link
              href={href}
              prefetch={href === "/atlas" ? false : undefined}
              className="underline decoration-line2 decoration-1 underline-offset-4 after:absolute after:inset-0 hover:text-violet-ink focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-violet"
            >
              {title}
            </Link>
          ) : title}
        </h3>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-mut">{description}</p>
        {children ? (
          <div className="relative mt-4">{children}</div>
        ) : (
          <Link
            href={bookActionPath(slug)}
            prefetch={false}
            className="relative mt-2 inline-flex min-h-11 items-center self-start text-sm text-violet-ink underline underline-offset-4"
          >
            View PDF details<span className="sr-only"> for {title}</span>
          </Link>
        )}
      </div>
    </article>
  );
}

interface ContentsEntry {
  slug: string;
  order: number;
  title: string;
  part: string;
  free: boolean;
  words: number;
}

function BookContents({
  title,
  href,
  entries,
  note,
  owned,
}: {
  title: string;
  href: string;
  entries: readonly ContentsEntry[];
  /** One more line about the book, under its figures. */
  note?: string;
  /** Pro is active on this device: every chapter opens. */
  owned: boolean;
}) {
  const meta = BOOKS.find((b) => b.href === href);
  const free = entries.filter((e) => e.free).length;
  const visible = owned ? entries : entries.filter((e) => e.free);
  const locked = owned ? [] : entries.filter((e) => !e.free);
  const row = (entry: ContentsEntry) => (
    <li key={entry.slug}>
            {entry.free || owned ? (
              /* For an owner every row is a link, every chapter of both
                 books: about 1 MB of payload fetched in the background as the
                 list scrolls past. A visitor's few free rows keep Next's
                 default, like any other article link. */
              <Link
                href={`${href}/${entry.slug}`}
                prefetch={owned ? false : undefined}
                className="flex min-h-11 items-baseline gap-3 py-3 outline-offset-2 hover:text-violet-ink focus-visible:outline-2 focus-visible:outline-violet"
              >
                <span className="tabular w-6 shrink-0 font-mono text-[11px] text-violet-ink">
                  {entry.order}
                </span>
                <span className="min-w-0 flex-1 text-sm text-ink">
                  {entry.title}
                </span>
                {entry.free && (
                  <NotPro className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-violet-ink">
                    Free
                  </NotPro>
                )}
              </Link>
            ) : (
              /* Not a link, and not a button: there is nothing to open. Making
                 a locked title clickable to /pro from a page that *is* /pro
                 sends the reader in a circle. */
              <div className="flex items-baseline gap-3 py-2">
                <span className="tabular w-6 shrink-0 font-mono text-[11px] text-dim">
                  {entry.order}
                </span>
                <span className="min-w-0 flex-1 text-sm text-mut">
                  {entry.title}
                </span>
                <LockGlyph />
              </div>
            )}
    </li>
  );

  return (
    <div>
      <div>
        <h4 className="text-xl font-bold text-ink">{title}</h4>
        <p className="tabular mt-1.5 font-mono text-[11px] uppercase leading-5 tracking-[0.14em] text-dim">
          {entries.length} chapters
          <span className="mx-1.5 text-line2">·</span>
          {meta?.words.toLocaleString("en-US")} words
        </p>
        <p className="mt-1.5 text-xs text-mut">
          {owned
            ? `All ${entries.length} chapters are open to you.`
            : `${free} readable now, ${entries.length - free} with Pro.`}
        </p>
        {note && <p className="mt-1.5 text-xs text-mut">{note}</p>}
      </div>

      <div className="mt-4">
        <ol className="divide-y divide-line border-y border-line">
          {visible.map(row)}
        </ol>
        {/* A free reader's locked titles fold away: two full tables of
            contents ran to about two phone screens between the buy card and
            the comparison table. The count and the fold say what Pro opens;
            the titles are one tap away. An owner's list is their own, in full. */}
        {locked.length > 0 && (
          <details className="mt-1">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-mono text-[11px] uppercase tracking-[0.14em] text-violet-ink underline decoration-violet/50 underline-offset-4 hover:decoration-violet [&::-webkit-details-marker]:hidden">
              See the {locked.length} chapters Pro opens
            </summary>
            <ol className="mt-2 divide-y divide-line border-y border-line">
              {locked.map(row)}
            </ol>
          </details>
        )}
      </div>
    </div>
  );
}

function LockGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-3.5 w-3.5 shrink-0 text-dim"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      role="img"
      aria-label="Included with Pro"
    >
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
