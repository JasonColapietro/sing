import type { Metadata } from "next";
import { jsonLdScriptProps } from "@/lib/json-ld";
import { singerVoiceTypeKeywords } from "@/lib/keywords";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VOICE_TYPES, midiToLabel } from "@/lib/audio/notes";
import {
  SINGERS,
  VOICE_KINDS,
  type VoiceKind,
  joinNames,
  pluralVoice,
  rangeLabel,
  singersByVoiceType,
  spanOctaves,
  voiceTypeFromSlug,
  voiceTypeSlug,
} from "@/lib/singers";
import { REFERENCE_BANDS, statsFor } from "@/lib/singers-analysis";
import { getSingerEvidence } from "@/lib/singer-evidence";
import { withCanonicalOpenGraph } from "@/lib/og";
import { VOICE_TYPE_NOTES, VOICE_TYPE_PASSAGGIO } from "@/lib/voice-types";
import { HUB_FIGURES_NOTE, VOICE_TYPE_HUB_COPY, fillTokens, splitContrast } from "@/lib/singer-hub-copy";
import { ORG_PUBLISHER_NODE } from "@/lib/organization";
import { SITE_URL, rangeTestHref } from "@/lib/site";
import { HubChart } from "@/components/singers/hub-chart";
import { LinkedNames } from "@/components/singers/linked-names";
import { Card, LinkButton, PageShell, SectionLabel, Stat } from "@/components/ui";

interface Params {
  type: string;
}

