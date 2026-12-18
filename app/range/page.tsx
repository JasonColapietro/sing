import type { Metadata } from "next";
import Link from "next/link";
import { DEFAULT_OG_IMAGE } from "@/lib/og";
import { VoiceTest } from "@/components/range/voice-test";
import { SITE_URL } from "@/lib/site";
import { ToolGuide } from "@/components/guide";
import { RANGE_GUIDE } from "@/lib/guides";
import { RoomRailBand } from "@/components/discover/room-rail";
import { routeKeywords } from "@/lib/keywords";

const TITLE = `${RANGE_GUIDE.pageName} | Suede Sing`;
const DESCRIPTION =
  "Free vocal range test: find your lowest and highest notes, octave span and a voice-type estimate. It runs in your browser and needs nothing to install.";

export const metadata: Metadata = {
  keywords: routeKeywords("/range"),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/range` },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE_URL}/range`,
    siteName: "Suede Sing",
    type: "website",
    locale: "en_US",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export default function RangePage() {
  return (
    <>
      <VoiceTest />
      <RoomRailBand current="/range" />
      <section className="mx-auto max-w-4xl px-4 py-8" aria-label="Where this test lives">
        <p className="rounded-2xl border border-line bg-panel p-5 leading-relaxed text-mut">
          This is the test itself, free in the browser and with nothing to
          install. The same measurement ships inside the mobile app, and{" "}
          <Link href="/voice" className="text-violet-ink underline underline-offset-4">
            the Suede Voice app page
          </Link>{" "}
          is where you download that. Come here to take the test. Go there to put
          it on a phone.
        </p>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-8" aria-label="Voice types and famous singers">
        <p className="rounded-2xl border border-line bg-panel p-5 leading-relaxed text-mut">
          The result includes a voice-type estimate. To see the recorded voices
          listed under each type, open{" "}
          <Link href="/singers" prefetch={false} className="text-violet-ink underline underline-offset-4">
            famous singers&apos; vocal ranges
          </Link>
          , which groups the singer library into eight voice-type pages from{" "}
          <Link href="/singers/voice-type/bass" prefetch={false} className="text-violet-ink underline underline-offset-4">
            bass singers
          </Link>{" "}
          to{" "}
          <Link href="/singers/voice-type/soprano" prefetch={false} className="text-violet-ink underline underline-offset-4">
            soprano singers
          </Link>
          .
        </p>
      </section>
      <section className="mx-auto max-w-4xl px-4 py-8" aria-label="Singing with guitar">
        <p className="rounded-2xl border border-line bg-panel p-5 leading-relaxed text-mut">
          Singing with a guitarist? Once you know the most comfortable key for your voice, use{" "}
          <a
            href="https://strumly.suedeai.ai/capo"
            className="text-violet-ink underline underline-offset-4"
          >
            Strumly&apos;s guitar capo calculator
          </a>{" "}
          to keep the song in that key with easier chord shapes.
        </p>
      </section>
      <ToolGuide guide={RANGE_GUIDE} />
    </>
  );
}
