import { EmailSignupInline } from "@/components/email/signup-inline";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BookCover } from "@/components/book/cover";
import workbooks from "@/lib/workbooks.json";
import { HomeProPricing } from "@/components/landing/pro-pricing";
import { AUTHOR_NODE } from "@/lib/author";
import { NotPro } from "@/components/pro/gate";
import { LIBRARY_LINE, LIBRARY_PDF_COUNT, countWord } from "@/lib/pro-inventory";
import { isMonthlyOfferOpen } from "@/lib/pro-shared";
import { ROUTINES, routineMinutes } from "@/components/warmups/routines";
import { ORG_NODE } from "@/lib/organization";
import { VOICE_APP_NODES } from "@/lib/voice-schema";
import { FREE_STUDIO_OFFER } from "@/lib/web-app-schema";
import { SITE_URL, rangeTestHref } from "@/lib/site";
import { LinkButton, SectionHeading, SectionLabel } from "@/components/ui";
import { FamousVoices } from "@/components/landing/famous-voices";
import { HeroSplit } from "@/components/landing/hero-split";
import { ProExhibits } from "@/components/landing/pro-exhibits";
import { PRO_TEASER_ID, SeeWhatProAdds } from "@/components/landing/pro-teaser-link";
import { RowArrow } from "@/components/landing/row-arrow";
import { IosBand } from "@/components/landing/ios-band";
import { StartingPaths } from "@/components/landing/paths";
import ComparisonTable from "@/components/landing/comparison";
import { COMPETITORS, vsPath } from "@/lib/comparisons";
import ProVisual from "@/components/pro/pro-visual";
import {
  RangeGlyph,
  SongGlyph,
  StudioGlyph,
  WarmupGlyph,
} from "@/components/landing/glyphs";
import { routeKeywords } from "@/lib/keywords";

/** The span of the free warmup routines, read from the routines themselves. */
const WARMUP_MINUTES = ROUTINES.filter((r) => !r.pro).map(routineMinutes);
const WARMUP_SPAN = `${Math.min(...WARMUP_MINUTES)} to ${Math.max(...WARMUP_MINUTES)}`;

/** The four rooms to open first, each a card with its description. */
const LEAD_ROOMS = [
  {
    href: "/studio",
    label: "Pitch training studio",
    desc: "Sing into your mic and watch your pitch trace against target notes, live.",
    Glyph: StudioGlyph,
  },
  {
    href: rangeTestHref(),
    label: "Vocal range test",
    desc: "Find your lowest and highest notes and get a voice-type estimate.",
    Glyph: RangeGlyph,
  },
  {
    href: "/warmups",
    label: "Vocal warm-up exercises",
    desc: `Warmup routines from ${WARMUP_SPAN} minutes, every exercise scored as you sing.`,
    Glyph: WarmupGlyph,
  },
  {
    href: "/songs",
    label: "Song practice",
    // Both halves of the key rule, as lib/song-page.test.ts pins them.
    desc: "Real songs, scored line by line. With a range test saved, songs open fitted to your range; without one they open in the written key and are scored in either octave.",
    Glyph: SongGlyph,
  },
];

/** The rest of the directory, one compact row each; descriptions show from sm. */
const FEATURES = [
  {
    href: "/analyze",
    label: "Voice analyzer",
    desc: "See your voice on a live spectrogram and explore your tone and harmonics.",
  },
  {
    href: "/singers",
    label: "Singer vocal ranges",
    desc: "Famous voices on one keyboard. See whose range matches yours.",
    // The directory's payload is its whole chart (lib/singer-link-prefetch.test.ts).
    prefetch: false,
  },
  {
    href: "/ear-training",
    label: "Ear training",
    desc: "Interval, pitch-matching, and melody games that sharpen your ear.",
  },
  {
    href: "/breath",
    label: "Breath control",
    desc: "Timed breathing and sustain exercises for steadier phrases.",
  },
  {
    href: "/recorder",
    label: "Voice recorder",
    desc: "Record takes, play them back, and hear yourself improve.",
  },
  {
    href: "/tools",
    label: "Practice tools",
    desc: "Metronome, virtual piano, and a drone for pitch reference.",
  },
  {
    href: "/progress",
    label: "Practice progress",
    desc: "XP, streaks, achievements, and a coach that plans your practice.",
  },
];

