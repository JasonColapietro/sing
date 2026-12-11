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
import { IosBand } from "@/components/landing/ios-band";
import { StartingPaths } from "@/components/landing/paths";
import ComparisonTable from "@/components/landing/comparison";
import { COMPETITORS, vsPath } from "@/lib/comparisons";
import ProVisual from "@/components/pro/pro-visual";
import {
  AnalyzeGlyph,
  BreathGlyph,
  EarGlyph,
  ProgressGlyph,
  RangeGlyph,
  RecorderGlyph,
  SingersGlyph,
  SongGlyph,
  StudioGlyph,
  ToolsGlyph,
  WarmupGlyph,
} from "@/components/landing/glyphs";
import { routeKeywords } from "@/lib/keywords";

/** The span of the free warmup routines, read from the routines themselves. */
const WARMUP_MINUTES = ROUTINES.filter((r) => !r.pro).map(routineMinutes);
const WARMUP_SPAN = `${Math.min(...WARMUP_MINUTES)} to ${Math.max(...WARMUP_MINUTES)}`;

const FEATURES = [
  {
    href: "/analyze",
    label: "Voice spectrogram and tone analyzer",
    desc: "See your voice on a live spectrogram and explore your tone and harmonics.",
    Glyph: AnalyzeGlyph,
  },
  {
    href: "/studio",
    label: "Pitch studio",
    desc: "Sing into your mic and watch your pitch trace against target notes, live.",
    Glyph: StudioGlyph,
  },
  {
    href: "/warmups",
    label: "Warmups",
    desc: `Warmup routines from ${WARMUP_SPAN} minutes, every exercise scored as you sing.`,
    Glyph: WarmupGlyph,
  },
  {
    href: rangeTestHref(),
    label: "Range test",
    desc: "Find your lowest and highest notes and get a voice-type estimate.",
    Glyph: RangeGlyph,
  },
  {
    href: "/singers",
    label: "Famous ranges",
    desc: "Famous voices on one keyboard. See whose range matches yours.",
    Glyph: SingersGlyph,
    // The directory's payload is its whole chart (lib/singer-link-prefetch.test.ts).
    prefetch: false,
  },
  {
    href: "/ear-training",
    label: "Ear training",
    desc: "Interval, pitch-matching, and melody games that sharpen your ear.",
    Glyph: EarGlyph,
  },
  {
    href: "/breath",
    label: "Breath control",
    desc: "Timed breathing and sustain exercises for steadier phrases.",
    Glyph: BreathGlyph,
  },
  {
    href: "/songs",
    label: "Song practice",
    // Both halves of the key rule, as lib/song-page.test.ts pins them.
    desc: "Real songs, scored line by line. With a range test saved, songs open fitted to your range; without one they open in the written key and are scored in either octave.",
    Glyph: SongGlyph,
  },
  {
    href: "/recorder",
    label: "Recorder",
    desc: "Record takes, play them back, and hear yourself improve.",
    Glyph: RecorderGlyph,
  },
  {
    href: "/tools",
    label: "Tools",
    desc: "Metronome, virtual piano, and a drone for pitch reference.",
    Glyph: ToolsGlyph,
  },
  {
    href: "/progress",
    label: "Progress",
    desc: "XP, streaks, achievements, and a coach that plans your practice.",
    Glyph: ProgressGlyph,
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
  "Online singing practice with live pitch feedback, warmups and songs. The pitch meter and range test are free; guided practice is 5 free minutes a day.";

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
 * The homepage is prerendered, and its price line names the holiday monthly
 * offer while that is open. Rebuilt hourly, so the line goes away within the
 * hour after signups close (2027-01-01 00:00 Eastern) without a deploy; the
 * client re-reads the clock as well (components/pro/use-monthly-signup.ts).
 */
export const revalidate = 3600;

/** Two rooms at phone width, captured from this site (scripts/render-room-shots.mjs). */
const SESSION_SHOTS = [
  {
    src: "/room-studio.png",
    alt: "The pitch studio on a phone: the 'See your pitch live' start screen above an example trace",
    caption: "Studio: see your pitch live",
  },
  {
    src: "/room-progress.png",
    alt: "The progress room on a phone: today's session plan and a practice calendar",
    caption: "Progress: what to sing next",
  },
];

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

      {/* 2 — Starting paths, above the grid: a beginner and a working singer
              need opposite entry points. */}
      <StartingPaths />

      {/* 3 — Pro teaser, straight after the paths: the second path ends on
              what Pro adds, and this shows it. The hero's and the final CTA's
              quiet links land here. */}
      <section id={PRO_TEASER_ID} className="border-t border-line bg-panel/40">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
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
                  <BookCover slug="the-measured-voice" className="w-[17%]" />
                  <BookCover slug="the-voice-atlas" className="w-[17%]" />
                  {workbooks.map(({ slug }) => (
                    <BookCover key={slug} slug={slug} className="w-[18.6%]" />
                  ))}
                </span>
                See everything Pro adds, with all {countWord(LIBRARY_PDF_COUNT)} titles{" "}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div>
              <ProVisual />
              {/* The take analysis from sm up: on a phone the coach report
                  above already shows what Pro draws, and a second exhibit
                  pushed the room directory another screen down. */}
              <ProExhibits className="mt-4 max-sm:hidden" />
            </div>
          </div>
        </div>
      </section>

      {/* 4 — Feature grid */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionHeading
            label="Singing practice tools"
            lede="Open a room, allow the mic, and sing. Each one runs in your browser."
          >
            Open any room and sing
          </SectionHeading>
          {/* Two columns on a phone, descriptions held back until sm: the
              grid is a directory, not a pitch. */}
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {FEATURES.map(({ href, label, desc, Glyph, prefetch }) => (
              <Link
                key={href}
                href={href}
                prefetch={prefetch}
                className="lift group rounded-2xl border border-line bg-panel p-4 hover:border-violet/50 sm:p-6"
              >
                <span className="well inline-flex h-12 w-12 items-center justify-center rounded-xl text-violet-ink">
                  <Glyph width={32} height={32} strokeWidth={1.25} />
                </span>
                <span className="mt-3 block text-lg text-ink group-hover:text-violet-ink sm:mt-4 sm:text-xl">
                  {label}
                </span>
                <span className="mt-1 hidden text-sm text-mut sm:block">{desc}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4.5 — How a first session runs, step by step. */}
      <section id="how-it-works" className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionHeading
            label="How it works"
            lede="Five steps from a cold voice to a scored song, all in the browser."
          >
            How online singing practice works on Suede Sing
          </SectionHeading>
          {/* A plain numbered list on a phone (number beside the step, no
              card), cards from sm up: five cards ran to about 1,200px at 375. */}
          <ol className="mt-6 grid gap-x-4 gap-y-4 sm:mt-8 sm:grid-cols-2 lg:grid-cols-5">
            {HOW_STEPS.map((step, i) => (
              <li
                key={step.title}
                className="flex gap-3 sm:block sm:rounded-2xl sm:border sm:border-line sm:bg-panel sm:p-5"
              >
                <span className="tabular mt-1 font-mono text-label text-violet-ink sm:mt-0">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-lg text-ink sm:mt-2">{step.title}</h3>
                  <p className="mt-1 text-sm text-mut sm:mt-1.5">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 5 — The same sourced app facts as /compare. */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionHeading
            label="Side by side"
            lede="See what each app is built for, where it runs and how it is priced."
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

      {/* 6 — Famous voices */}
      <FamousVoices />

      {/* 7 — The iPhone and Android companion */}
      <IosBand />

      {/* 7.5 — FAQ: the same words as the FAQPage node. */}
      <section id="faq" className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <SectionHeading label="Questions">
            Singing practice, pitch and range questions
          </SectionHeading>
          <div className="mt-8 grid gap-x-10 gap-y-7 md:grid-cols-2">
            {HOME_FAQS.map(([question, answer]) => (
              <div key={question} className="border-t border-line pt-4">
                <h3 className="text-lg text-ink">{question}</h3>
                <p className="mt-1.5 text-sm text-mut">{answer}</p>
              </div>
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

      {/* 8 — Final CTA */}
      <section className="border-t border-line">
        <div className="mx-auto w-full max-w-6xl px-4 py-14 text-center sm:px-6 sm:py-20">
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

          {/* From sm up: at 375 each shot was about 146px wide and every
              word in it illegible. */}
          <figure className="mx-auto mt-14 max-w-2xl max-sm:hidden">
            <figcaption className="font-mono text-label uppercase tracking-[0.14em] text-dim">
              What a session looks like · sample data
            </figcaption>
            <ul className="mt-5 grid grid-cols-2 gap-4 sm:gap-6">
              {SESSION_SHOTS.map((shot) => (
                <li key={shot.src} className="flex flex-col items-center">
                  <span className="figure block w-full max-w-[220px] overflow-hidden rounded-2xl border border-line bg-panel p-2">
                    <Image
                      src={shot.src}
                      alt={shot.alt}
                      width={390}
                      height={844}
                      sizes="(max-width: 640px) 45vw, 220px"
                      className="h-auto w-full rounded-xl"
                    />
                  </span>
                  <span className="mt-3 text-sm text-mut">{shot.caption}</span>
                </li>
              ))}
            </ul>
          </figure>
        </div>
      </section>
    </main>
  );
}
