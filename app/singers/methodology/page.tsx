import type { Metadata } from "next";
import Link from "next/link";
import { Card, LinkButton, PageShell } from "@/components/ui";
import { SINGER_RANGE_DISCLAIMER } from "@/lib/singer-editorial";
import { DEFAULT_OG_IMAGE, OG_LOCALE, OG_SITE_NAME } from "@/lib/og";
import { SITE_URL, rangeTestHref } from "@/lib/site";
import { routeKeywords } from "@/lib/keywords";
import { webPageJsonLd } from "@/lib/page-jsonld";

const TITLE = "Why Singer Vocal Ranges Differ Between Sources";
const DESCRIPTION =
  "Why singer vocal ranges differ between websites, how to compare song scores and performance claims, and what reported notes tell you. Test your own range.";

export const metadata: Metadata = {
  keywords: routeKeywords("/singers/methodology"),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/singers/methodology` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: "website",
    url: `${SITE_URL}/singers/methodology`,
    siteName: OG_SITE_NAME,
    locale: OG_LOCALE,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function SingerMethodologyPage() {
  return (
    <PageShell
      kicker="Editorial standards"
      title="Why singer vocal ranges differ, and how we handle the evidence"
      subtitle="Singer vocal ranges differ between sources because they count different things: written notes in selected songs, isolated live notes across a career, or brief effects. This page explains what our catalog reports, what individual sources can establish, and how to correct the record."
      actions={
        <>
          <LinkButton href={rangeTestHref()} size="md">Test my vocal range</LinkButton>
          <LinkButton href="/singers" prefetch={false} variant="outline" size="md">← All singers</LinkButton>
        </>
      }
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd({ path: "/singers/methodology", name: TITLE, description: DESCRIPTION })) }}
      />
      <div className="space-y-6">
        <Card>
          <h2 className="text-xl">Why do vocal range websites disagree?</h2>
          <p className="mt-3 max-w-3xl text-mut">
            Two range charts may be answering different questions. One may list
            written notes in selected songs; another may include isolated notes
            from live performances across a career. Neither number alone establishes
            a comfortable range or definitive voice type. Check what was counted
            before choosing the larger number.
          </p>
          <ol className="mt-5 max-w-3xl list-decimal space-y-4 pl-5 text-mut">
            <li><strong className="text-ink">Match the version.</strong>{" "}
              Are both sources discussing the same recording, live performance,
              arrangement, and key? One score is not a record of everything its
              performer has sung.
            </li>
            <li><strong className="text-ink">Check the note convention.</strong>{" "}
              Confirm the octave numbering before comparing endpoints: this site writes
              every note in{" "}
              <Link href="/atlas/notes-octaves-and-the-keyboard" className="text-violet-ink underline underline-offset-4">
                scientific pitch notation, where C4 is middle C
              </Link>
              . A note label without its convention can make two claims look farther
              apart than they are.
            </li>
            <li><strong className="text-ink">Ask what was counted.</strong>{" "}
              Look for distinctions between sustained notes, brief effects, falsetto,
              and whistle register. Do not silently combine different definitions of range.
            </li>
            <li><strong className="text-ink">Follow the evidence.</strong>{" "}
              A recording and timestamp let another reader check a claim. Repeated
              charts are not independent verification if they repeat the same
              unsourced figure.
            </li>
          </ol>
          <p className="mt-5 max-w-3xl text-mut">
            See the{" "}
            <Link href="/singers/olivia-rodrigo#evidence" prefetch={false} className="text-violet-ink underline underline-offset-4">
              Olivia Rodrigo source review
            </Link>: song-level evidence and disputed voice-type labels are described
            separately from the catalog&apos;s reported range.
          </p>
        </Card>
        <Card>
          <h2 className="text-xl">A worked example from Freddie Mercury’s recordings</h2>
          <p className="mt-3 max-w-3xl text-mut">
            How many octaves did Freddie Mercury sing on record? Christian Herbst and
            colleagues found F#2 to G5 on the isolated vocal tracks they examined.
            That is 37 semitones, or three octaves plus one semitone. The{" "}
            <Link href="/singers/freddie-mercury#evidence" prefetch={false} className="text-violet-ink underline underline-offset-4">
              Freddie Mercury profile
            </Link>{" "}
            lists a wider reported span of F2 to F6. When citing the 37-semitone figure,
            identify the sample of recordings so readers can tell which question it answers.{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/27079680/" className="text-violet-ink underline underline-offset-4">
              Read the original study.
            </a>
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Scope of this index</h2>
          <p className="mt-3 max-w-3xl text-mut">{SINGER_RANGE_DISCLAIMER}</p>
        </Card>

        <Card>
          <h2 className="text-xl">Source hierarchy</h2>
          <p className="mt-3 max-w-3xl text-mut">
            We prefer direct statements, credited scores, documented performances, specialist
            analysis, and reputable interviews or profiles. A source is shown with the limited
            claim it supports, rather than being stretched into proof of a singer&apos;s whole career.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Song scores have limited scope</h2>
          <p className="mt-3 max-w-3xl text-mut">
            A licensed score can document the written compass of one arrangement. It cannot by
            itself establish a performer&apos;s physiological limits, voice type, comfortable range,
            or career-wide extremes.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Studio, live, and register distinctions</h2>
          <p className="mt-3 max-w-3xl text-mut">
            A note captured in a studio, heard in a live performance, sung in whistle register,
            produced in falsetto, or made with a microphone does not carry the same meaning as a
            sustained full-voice note. We identify those distinctions when the evidence does.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Disputes, confidence, and human review</h2>
          <p className="mt-3 max-w-3xl text-mut">
            Source-reviewed records name a human dataset editor, a review date, sources, and a
            confidence level: limited, moderate, or high. A disputed record means the evidence
            was reviewed and does not support a settled catalog claim. Records marked Review
            confirmed carry an owner confirmation of an earlier catalog review: they name the
            editor and confirmation date and do not verify either endpoint against a recording
            or score. A few also list individual sources, each shown with the limited claim it
            supports and a confidence level; those sources do not verify the endpoints either. A
            profile marked Individual review pending has had no individual review yet.
          </p>
          <p className="mt-3 max-w-3xl text-mut">
            Most profiles read &ldquo;Review confirmed&rdquo;. That means the site&apos;s owner
            confirmed an earlier catalog review of the record. It adds no new sources, review date or
            confidence level, and the endpoints are still not checked against recordings.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Reported range is not comfortable tessitura</h2>
          <p className="mt-3 max-w-3xl text-mut">
            A reported range may include isolated extremes at either end. Comfortable tessitura is
            the part of a voice a singer can use repeatedly, musically, and without strain; it is
            usually narrower and cannot be inferred from a headline range alone.
          </p>
        </Card>

        <Card>
          <h2 className="text-xl">Corrections</h2>
          <p className="mt-3 max-w-3xl text-mut">
            See a claim that needs correction? Please send the page, recording details, timestamp,
            supporting source, and your proposed wording through the{" "}
            <Link href="/contact" className="text-violet-ink underline underline-offset-4">
              correction workflow
            </Link>
            .
          </p>
        </Card>
      </div>
    </PageShell>
  );
}