/** How a first session runs, in the order the rooms are built to be used. */
const HOW_STEPS = [
  {
    title: "Allow the microphone",
    body: "Open any room in your browser and allow the mic. Nothing to install.",
  },
  {
    title: "Take the vocal range test",
    body: "Sing your lowest and highest clear notes to see the span your voice covers today.",
  },
  {
    title: "Warm up with live pitch feedback",
    body: "Guided warmups play each pattern, count you in and score your pitch note by note as the key moves a semitone every rep.",
  },
  {
    title: "Sing real songs in your range",
    body: "With a range saved, song pages open fitted to your voice and score you line by line against the target notes.",
  },
  {
    title: "Track your progress",
    body: "XP, streaks, a practice calendar and your latest range stay on your device, and the coach plans what to sing next.",
  },
];

/**
 * Homepage FAQ: one array feeds the visible answers and the FAQPage node.
 * Each fact is said once on the page: the phone app and what Pro adds have
 * their own sections just above, so they are not asked again here.
 */
const HOME_FAQS: [string, string][] = [
  [
    "Is Suede Sing free?",
    "Yes. The pitch studio, the vocal range test, the recorder, the metronome, keyboard and drone, the voice analyzer, the voice course and every singer page are free with no daily limit. Guided practice (warmups, ear training, breath drills and song practice) shares 5 free minutes a day.",
  ],
  [
    "How does online singing practice with live pitch work?",
    "Sing into your microphone and the pitch studio shows the note you are singing, its frequency and how many cents sharp or flat you are, on a scrolling pitch trace. Warmups and songs score every note against its target.",
  ],
  [
    "How can I tell if I’m singing in tune?",
    "Open the free pitch meter, enable your microphone and hold a steady note. The meter shows your note and how far it is from the nearest pitch in cents. A plus sign means sharp and a minus sign means flat. Aim for zero without straining.",
  ],
  [
    "How do I find songs that fit my voice?",
    "Take the vocal range test and save your result in this browser. Open Song practice and the songs will start in a key fitted to your range. Listen to a phrase, then sing it back to see your pitch against the melody.",
  ],
  [
    "What does the vocal range test measure?",
    "The range test reports the lowest and highest clear notes the microphone heard in that session, and names the conventional voice type that overlaps the span. Retake it on a warmed-up voice to see your full range.",
  ],
  [
    "Is my voice recorded or uploaded?",
    "No. Pitch analysis runs in the browser on your device and microphone audio is not uploaded. Recorder takes stay on your device.",
  ],
  [
    "Who makes Suede Sing?",
    "Suede, the company founded by Jason Colapietro, which also builds Muse, Suede Studio and the Suede Voice mobile app.",
  ],
];

// Homepage-only head additions, kept here so routes with their own canonical
// are not overridden by layout.tsx.
const HOME_TITLE = "Online Singing Practice with Live Pitch | Suede Sing";
const HOME_DESCRIPTION =
  "Online singing practice with a free pitch meter and vocal range test. Get live pitch feedback and 5 free minutes a day of guided warmups and songs.";

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  keywords: routeKeywords("/"),
  alternates: { canonical: SITE_URL },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    siteName: "Suede Sing",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

