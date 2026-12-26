import Image from "next/image";
import Link from "next/link";
import { LinkButton, SectionLabel } from "@/components/ui";
import { APP_NAME, APP_STORE_URL, PLAY_STORE_URL, VOICE_PAGE_PATH } from "@/lib/app-store";
import { AppFreeNote } from "./app-free-note";

/**
 * One strip for the phone companion: the label, one sentence, the store links and
 * one product image. The platform disclaimer lives on /voice.
 */
export function IosBand() {
  return (
    <section id="app" className="border-t border-line bg-panel/40">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-6 px-4 py-10 sm:grid-cols-[1fr_auto] sm:gap-8 sm:px-6 sm:py-14">
        <div className="max-w-2xl">
          <SectionLabel className="mb-4">iPhone &amp; Android companion</SectionLabel>
          <h2 className="text-2xl sm:text-3xl">Singing app for iPhone and Android: {APP_NAME}</h2>
          <p className="mt-3 text-mut">
            The web studio gives you live pitch and range testing with no daily
            clock;{" "}
            <Link href={VOICE_PAGE_PATH} className="text-violet-ink underline underline-offset-4">
              {APP_NAME} for iPhone and Android
            </Link>{" "}
            has its own practice tools, and the iPhone app adds register
            analysis. Its paid features are the phone app&apos;s own in-app
            subscription, separate from Suede Pro.
          </p>
          <AppFreeNote />
          {/* Two equal buttons: the repo holds no approved Google Play badge
              to stand beside Apple's. */}
          <div className="mt-6 grid gap-3 min-[360px]:grid-cols-2 sm:flex sm:flex-wrap">
            <LinkButton href={APP_STORE_URL} variant="outline" fullLoad className="whitespace-nowrap max-sm:px-2">
              Download for iPhone
            </LinkButton>
            <LinkButton href={PLAY_STORE_URL} variant="outline" fullLoad className="whitespace-nowrap max-sm:px-2">
              Get it on Google Play
            </LinkButton>
          </div>
        </div>
        {/* The app itself: a real iPhone screenshot from the /voice page
            (public/voice), not the web room, so the band shows the product
            it names. The shot carries its own phone frame. The figure has a
            set width from sm: in an auto column a lazy image is 0 wide until
            it loads, and the band then grew 185px under the reader. */}
        <figure className="mx-auto w-full max-w-[136px] sm:mx-0 sm:w-[220px] sm:max-w-none">
          <Image
            src="/voice/ios-famous-ranges.jpg"
            alt="Suede Voice on iPhone: the Famous ranges screen, singer profiles with their ranges on one scale"
            width={442}
            height={960}
            sizes="(max-width: 640px) 136px, 220px"
            className="h-auto w-full rounded-2xl border border-line"
          />
        </figure>
      </div>
    </section>
  );
}
