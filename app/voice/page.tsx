import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { LinkButton, SectionHeading, SectionLabel } from "@/components/ui";
import { APP_STORE_URL, PLAY_STORE_URL, VOICE_PAGE_PATH } from "@/lib/app-store";
import { ORG_NODE } from "@/lib/organization";
import { SITE_URL } from "@/lib/site";
import { AUTHOR_NODE } from "@/lib/author";
import {
  ANDROID_EXERCISE_COUNT, IOS_APP_VERSION, IOS_FREE_FEATURES,
  IOS_PRO_FEATURES, IOS_SCREENSHOTS, VOICE_APP_NODES,
} from "@/lib/voice-schema";
import { FREE_DAILY_MINUTES } from "@/lib/practice-limits";
import { routeKeywords } from "@/lib/keywords";

// Deliberately not "Suede Voice: Vocal Range Test", which is the store name:
// that exact string is also the title of /range, the free browser test, and the
// two pages were bidding against each other for one query while answering two
// different intents. This page is the install; /range is the test.
const TITLE = "Singing App for iPhone & Android: Download Suede Voice";
const DESCRIPTION =
  "Download Suede Voice, a singing app for Android and iPhone. Free vocal range test; Pro adds exercises and warmups. Prefer a browser? Use Suede Sing.";
const PAGE_URL = `${SITE_URL}${VOICE_PAGE_PATH}`;

export const metadata: Metadata = {
  keywords: routeKeywords("/voice"),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    siteName: "Suede Sing",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    // No `images`: Next then copies the file-convention og image (versioned
    // URL, alt, size and type) into twitter:image, as on every other route.
  },
};

const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: `${SITE_URL}/`,
      name: "Suede Sing",
      publisher: { "@id": ORG_NODE["@id"] },
    },
    {
      "@type": "WebPage",
      "@id": PAGE_URL,
      url: PAGE_URL,
      name: TITLE,
      description: DESCRIPTION,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      mainEntity: [{ "@id": `${PAGE_URL}#ios` }, { "@id": `${PAGE_URL}#android` }],
    },
    ...VOICE_APP_NODES,
    AUTHOR_NODE,
    ORG_NODE,
  ],
};

const FEATURES = [
  { title: "Find your vocal range", body: "Run a range test to find the low and high notes you can sing. Use the result as a starting point for practice and choosing songs." },
  { title: "Give practice a direction", body: "Work through vocal exercises for warmups, pitch accuracy, breath support, and register transitions. Pick a drill and build a routine you can return to." },
  { title: "Hear your progress", body: "On iPhone, follow a live pitch trace, record takes on your device, and compare your measured range with famous singers in the range library." },
];