const HOME_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "Suede Sing",
      publisher: { "@id": "https://suedeai.ai/#organization" },
    },
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
      name: HOME_TITLE,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: { "@id": `${SITE_URL}/#app` },
      mentions: VOICE_APP_NODES.map((app) => ({ "@id": app["@id"] })),
    },
    ...VOICE_APP_NODES,
    ORG_NODE,
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: HOME_FAQS.map(([question, answer]) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    },
    // The organization's founder pointer has to resolve on this page alone.
    AUTHOR_NODE,
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}/#app`,
      name: "Suede Sing",
      description: HOME_DESCRIPTION,
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web Browser",
      browserRequirements: "Requires a microphone for pitch and range features",
      url: `${SITE_URL}/`,
      publisher: { "@id": "https://suedeai.ai/#organization" },
      mainEntityOfPage: { "@id": `${SITE_URL}/#webpage` },
      image: `${SITE_URL}/icon-512.png`,
      screenshot: [`${SITE_URL}/room-studio.png`, `${SITE_URL}/room-progress.png`],
      sameAs: ["https://www.instagram.com/suedesingapp/"],
      featureList: [
        "Real-time pitch training",
        "Vocal range test",
        "Guided warmups",
        "Ear training",
        "Breath work",
        "Recorder and song practice",
        "Famous singer vocal range library",
      ],
      offers: FREE_STUDIO_OFFER,
    },
  ],
};

/** What the teaser lists, each perk once (components/landing/pro-claims.test.tsx). */
const TEASER_PERKS = [
  "No daily limit on guided practice",
  "The coach's full daily plan: every step, built from your own scores.",
  // /pro's wording: one tally per note, only the range over time.
  "A per-note accuracy chart, and your range charted over months",
  "Pitch analysis on every recorded take",
  // Read from the inventory: the library is two books and three workbooks.
  `${LIBRARY_LINE[0].toUpperCase()}${LIBRARY_LINE.slice(1)}.`,
];

/**
 * The homepage is fully static, with no `revalidate`: an hourly one left
 * router prefetches of "/" hanging under next start and timed out the
 * navigation journeys (components/landing/pro-claims.test.tsx). Its price line
 * names the holiday monthly offer while that is open, and the client re-reads
 * the clock (components/pro/use-monthly-signup.ts), so a visitor never sees it
 * after signups close (2027-01-01 00:00 Eastern). The server HTML keeps it
 * until the next deploy.
 */
