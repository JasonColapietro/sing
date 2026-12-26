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

const LINK = "text-violet-ink underline underline-offset-4";

export default function RangePage() {
  return (
    <>
      <VoiceTest />
      <RoomRailBand current="/range" />
      <section className="mx-auto max-w-4xl px-4 py-8" aria-labelledby="after-your-test">
        <h2 id="after-your-test" className="text-2xl">
          After your test
        </h2>
        <ul className="mt-3 divide-y divide-line text-mut">
          <li className="py-3">
            This test runs free in your browser. There is a range test in{" "}
            <Link href="/voice" className={LINK}>
              the Suede Voice app
            </Link>{" "}
            for iPhone and Android too.
          </li>
          <li className="py-3">
            See{" "}
            <Link href="/singers" prefetch={false} className={LINK}>
              famous singers&apos; vocal ranges
            </Link>{" "}
            by voice type, from{" "}
            <Link href="/singers/voice-type/bass" prefetch={false} className={LINK}>
              bass singers
            </Link>{" "}
            to{" "}
            <Link href="/singers/voice-type/soprano" prefetch={false} className={LINK}>
              soprano singers
            </Link>
            .
          </li>
          <li className="py-3">
            Singing with a guitarist? Keep your key with easier chord shapes using{" "}
            <a href="https://strumly.suedeai.ai/capo" className={LINK}>
              Strumly&apos;s guitar capo calculator
            </a>
            .
          </li>
        </ul>
      </section>
      <ToolGuide guide={RANGE_GUIDE} />
    </>
  );
}
