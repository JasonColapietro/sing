import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompareBreadcrumbs, LINK_CLASS } from "@/components/compare/parts";
import { AuthorByline } from "@/components/book/byline";
import { Card, PageShell, SectionLabel } from "@/components/ui";
import { AUTHOR_ID, AUTHOR_NODE } from "@/lib/author";
import { roomLabel, termId } from "@/lib/glossary";
import {
  GLOSSARY_PATH,
  GLOSSARY_TERM_PAGES,
  glossaryTermHref,
  glossaryTermPage,
  hasPractice,
  type GlossaryTermPage,
  type TermUseKind,
} from "@/lib/glossary-pages";
import { jsonLdScriptProps } from "@/lib/json-ld";
import { glossaryTermKeywords } from "@/lib/keywords";
import { firstFit } from "@/lib/meta-fit";
import { DEFAULT_OG_IMAGE, withCanonicalOpenGraph } from "@/lib/og";
import { ORG_ID, ORG_PUBLISHER_NODE } from "@/lib/organization";
import { breadcrumbListJsonLd, type Crumb } from "@/lib/page-jsonld";
import { SITE_URL, rangeTestHref } from "@/lib/site";

interface Params {
  term: string;
}

// The term pages are a fixed set built from lib/glossary.ts, so anything else
// is a typo and should 404 rather than render on demand.
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return GLOSSARY_TERM_PAGES.map((page) => ({ term: page.slug }));
}

const RANGE_TEST_HREF = rangeTestHref();
/** The range room's bare path, as entries and tool guides key it; links use RANGE_TEST_HREF. */
const RANGE_ROOM = RANGE_TEST_HREF.split("?")[0];

/** The title names practice only when the page links a drill or a module. */
function pageTitle(page: GlossaryTermPage): string {
  const { term } = page.entry;
  return firstFit([
    ...(hasPractice(page)
      ? [
          `${term} in Singing: Definition and How to Practice It`,
          `${term} in Singing: Definition and Practice`,
        ]
      : []),
    `${term} in Singing: Definition and Examples`,
    `${term} in Singing: Definition`,
    `${term}: Singing Definition`,
  ]);
}

function pageDescription(page: GlossaryTermPage): string {
  // The room sentence follows, so a short definition still fills the snippet;
  // withCanonicalOpenGraph trims the pair to whole sentences.
  return `${page.entry.term} in singing: ${page.entry.definition} ${page.entry.where}`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { term } = await params;
  const page = glossaryTermPage(term);
  if (!page) return {};
  const title = pageTitle(page);
  const description = pageDescription(page);
  return withCanonicalOpenGraph({
    title,
    description,
    keywords: glossaryTermKeywords(page.entry.term, page.entry.aka),
    alternates: { canonical: `${SITE_URL}${page.path}` },
    openGraph: { title, description, type: "article", images: [DEFAULT_OG_IMAGE] },
  });
}

const USE_HEADINGS: Record<TermUseKind, string> = {
  guide: "In the singing guides",
  lesson: "In the free voice lessons",
  chapter: "In the free book chapters",
  room: "In the practice rooms",
};

const USE_ORDER: readonly TermUseKind[] = ["guide", "lesson", "chapter", "room"];