// Pick contrasting examples editorially. Only show profiles still in the
// category, and always read their notes and evidence from the current data.
const EXAMPLE_SLUGS: Partial<Record<VoiceKind, string[]>> = {
  Contralto: ["amy-winehouse", "nina-simone"],
  "Mezzo-soprano": ["adele", "olivia-rodrigo"],
  Tenor: ["jeff-buckley", "luciano-pavarotti"],
};

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return VOICE_KINDS.map((v) => ({ type: voiceTypeSlug(v) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { type } = await params;
  const voice = voiceTypeFromSlug(type);
  if (!voice) return {};
  const copy = VOICE_TYPE_HUB_COPY[voice];
  const band = REFERENCE_BANDS[voice];
  const count = singersByVoiceType(voice).length;
  const range = `${midiToLabel(band.low)}–${midiToLabel(band.high)}`;
  const countedTitle = `${count} ${copy.titleTag}`;
  const branded = `${countedTitle} | Suede Sing`;
  const title = EXAMPLE_SLUGS[voice]
    ? (branded.length <= 60 ? branded : countedTitle)
    : `Famous ${voice} Vocal Ranges: ${copy.titleTag}`;
  const description = EXAMPLE_SLUGS[voice]
    ? `Compare reported catalog ranges for ${count} ${voice.toLowerCase()} singers with the conventional ${range} range. ${copy.summary}`
    : `${copy.summary} Conventional band ${range}; catalog ranges for ${count} famous ${pluralVoice(voice.toLowerCase())}.`;
  return withCanonicalOpenGraph({
    title: { absolute: title },
    description,
    keywords: singerVoiceTypeKeywords(voice),
    alternates: { canonical: `${SITE_URL}/singers/voice-type/${type}` },
    openGraph: { title, description, type: "website" },
  });
}

export default async function VoiceTypePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { type } = await params;
  const voice = voiceTypeFromSlug(type);
  if (!voice) notFound();

  const list = singersByVoiceType(voice);
  const examples = list.filter((s) => EXAMPLE_SLUGS[voice]?.includes(s.slug));
  const stats = statsFor(list);
  if (!stats) notFound();
  const note = VOICE_TYPE_NOTES[voice];
  const band = REFERENCE_BANDS[voice];
  const copy = VOICE_TYPE_HUB_COPY[voice];
  const passaggio = VOICE_TYPE_PASSAGGIO[voice];
  const intro = fillTokens(copy.intro, {
    low: midiToLabel(band.low),
    high: midiToLabel(band.high),
    pLow: midiToLabel(passaggio.low),
    pHigh: midiToLabel(passaggio.high),
  });
  const neighbour = voiceTypeFromSlug(copy.neighbour);
  const [contrastBefore, contrastAfter] = splitContrast(copy.contrast);
  const lower = voice.toLowerCase();
  // Bass-baritone and countertenor are editorial categories: the range test
  // classifies into six bands, bass to soprano, and can never return them.
  const rangeTestCanName = VOICE_TYPES.some((t) => t.label === voice);
  const share = Math.round((list.length / SINGERS.length) * 100);

  const axisLow = Math.floor(stats.lowest.lowMidi / 12) * 12;
  const axisHigh = Math.ceil(stats.highest.highMidi / 12) * 12;

  // "How high can a tenor sing" / "how low can a bass sing" are asked in
  // those words, and the honest answer has two parts: the conventional band,
  // and what recorded voices in this category are actually cited doing. Both
  // figures already render elsewhere on the page, so the Q&A introduces no
  // new claims — and one array feeds the visible section and the FAQPage
  // markup, so the two can never drift.
  // Every tied holder is named, so a shared endpoint is not credited to
  // whichever name sorts first.
  const names = (singers: typeof list) => joinNames(singers.map((s) => s.name));
  const faq = [
    {
      q: `How high can a ${lower} sing?`,
      a: `The conventional ${lower} band tops out around ${midiToLabel(band.high)}. Among ${list.length} catalog profiles labeled ${pluralVoice(lower)}, the highest listed endpoint is ${midiToLabel(stats.highest.highMidi)} for ${names(stats.highestAll)}; it is not a verified individual maximum.`,
    },
    {
      q: `How low can a ${lower} sing?`,
      a: `Conventionally the ${lower} band bottoms out around ${midiToLabel(band.low)}. The lowest listed endpoint in this catalog category is ${midiToLabel(stats.lowest.lowMidi)} for ${names(stats.lowestAll)}; check ${stats.lowestAll.length === 1 ? "the profile" : "each profile"} before treating it as a verified performance.`,
    },
  ];

  const pageUrl = `${SITE_URL}/singers/voice-type/${type}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${pageUrl}#collection`,
        name: `Famous ${pluralVoice(voice)} and their vocal ranges`,
        url: pageUrl,
        description: intro,
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: ORG_PUBLISHER_NODE,
        breadcrumb: {
          "@type": "BreadcrumbList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Famous vocal ranges",
              item: `${SITE_URL}/singers`,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: pluralVoice(voice),
              item: pageUrl,
            },
          ],
        },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: list.length,
          itemListElement: list.map((s, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/singers/${s.slug}`,
            name: `${s.name}: ${rangeLabel(s)}`,
          })),
        },
      },
      {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        isPartOf: { "@id": `${pageUrl}#collection` },
        mainEntity: faq.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <PageShell
      kicker="Voice type"
      title={
        voice === "Contralto"
          ? "Famous contralto singers and the contralto vocal range"
          : `${voice} vocal range and famous ${lower} singers`
      }
      subtitle={EXAMPLE_SLUGS[voice]
        ? `The conventional ${lower} range is about ${midiToLabel(band.low)} to ${midiToLabel(band.high)}. Compare the reported ranges of ${list.length} singers in this category. A singer’s highest and lowest notes alone can’t establish voice type.`
        : `A ${lower}'s conventional range runs from about ${midiToLabel(band.low)} to ${midiToLabel(band.high)}. Below are reported catalog ranges for ${list.length} singers labeled ${pluralVoice(lower)}: ${note.summary}.`}
      actions={
        // Own wrapping row: two md buttons are wider than a 320px phone.
        <div className="flex flex-wrap items-center gap-2">
          <LinkButton href={rangeTestHref()} size="md">
            Find my vocal range →
          </LinkButton>
          {EXAMPLE_SLUGS[voice] && (
            <LinkButton href="#range-chart" variant="outline" size="md" fullLoad>
              See all {list.length} singers ↓
            </LinkButton>
          )}
          <LinkButton href="/singers" prefetch={false} variant="outline" size="md">
            ← All singers
          </LinkButton>
        </div>
      }
    >
      <script {...jsonLdScriptProps(jsonLd)} />

      <div className="space-y-6">
        {examples.length > 0 && (
          <section aria-labelledby="range-examples">
            <h2 id="range-examples" className="text-xl">Reported {lower} ranges</h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {examples.map((singer) => {
                const evidence = getSingerEvidence(singer.slug);
                return (
                  <li key={singer.slug}>
                    <Link
                      href={`/singers/${singer.slug}`}
                      prefetch={false}
                      className="flex h-full flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-xl border border-line bg-panel px-4 py-3 hover:border-violet"
                    >
                      <span className="font-medium">{singer.name}</span>
                      <span className="font-mono text-sm">{rangeLabel(singer)}</span>
                      <span className="w-full text-sm text-mut">
                        {evidence.status === "disputed" && "Evidence disputed · "}
                        {evidence.sources.length > 0 ? "See sources and limitations" : "Catalog estimate · See limitations"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <Card>
          <h2 className="text-xl">The {lower} voice at a glance</h2>
          <p className="mt-3 max-w-3xl text-mut">{intro}</p>
          <p className="mt-3 max-w-3xl text-sm text-mut">
            {contrastBefore}
            <Link
              href={`/singers/voice-type/${copy.neighbour}`}
              prefetch={false}
              className="text-violet-ink underline decoration-violet/40 underline-offset-2"
            >
              {neighbour?.toLowerCase()}
            </Link>
            {contrastAfter}
          </p>
          {/* "Am I a {type}?" is the next question on every one of these
              hubs, and the range test answers it with an estimate. Outline,
              because the header's "Find my vocal range" button, a few lines
              up, is the page's one primary action and goes to the same test.
              Two hubs, bass-baritone and countertenor, name a type the
              classifier cannot return, so they say so under the buttons
              rather than promise an answer the test can't give. */}
          <div className="mt-4 flex flex-wrap gap-3">
            <LinkButton href={rangeTestHref()} variant="outline" size="sm">
              Estimate my voice type
            </LinkButton>
            {/* Every hub links the reference table its band comes from. */}
            <LinkButton href="/atlas/vocal-range-by-voice-type" variant="outline" size="sm">
              {voice === "Contralto"
                ? "Compare contralto, mezzo-soprano and soprano ranges"
                : `Compare ${lower} with every vocal range by voice type`}
            </LinkButton>
          </div>
          {!rangeTestCanName && (
            <p className="mt-2 max-w-3xl text-xs text-dim">
              The range test estimates one of six types, bass to soprano, and never
              names {lower}: compare the notes it finds with this page&apos;s{" "}
              {midiToLabel(band.low)}–{midiToLabel(band.high)} band.
            </p>
          )}
        </Card>

        <Card>
          <div className="flex flex-wrap gap-8">
            <Stat
              label="Median span"
              value={`${spanOctaves(stats.medianSpanSemitones)} oct`}
              tone="ink"
            />
            <Stat
              label="Conventional band"
              value={`${midiToLabel(band.low)}–${midiToLabel(band.high)}`}
              tone="cool"
            />
            <Stat
              label="Share of library"
              value={`${share}%`}
              tone="ink"
              sub="of the library"
            />
          </div>
        </Card>

        <Card>
          <h2 className="text-xl">What a {lower} is</h2>
          <p className="mt-3 max-w-3xl text-mut">{note.body}</p>
          <p className="mt-3 max-w-3xl text-sm text-mut">{note.challenge}</p>

          <h3 className="mt-7 font-mono text-[11px] font-normal uppercase tracking-[0.14em] text-dim">
            What the {pluralVoice(lower)} here show
          </h3>
          <ul className="mt-3 max-w-3xl space-y-2 text-sm text-mut">
            <li>
              {/* Ties name every holder; a shared record has no single
                  holder to crown. */}
              {stats.widestAll.length === 1 ? (
                <>
                  Largest reported catalog span:{" "}
                  <LinkedNames singers={stats.widestAll} /> at{" "}
                  {rangeLabel(stats.widest)} (
                  {spanOctaves(stats.widest.highMidi - stats.widest.lowMidi)}{" "}
                  octaves)
                </>
              ) : (
                <>
                  Largest reported catalog span, shared at{" "}
                  {spanOctaves(stats.widest.highMidi - stats.widest.lowMidi)}{" "}
                  octaves:{" "}
                  <LinkedNames
                    singers={stats.widestAll}
                    after={(s) => ` (${rangeLabel(s)})`}
                  />
                </>
              )}
              {stats.narrowestAll.length === 1
                ? "; narrowest is "
                : "; tied for narrowest are "}
              <LinkedNames
                singers={stats.narrowestAll}
                after={(s) => ` at ${rangeLabel(s)}`}
              />
              .
            </li>
            <li>
              {stats.lowestAll.length === 1 &&
              stats.highestAll.length === 1 &&
              stats.lowest.slug === stats.highest.slug ? (
                <>
                  Both listed endpoints belong to the same profile:{" "}
                  <Link
                    href={`/singers/${stats.lowest.slug}`}
                    prefetch={false}
                    className="text-violet-ink underline decoration-violet/40 underline-offset-2"
                  >
                    {stats.lowest.name}
                  </Link>{" "}
                  has the category&rsquo;s listed floor at{" "}
                  {midiToLabel(stats.lowest.lowMidi)} and its ceiling at{" "}
                  {midiToLabel(stats.highest.highMidi)}, {""}
                  {stats.highest.highMidi - stats.lowest.lowMidi} semitones
                  apart.
                </>
              ) : (
                <>
                  The catalog group starts at {midiToLabel(stats.lowest.lowMidi)} (
                  <LinkedNames singers={stats.lowestAll} />
                  ) and ends at {midiToLabel(stats.highest.highMidi)} (
                  <LinkedNames singers={stats.highestAll} />
                  ), a span of {stats.highest.highMidi - stats.lowest.lowMidi} semitones
                  from the floor of the category to its ceiling.
                </>
              )}
            </li>
            <li>
              Prominence spans {stats.eraFrom} to {stats.eraTo}, and the median
              catalog span is {stats.medianSpanSemitones} semitones against{" "}
              {midiToLabel(band.low)}–{midiToLabel(band.high)} for the
              conventional {lower} band.
            </li>
          </ul>
          <p className="mt-5 max-w-prose text-xs text-dim">
            Voice categories are guides borrowed from choral and operatic
            practice. {HUB_FIGURES_NOTE}
          </p>
        </Card>

        <Card>
          <h2 id={EXAMPLE_SLUGS[voice] ? "range-chart" : undefined}>
            <SectionLabel>Every {lower} on one axis</SectionLabel>
          </h2>
          <div className="mt-4">
            <HubChart list={list} axisLow={axisLow} axisHigh={axisHigh} />
          </div>
        </Card>

        {/* The question families, in the words people search — same array as
            the FAQPage markup above. */}
        <Card>
          <h2 className="text-xl">
            How high and how low {pluralVoice(lower)} sing
          </h2>
          <div className="mt-4 max-w-3xl space-y-5">
            {faq.map((f) => (
              <div key={f.q}>
                <h3 className="text-sm">{f.q}</h3>
                <p className="mt-1 text-sm text-mut">{f.a}</p>
              </div>
            ))}
          </div>
          <div className="mt-5">
            <LinkButton href={rangeTestHref()} variant="outline" size="sm">
              Find your lowest and highest notes
            </LinkButton>
          </div>
        </Card>

        <Card>
          <SectionLabel>Other voice types</SectionLabel>
          <ul className="mt-4 flex flex-wrap gap-2">
            {VOICE_KINDS.filter((v) => v !== voice).map((v) => (
              <li key={v}>
                {/* No prefetch here or on the contrast link above: each hub's
                    payload is its whole chart (the tenor hub's is about
                    0.4 MB decoded), fetched in the background for nobody. */}
                <Link
                  href={`/singers/voice-type/${voiceTypeSlug(v)}`}
                  prefetch={false}
                  className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm transition-colors hover:border-violet"
                >
                  {v}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </PageShell>
  );
}
