import Image from "next/image";
import Link from "next/link";
import { SectionLabel } from "@/components/ui";
import { APP_NAME, APP_STORE_URL, PLAY_STORE_URL, VOICE_PAGE_PATH } from "@/lib/app-store";

/**
 * One strip for the phone companion: the label, one sentence, the store links and
 * one product image. The platform disclaimer lives on /voice.
 */
export function IosBand() {
  return (
    <section id="app" className="border-t border-line bg-panel/40">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-12 sm:grid-cols-[1fr_auto] sm:px-6 sm:py-14">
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
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <a
              href={APP_STORE_URL}
              aria-label={`View ${APP_NAME} on the App Store`}
              className="inline-block rounded-[10px] transition-opacity hover:opacity-85"
            >
              <Image
                src="/app-store-badge.svg"
                width={168}
                height={56}
                alt="Download on the App Store"
              />
            </a>
            <a
              href={PLAY_STORE_URL}
              aria-label={`Get ${APP_NAME} for Android on Google Play`}
              className="text-violet-ink underline underline-offset-4"
            >
              Get it on Google Play
            </a>
          </div>
        </div>
        {/* The app itself: a real iPhone screenshot from the /voice page
            (public/voice), not the web room, so the band shows the product
            it names. The shot carries its own phone frame. */}
        <figure className="mx-auto w-full max-w-[160px] sm:mx-0 sm:max-w-[220px]">
          <Image
            src="/voice/ios-famous-ranges.jpg"
            alt="Suede Voice on iPhone: the Famous ranges screen, singer profiles with their ranges on one scale"
            width={442}
            height={960}
            sizes="(max-width: 640px) 160px, 220px"
            className="h-auto w-full rounded-2xl border border-line"
          />
        </figure>
      </div>
    </section>
  );
}
