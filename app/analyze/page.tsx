import Link from "next/link";
import AnalyzeClient from "@/components/analyze/analyze-client";
import { withCanonicalOpenGraph } from "@/lib/og";
import { SITE_URL } from "@/lib/site";
import { ToolGuide } from "@/components/guide";
import { ANALYZE_GUIDE } from "@/lib/guides";
import { RoomRailBand } from "@/components/discover/room-rail";
import { routeKeywords } from "@/lib/keywords";

export const metadata = withCanonicalOpenGraph({
  keywords: routeKeywords("/analyze"),
  title: ANALYZE_GUIDE.pageName,
  description:
    "Voice spectrogram for singers. This free vocal analyzer shows harmonics on a live spectrogram and estimates vocal load. No time limit or audio uploads.",
  alternates: { canonical: `${SITE_URL}/analyze` },
});

export default function AnalyzePage() {
  return (
    <>
      <AnalyzeClient />
      <p className="mx-auto max-w-4xl px-4 py-8 leading-relaxed text-mut">
        Need a click or a reference note?{" "}
        <Link href="/tools" className="text-violet-ink underline underline-offset-4">
          Open the metronome, keyboard and drone
        </Link>
        .
      </p>
      <RoomRailBand current="/analyze" />
      <ToolGuide guide={ANALYZE_GUIDE} />
    </>
  );
}