export default function VoicePage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <section aria-labelledby="voice-title" className="grid items-start gap-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
        <div>
          <SectionLabel>Official app · Suede</SectionLabel>
          <h1 id="voice-title" className="mt-5">
            <span className="block text-5xl sm:text-7xl">Suede Voice</span>
            <span className="sr-only">, </span>
            <span className="mt-3 block text-2xl text-ink sm:text-3xl">
              the singing app for iPhone and Android
            </span>
          </h1>
          <p className="mt-4 text-xl text-ink sm:text-2xl">Find your range. Know what to practice.</p>
          {/* The install, on a phone's first screen. Below lg the store card
              stacks after both intro paragraphs, a screen and a half down on
              the device the app is for; from lg up it sits beside the hero,
              so this row is hidden there rather than shown twice. */}
          <div className="mt-6 flex flex-wrap gap-3 lg:hidden">
            <LinkButton href={APP_STORE_URL}>Download on the App Store</LinkButton>
            <LinkButton href={PLAY_STORE_URL} variant="outline">Get it on Google Play</LinkButton>
          </div>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-mut">
            Suede Voice is the vocal range and singing practice
            app from Suede, built by Jason Colapietro. It is a free download
            for iPhone and Android: start with the notes you can sing, then make
            your next session count.
          </p>
          {/* A literal, not rangeTestHref(): lib/query-ownership.test.tsx reads
              this file for its link to the test, which lands on #start. */}
          <p className="mt-5 max-w-xl text-mut">
            This page is the app download rather than the test itself. If you
            want the test, it is free in the browser and needs no install:{" "}
            <Link href="/range?mode=range#start" className="text-violet-ink underline underline-offset-4">take the vocal range test</Link> in Suede Sing, our browser studio.
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-panel p-6 sm:p-8">
          <h2 className="text-2xl">Get the official app</h2>
          <p className="mt-2 text-sm text-mut">The App Store lists it as Suede Voice: Singing Coach and Google Play as Suede Voice: Vocal Range Test; both list Jason Colapietro as the developer.</p>
          <div id="ios" className="mt-6 scroll-mt-28">
            <div className="flex items-center gap-3">
              <Image src="/voice/ios-icon.jpg" alt="Suede Voice iPhone app icon" width={40} height={40} className="rounded-lg" />
              <h3>iPhone</h3>
            </div>
            <p className="mt-1 text-sm text-mut">iOS 17 or later. Free download with optional in-app purchases.</p>
            {/* Below lg the hero row above carries both store buttons on the
                first screen, so the card's pair would be the same two again. */}
            <div className="mt-3 hidden lg:block">
              <LinkButton href={APP_STORE_URL} className="w-full">Download on the App Store</LinkButton>
            </div>
          </div>
          <div id="android" className="mt-6 scroll-mt-28 border-t border-line pt-6">
            <div className="flex items-center gap-3">
              <Image src="/voice/android-icon.png" alt="Suede Voice Android app icon" width={40} height={40} className="rounded-lg" />
              <h3>Android singing app</h3>
            </div>
            <p className="mt-1 text-sm text-mut">Free download and vocal range test. Optional monthly or annual Suede Voice Pro subscription unlocks guided practice. Check Google Play for device compatibility and current prices.</p>
            <div className="mt-3 hidden lg:block">
              <LinkButton href={PLAY_STORE_URL} variant="outline" className="w-full">Get it on Google Play</LinkButton>
            </div>
          </div>
          <p className="mt-5 text-xs text-dim">Features and purchase options can differ between platforms. Each store lists the current details.</p>
        </div>
      </section>

      <section className="mt-16 border-t border-line pt-12" aria-labelledby="iphone-practice-title">
        <SectionLabel>iPhone app · Version {IOS_APP_VERSION}</SectionLabel>
        <SectionHeading id="iphone-practice-title">See the note you’re singing</SectionHeading>
        <p className="mt-4 max-w-3xl leading-relaxed text-mut">
          Open Note Finder from Home and sing a note. See its name, octave, and
          how many cents sharp or flat you are. Switch between a musical staff,
          piano keyboard, and guitar fretboard as you sing.
        </p>
        <p className="mt-3 max-w-3xl leading-relaxed text-mut">
          Start with a range test, or pick up Daily Voice for one short singing
          lesson a day across a 30-lesson course.
          Range tests are free and unlimited. Suede Voice Pro adds the daily
          plan and practice studio. Audio analysis runs on your iPhone, and
          recordings stay on the device.
        </p>
        <div className="mt-7 grid gap-6 md:grid-cols-2">
          {[
            { title: "Free on iPhone", features: IOS_FREE_FEATURES },
            { title: "Suede Voice Pro on iPhone", features: IOS_PRO_FEATURES },
          ].map(({ title, features }) => (
            <div key={title} className="rounded-2xl border border-line bg-panel p-6">
              <h3 className="text-xl">{title}</h3>
              <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-relaxed text-mut">
                {features.map((feature) => <li key={feature}>{feature}</li>)}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-mut">
          Pro is an optional in-app subscription. See the{" "}
          <a href={APP_STORE_URL} className="text-violet-ink underline underline-offset-4">App Store listing</a>
          {" "}for current prices and purchase options. The web studio&apos;s
          Suede Pro plan is a separate purchase.
        </p>
        <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-3">
          {IOS_SCREENSHOTS.map((shot) => (
            <figure key={shot.src} className="mx-auto w-full max-w-[280px] sm:max-w-none">
              <Image
                src={shot.src}
                alt={shot.alt}
                width={538}
                height={1170}
                sizes="(max-width: 639px) 280px, (max-width: 1152px) 30vw, 350px"
                className="h-auto w-full rounded-2xl border border-line"
              />
              <figcaption className="mt-3 text-sm text-mut">{shot.caption}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-5 text-xs text-dim">
          iPhone screenshots from the App Store listing. Feature details checked
          December 5, 2026.
        </p>
      </section>

      <section className="mt-16 border-t border-line pt-12" aria-labelledby="android-practice-title">
        <SectionHeading id="android-practice-title">Singing practice on Android</SectionHeading>
        <p className="mt-4 max-w-3xl leading-relaxed text-mut">
          Start with the free vocal range test and voice-type estimate. Suede
          Voice gives you real-time pitch feedback, with audio analysis that
          runs offline on your phone. No ads or account required.
        </p>
        <p className="mt-4 max-w-3xl leading-relaxed text-mut">
          Suede Voice Pro adds {ANDROID_EXERCISE_COUNT} vocal exercises across
          13 techniques, guided vocal warmups and daily routines, breath control,
          ear training, practice history and progress tracking. Pro is an optional
          monthly or annual subscription through Google Play.
        </p>
      </section>

      <section className="mt-16 border-t border-line pt-12" aria-labelledby="practice-title">
        <SectionHeading id="practice-title">A starting point for your next practice</SectionHeading>
        <div className="mt-7 grid gap-8 sm:grid-cols-3">
          {FEATURES.map(({ title, body }) => (
            <div key={title}>
              <h3 className="text-lg">{title}</h3>
              <p className="mt-2 leading-relaxed text-mut">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-14 border-t border-line pt-12" aria-labelledby="sing-and-voice">
        <SectionHeading id="sing-and-voice">How Suede Voice and Suede Sing fit together</SectionHeading>
        <p className="mt-4 max-w-3xl leading-relaxed text-mut">
          Suede Voice is the mobile app. Suede Sing is the browser studio and
          Chrome extension. Both are from Suede. Without installing the
          mobile app, you can use the free browser range test, pitch studio,
          recorder and tools with no daily clock, and warmups, ear
          training, breath and songs for {FREE_DAILY_MINUTES} free minutes of
          guided practice a day. The iPhone app has its own practice tools,
          recorder and register analysis.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <LinkButton href="/studio" variant="outline">Open Suede Sing</LinkButton>
          <LinkButton href="/singers" prefetch={false} variant="ghost">Explore famous vocal ranges</LinkButton>
          <LinkButton href="https://suedeai.ai/ios" variant="ghost">
            Browse all official Suede music apps
          </LinkButton>
          <LinkButton href="/compare" variant="ghost">Compare singing apps</LinkButton>
        </div>
      </section>

      <section className="mt-14 border-t border-line pt-10" aria-labelledby="voice-support">
        <h2 id="voice-support" className="text-2xl">Questions about the app?</h2>
        <p className="mt-3 max-w-2xl text-mut">The range test measures the notes in a session. Treat a voice-type result as practice guidance; a singing teacher can help you interpret it in context.</p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
          <a href="https://suedeai.org/voice/support/" className="text-violet-ink underline underline-offset-4">Suede Voice support</a>
          <a href="https://suedeai.org/voice/privacy/" className="text-violet-ink underline underline-offset-4">Privacy policy</a>
          <a href="https://suedeai.ai/founder" className="text-violet-ink underline underline-offset-4">About Jason Colapietro</a>
        </div>
      </section>
    </main>
  );
}