export default function Home() {
  const monthlyOpen = isMonthlyOfferOpen();
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(HOME_JSON_LD) }}
      />
      {/* 1 — Hero */}
      <HeroSplit />

      {/* 2 — Starting paths: a beginner and a working singer need opposite
              entry points. */}
      <StartingPaths />

      {/* 3 — How a first session runs, step by step. */}
      <section id="how-it-works" className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <SectionHeading
            label="How it works"
            lede="Five steps from a cold voice to a scored song, all in the browser."
            className="max-sm:[&>p]:hidden"
          >
            How online singing practice works on Suede Sing
          </SectionHeading>
          <div className="mt-6 grid gap-6 sm:mt-8 sm:gap-8 md:grid-cols-[minmax(0,1fr)_19rem] md:items-start lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-16">
            {/* The start of the first step, big enough to read: the pitch
                studio's card, cropped from the full-page capture
                (scripts/render-room-shots.mjs). */}
            <figure className="w-full max-w-sm max-sm:mx-auto md:order-last">
              {/* A link, since the drawn button invites a tap. The capture is
                  780x1688; the frame shows 690x424 of it from (45, 456). */}
              <Link
                href="/studio"
                className="relative block aspect-[690/424] w-full overflow-hidden rounded-2xl border border-line bg-panel transition-colors hover:border-violet/50"
              >
                <Image
                  src="/room-studio.png"
                  alt="Open the pitch studio. Its start screen reads See your pitch live, above an Enable microphone button"
                  width={780}
                  height={1688}
                  sizes="(max-width: 440px) 104vw, 434px"
                  className="absolute left-[-6.52%] top-[-107.5%] h-auto w-[113.04%] max-w-none"
                />
              </Link>
              <figcaption className="mt-2 text-sm text-dim">
                The pitch studio, before you allow the mic
              </figcaption>
            </figure>
            <div>
              <ol className="divide-y divide-line border-y border-line">
                {HOW_STEPS.map((step, i) => (
                  <li key={step.title} className="flex gap-4 py-2.5 sm:py-4">
                    <span aria-hidden="true" className="tabular w-5 shrink-0 pt-1 font-mono text-sm text-violet-ink">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-lg text-ink">{step.title}</h3>
                      <p className="mt-0.5 text-sm text-mut">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <LinkButton
                href={rangeTestHref({ mode: "pitch" })}
                variant="violet"
                size="lg"
                className="mt-6 max-sm:w-full"
              >
                Start singing
              </LinkButton>
            </div>
          </div>
        </div>
      </section>

      {/* 4 — Rooms: four to start in, then the rest as rows. */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <SectionHeading
            label="Singing practice tools"
            lede="Open a room, allow the mic, and sing. Each one runs in your browser."
            className="max-sm:[&>p]:hidden"
          >
            Open any room and sing
          </SectionHeading>
          <div className="mt-6 grid gap-3 sm:mt-8 sm:grid-cols-2 sm:gap-4">
            {LEAD_ROOMS.map(({ href: room, label, desc, Glyph }) => (
              <Link
                key={room}
                href={room}
                className="lift group flex gap-4 rounded-2xl border border-line bg-panel p-4 hover:border-violet/50 sm:p-6"
              >
                <span className="well inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-violet-ink">
                  <Glyph width={32} height={32} strokeWidth={1.25} />
                </span>
                <span className="min-w-0">
                  <span className="block text-lg text-ink group-hover:text-violet-ink sm:text-xl">
                    {label}
                  </span>
                  <span className="mt-1 block text-sm text-mut">{desc}</span>
                </span>
              </Link>
            ))}
          </div>
          <ul className="mt-6 grid grid-cols-2 gap-x-6 border-t border-line sm:mt-8 sm:grid-cols-1 lg:grid-cols-2 lg:gap-x-12">
            {FEATURES.map(({ href, label, desc, prefetch }) => (
              <li key={href} className="border-b border-line">
                <Link
                  href={href}
                  prefetch={prefetch}
                  className="group flex h-full min-h-12 items-center gap-4 py-2.5 sm:py-3"
                >
                  <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
                    <span className="block font-semibold text-ink group-hover:text-violet-ink sm:w-40 sm:shrink-0">
                      {label}
                    </span>
                    <span className="block text-sm text-mut max-sm:hidden">{desc}</span>
                  </span>
                  <RowArrow />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5 — Famous voices */}
      <FamousVoices />

      {/* 6 — Pro teaser, after the free rooms: a visitor sees what is free
              before a price. The final CTA's quiet link lands here. */}
      <section id={PRO_TEASER_ID} className="border-t border-line bg-panel/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          {/* Top-aligned: the right column is the taller one, and a centred
              left column floated its heading down beside the second exhibit. */}
          <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
            <div>
              <SectionLabel className="mb-4">Suede Pro</SectionLabel>
              <h2 className="max-w-xl text-2xl sm:text-3xl">
                Add the coach&apos;s full plan to the free studio
              </h2>
              {/* /pro's split: free charts the same record, Pro is the view across it. */}
              <p className="mt-3 max-w-xl text-mut">
                Free scores every session and charts your weekly trend. Pro
                adds:
              </p>
              <ul className="mt-5 space-y-2.5">
                {TEASER_PERKS.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-sm text-mut"
                  >
                    <span aria-hidden className="mt-0.5 font-mono text-violet-ink">
                      ✓
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
              {/* The section's one priced ask: the price line and one button.
                  The covers under it are its one quiet link. */}
              <NotPro as="div">
                <HomeProPricing initialMonthlyOpen={monthlyOpen} />
                <div className="mt-3">
                  <LinkButton href="/pro#buy" variant="violet" size="lg">
                    View Pro pricing
                  </LinkButton>
                </div>
              </NotPro>
              <Link href="/pro#library" prefetch={false} className="mt-7 block max-w-[430px] text-sm font-medium text-violet-ink hover:underline">
                <span className="mb-4 flex items-end justify-between">
                  <BookCover slug="the-measured-voice" className="w-[17%]" sizes="80px" />
                  <BookCover slug="the-voice-atlas" className="w-[17%]" sizes="80px" />
                  {workbooks.map(({ slug }) => (
                    <BookCover key={slug} slug={slug} className="w-[18.6%]" sizes="80px" />
                  ))}
                </span>
                See everything Pro adds, with all {countWord(LIBRARY_PDF_COUNT)} titles{" "}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div>
              <ProVisual />
              {/* The take analysis from sm up: on a phone the coach report
                  above already shows what Pro draws. */}
              <ProExhibits className="mt-4 max-sm:hidden" />
            </div>
          </div>
        </div>
      </section>

      {/* 7 — The iPhone and Android companion */}
      <IosBand />

      {/* 8 — The same sourced app facts as /compare. */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <SectionHeading
            label="Side by side"
            lede="See what each app is built for, where it runs and how it is priced."
            className="max-sm:[&>p]:hidden"
          >
            Compare singing apps for your next practice
          </SectionHeading>
          <div className="mt-8">
            <ComparisonTable />
          </div>
          {/* Crawlable links into the comparison pages, sources included there. */}
          <p className="mt-6 max-w-3xl text-sm text-mut">
            Full comparisons, feature by feature with sources:{" "}
            {COMPETITORS.map((c, i) => (
              <span key={c.slug}>
                {i > 0 && (i === COMPETITORS.length - 1 ? " and " : ", ")}
                <Link
                  href={vsPath(c)}
                  prefetch={false}
                  className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet"
                >
                  Suede Sing vs {c.name}
                </Link>
              </span>
            ))}
            . Or see{" "}
            <Link
              href="/compare"
              prefetch={false}
              className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet"
            >
              every singing app comparison
            </Link>
            .
          </p>
        </div>
      </section>

      {/* 9 — FAQ: the same words as the FAQPage node. Native disclosures,
              so every answer is in the server HTML. */}
      <section id="faq" className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <SectionHeading label="Questions">
            Singing practice, pitch and range questions
          </SectionHeading>
          <div className="mt-6 max-w-3xl divide-y divide-line border-y border-line sm:mt-8">
            {HOME_FAQS.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 text-ink hover:text-violet-ink [&::-webkit-details-marker]:hidden">
                  <h3 className="sm:text-lg">{question}</h3>
                  <svg
                    viewBox="0 0 16 16"
                    width="16"
                    height="16"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="shrink-0 text-dim transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  >
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </summary>
                <p className="pb-5 text-mut">{answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm text-mut">
            Suede Sing is made by{" "}
            <a href="https://suedeai.ai" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              Suede
            </a>
            , founded by{" "}
            <a href="https://suedeai.ai/founder" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              Jason Colapietro
            </a>
            . See{" "}
            <a href="https://suedeai.ai/music" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              every Suede music site and tool
            </a>{" "}
            and the{" "}
            <a href="https://suedeai.ai/ios" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
              Suede music apps for iPhone and iPad
            </a>
            .
          </p>
        </div>
      </section>

      {/* 10 — Final CTA */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-10 text-center sm:px-6 sm:py-20">
          <h2 className="text-3xl sm:text-4xl">
            Your mic is the only equipment
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-mut">
            Open the pitch meter, enable your mic, and see the note you are
            singing. Or start a guided warmup and follow the notes on screen.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {/* Violet, like the hero's: rust marks "mic on" everywhere else. */}
            <LinkButton href={rangeTestHref({ mode: "pitch" })} variant="violet" size="lg">
              Start singing free
            </LinkButton>
            <LinkButton href="/warmups" variant="ghost" size="lg">
              Browse warmups
            </LinkButton>
          </div>
          <SeeWhatProAdds className="mt-2" />
        </div>
      </section>
      <EmailSignupInline
        source="home"
        title="Get new singing tools and warm-ups by email"
        body="A short email when a new tool, warm-up or guide is ready. Free, unsubscribe any time."
        className="mx-auto max-w-[44rem] px-4"
      />
    </main>
  );
}
