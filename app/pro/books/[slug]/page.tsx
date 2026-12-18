import Link from "next/link";
import { notFound } from "next/navigation";
import { BookCover } from "@/components/book/cover";
import { PdfDownload } from "@/components/book/pdf-download";
import { ProClient } from "@/components/pro/pro-client";
import { BOOK_PRACTICE } from "@/lib/book-practice";
import { AUTHOR_NODE } from "@/lib/author";
import { normalizeKeywords } from "@/lib/keywords";
import { bookActionPath, LIBRARY_BOOKS, LIBRARY_NODES } from "@/lib/library-schema";
import { withCanonicalOpenGraph } from "@/lib/og";
import { ORG_PUBLISHER_NODE } from "@/lib/organization";
import { isPlanOnSale } from "@/lib/pro-shared";
import { countWord, LIBRARY_PDF_COUNT, WORKBOOK_COUNT, WORKBOOK_LESSONS } from "@/lib/pro-inventory";
import { SITE_URL } from "@/lib/site";

// An open signup window can close between deployments.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return LIBRARY_BOOKS.map(({ slug }) => ({ slug }));
}

function titleFor(slug: string) {
  const index = LIBRARY_BOOKS.findIndex((book) => book.slug === slug);
  if (index === -1) notFound();
  return { book: LIBRARY_BOOKS[index], edition: LIBRARY_NODES[index] };
}

export async function generateMetadata({ params }: Props) {
  const { book, edition } = titleFor((await params).slug);
  const isWorkbook = "topic" in book;
  return withCanonicalOpenGraph({
    title: `${book.title} PDF with Suede Pro`,
    description: book.description,
    keywords: normalizeKeywords([
      book.title,
      isWorkbook ? book.topic : "singing technique book",
      "singing PDF",
      "Suede Sing",
    ]),
    alternates: { canonical: `${SITE_URL}${bookActionPath(book.slug)}` },
    openGraph: {
      type: "book",
      images: [{ url: edition.image, alt: book.title, width: isWorkbook ? 735 : 670, height: 950 }],
    },
  });
}

export default async function BookActionPage({ params }: Props) {
  const { book, edition } = titleFor((await params).slug);
  const practice = BOOK_PRACTICE.find(({ slug }) => slug === book.slug);
  // One URL per @id, as /book and /atlas do: the edition keeps the @id and
  // url it has everywhere else (its reading page or its /pro card), and this
  // lander is a WebPage of its own, at its own address, about that edition.
  // Overriding the edition's url here gave one @id two URLs across the site.
  const pageUrl = `${SITE_URL}${bookActionPath(book.slug)}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        ...edition,
        author: "href" in book ? AUTHOR_NODE : ORG_PUBLISHER_NODE,
        publisher: ORG_PUBLISHER_NODE,
      },
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `${book.title} PDF with Suede Pro`,
        mainEntity: { "@id": edition["@id"] },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
      />
      <ProClient
        initialMonthlyOpen={isPlanOnSale("monthly")}
        book={{
          details: (
            <>
              <div className="flex items-center gap-5 md:mb-7 md:block">
                <BookCover slug={book.slug} className="w-24 sm:w-32 md:mb-7 md:w-56" />
                <div>
                  <span className="font-mono text-xs uppercase tracking-wider text-violet-ink">
                    {"href" in book ? `${book.chapters} chapters` : `${WORKBOOK_LESSONS / WORKBOOK_COUNT} lessons`} · PDF
                  </span>
                  <h1 className="mt-2 text-3xl sm:text-4xl md:text-5xl">{book.title}</h1>
                  <p className="mt-2 text-sm text-mut">
                    {"href" in book ? `By ${AUTHOR_NODE.name}` : book.topic}
                  </p>
                </div>
              </div>
              <p className="mt-5 text-lg">{book.description}</p>
              <p className="mt-3 text-sm text-mut">
                Every Pro plan includes this title and the rest of the{" "}
                <Link href="/pro#library" className="text-violet-ink underline underline-offset-4">
                  {countWord(LIBRARY_PDF_COUNT)}-title library
                </Link>. Download all {countWord(LIBRARY_PDF_COUNT)} PDFs to keep.
              </p>
              {"href" in book && (
                <Link href={book.href} className="mt-4 inline-block text-sm text-violet-ink underline underline-offset-4">
                  Read the free chapters
                </Link>
              )}
              {/* The five PDF pages were reachable only from /pro; each now
                  names the other four. */}
              <p className="mt-4 text-sm text-mut">
                Also in the library:{" "}
                {LIBRARY_BOOKS.filter((other) => other.slug !== book.slug).map((other, i) => (
                  <span key={other.slug}>
                    {i > 0 && ", "}
                    <Link href={bookActionPath(other.slug)} prefetch={false} className="text-violet-ink underline underline-offset-4">
                      {other.title}
                    </Link>
                  </span>
                ))}
                .
              </p>
            </>
          ),
          practice: practice && (
            <section aria-labelledby="practice-title" className="border-t border-line bg-panel/40">
              <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
                <h2 id="practice-title" className="text-2xl sm:text-3xl">{practice.heading}</h2>
                <p className="mt-4 leading-relaxed text-mut">{practice.focus}</p>
                <p className="mt-4 leading-relaxed">{practice.example}</p>
                <Link href={practice.href} className="mt-5 inline-block text-violet-ink underline underline-offset-4">
                  {practice.link}
                </Link>
              </div>
            </section>
          ),
          download: "download" in book
            ? <PdfDownload book={book.download} filename={`${book.slug}.pdf`} title={book.title} />
            : <PdfDownload workbook={book} />,
        }}
      />
    </>
  );
}
