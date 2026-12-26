import Link from "next/link";
import RecorderPageClient from "@/components/recorder/recorder-page";
import { withCanonicalOpenGraph } from "@/lib/og";
import { SITE_URL } from "@/lib/site";
import { ToolGuide } from "@/components/guide";
import { RECORDER_GUIDE } from "@/lib/guides";
import { RoomRailBand } from "@/components/discover/room-rail";
import { routeKeywords } from "@/lib/keywords";

export const metadata = withCanonicalOpenGraph({
  keywords: routeKeywords("/recorder"),
  title: RECORDER_GUIDE.pageName,
  description:
    "A voice recorder for singers: record yourself singing, A/B two takes and keep the good ones. Free with no daily limit, and every take stays on your device.",
  alternates: { canonical: `${SITE_URL}/recorder` },
});

export default function RecorderPage() {
  return (
    <>
      <RecorderPageClient />
      <p className="mx-auto max-w-4xl px-4 py-8 leading-relaxed text-mut">
        Need a click or a reference note?{" "}
        <Link href="/tools" className="text-violet-ink underline underline-offset-4">
          Open the metronome, keyboard and drone
        </Link>
        .
      </p>
      <RoomRailBand current="/recorder" />
      <ToolGuide guide={RECORDER_GUIDE} />
    </>
  );
}