export default async function GlossaryTermRoute({
  params,
}: {
  params: Promise<Params>;
}) {
  const { term } = await params;
  const page = glossaryTermPage(term);
  if (!page) notFound();

  const { entry, drill } = page;
  const lower = entry.term.charAt(0).toLowerCase() + entry.term.slice(1);
  const url = `${SITE_URL}${page.path}`;
  const setId = `${SITE_URL}${GLOSSARY_PATH}#glossary`;
  const title = pageTitle(page);
  const trail: Crumb[] = [
    { name: "Suede Sing", path: "" },
    { name: "Singing glossary", path: GLOSSARY_PATH },
    { name: entry.term, path: page.path },
  ];
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      ORG_PUBLISHER_NODE,
      AUTHOR_NODE,
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description: pageDescription(page),
        inLanguage: "en",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": ORG_ID },
        author: { "@id": AUTHOR_ID },
        mainEntity: { "@id": `${url}#term` },
        breadcrumb: breadcrumbListJsonLd(trail),
      },
      {
        "@type": "DefinedTerm",
        "@id": `${url}#term`,
        name: entry.term,
        description: entry.definition,
        url,
        ...(entry.aka ? { alternateName: entry.aka } : {}),
        termCode: termId(entry.term),
        inDefinedTermSet: { "@id": setId, name: "Suede Sing singing glossary", url: `${SITE_URL}${GLOSSARY_PATH}` },
      },
    ],
  };

  return (
    <PageShell
      kicker={`Singing glossary · ${page.section}`}
      title={`${entry.term} in singing: what it means`}
      subtitle={entry.definition}
    >
      <script {...jsonLdScriptProps(jsonLd)} />
      <CompareBreadcrumbs crumbs={trail} />

      <div className="space-y-6">
        <Card>
          <AuthorByline lead="Written by" className="mb-4" />
          <SectionLabel>Definition</SectionLabel>
          <h2 className="mt-3 text-xl">What does {lower} mean in singing?</h2>
          <p className="mt-3 max-w-3xl text-mut">{entry.definition}</p>
          {entry.aka && (
            <p className="mt-2 max-w-3xl text-sm text-dim">
              Also called: {entry.aka.join(", ")}.
            </p>
          )}
          <p className="mt-4 max-w-3xl text-sm text-mut">
            This is the one-sentence entry from the{" "}
            <Link href={`${GLOSSARY_PATH}#${termId(entry.term)}`} className={LINK_CLASS}>
              singing terms glossary
            </Link>
            . Everything below is quoted from the pages on this site that use the
            word, each linked to its source.
          </p>
        </Card>

        <Card>
          <SectionLabel>In the app</SectionLabel>
          <h2 className="mt-3 text-xl">
            {hasPractice(page) ? `Where to see and practice ${lower}` : `Where to see ${lower} at work`}
          </h2>
          <p className="mt-3 max-w-3xl text-mut">
            {entry.where}{" "}
            <Link
              href={entry.href === RANGE_ROOM ? RANGE_TEST_HREF : entry.href}
              prefetch={entry.href.startsWith("/singers") ? false : undefined}
              className={LINK_CLASS}
            >
              Open {roomLabel(entry.href)}
            </Link>
            .
          </p>
          {drill && (
            <p className="mt-3 max-w-3xl text-mut">
              <Link href={`/warmups?exercise=${drill.id}`} className={LINK_CLASS}>
                Free warmup: {drill.title}
              </Link>
              . {drill.desc} {drill.tip}
            </p>
          )}
          {entry.tryIt && (
            <p className="mt-3 max-w-3xl text-mut">
              <Link href={entry.tryIt.href} className={LINK_CLASS}>
                Try it: {entry.tryIt.label}
              </Link>
              .
            </p>
          )}
          {page.module && (
            <p className="mt-3 max-w-3xl text-mut">
              The free voice course trains this in the module{" "}
              <Link href={page.module.href} className={LINK_CLASS}>
                {page.module.name}
              </Link>
              .
            </p>
          )}
        </Card>

        <Card>
          <SectionLabel>In use</SectionLabel>
          <h2 className="mt-3 text-xl">How the guides and lessons use {lower}</h2>
          {USE_ORDER.map((kind) => {
            const uses = page.uses.filter((use) => use.kind === kind);
            if (uses.length === 0) return null;
            return (
              <div key={kind} className="mt-6">
                <h3 className="text-lg text-ink">{USE_HEADINGS[kind]}</h3>
                <ul className="mt-3 space-y-4">
                  {uses.map((use) => (
                    <li key={use.href} className="max-w-3xl">
                      <blockquote cite={`${SITE_URL}${use.href}`} className="border-l-2 border-line pl-4 text-mut">
                        {use.quote}
                      </blockquote>
                      <p className="mt-1.5 pl-4 text-sm text-dim">
                        From{" "}
                        <Link
                          href={use.href === RANGE_ROOM ? RANGE_TEST_HREF : use.href}
                          prefetch={use.href.startsWith("/atlas") ? false : undefined}
                          className={LINK_CLASS}
                        >
                          {use.label}
                        </Link>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Card>

        {page.singers.length > 0 && (
          <Card>
            <SectionLabel>In real voices</SectionLabel>
            <h2 className="mt-3 text-xl">Singers whose profiles mention {lower}</h2>
            <ul className="mt-4 space-y-4">
              {page.singers.map((singer) => (
                <li key={singer.slug} className="max-w-3xl">
                  <blockquote className="border-l-2 border-line pl-4 text-mut">{singer.quote}</blockquote>
                  <p className="mt-1.5 pl-4 text-sm text-dim">
                    From{" "}
                    <Link href={`/singers/${singer.slug}`} prefetch={false} className={LINK_CLASS}>
                      {singer.name}&apos;s vocal range profile
                    </Link>
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-5 max-w-3xl text-sm text-mut">
              Every profile is in the{" "}
              <Link href="/singers" prefetch={false} className={LINK_CLASS}>
                chart of famous singers&apos; vocal ranges
              </Link>
              .
            </p>
          </Card>
        )}

        <Card>
          <SectionLabel>Related terms</SectionLabel>
          <h2 className="mt-3 text-xl">Terms that sit next to {lower}</h2>
          <ul className="mt-4 space-y-3">
            {page.related.map((other) => (
              <li key={other.term} className="max-w-3xl text-sm text-mut">
                <Link href={glossaryTermHref(other.term)} className={LINK_CLASS}>
                  {other.term}
                </Link>
                : {other.definition}
              </li>
            ))}
          </ul>
          <p className="mt-5 max-w-3xl text-sm text-mut">
            <Link href={GLOSSARY_PATH} className={LINK_CLASS}>
              See every term in the singing glossary
            </Link>
            , or{" "}
            <Link href={RANGE_TEST_HREF} className={LINK_CLASS}>
              take the free vocal range test
            </Link>{" "}
            to get your own lowest and highest notes.
          </p>
        </Card>
      </div>
    </PageShell>
  );
}
