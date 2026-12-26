import { rangeTestHref } from "@/lib/site";
import Image from "next/image";
import { LinkButton } from "@/components/ui";
import { HeroTrace } from "./hero-trace";
import { AUTHOR_NAME } from "@/lib/author";
import { FREE_DAILY_MINUTES } from "@/lib/practice-limits";
import { APP_STORE_URL, CHROME_WEB_STORE_URL, PLAY_STORE_URL } from "@/lib/app-store";

function StoreDownload({
  id,
  href,
  label,
  benefit,
  className = "",
}: {
  id: string;
  href: string;
  label: string;
  benefit: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-benefit`}
      className={`group inline-flex min-h-11 flex-col rounded-sm py-0.5 text-sm ${className}`}
    >
      <span
        id={`${id}-label`}
        className="font-semibold text-violet-ink underline decoration-violet/50 underline-offset-4 group-hover:decoration-violet-ink"
      >
        {label}
      </span>
      <span id={`${id}-benefit`} className="text-mut">{benefit}</span>
    </a>
  );
}

/**
 * The promise, the two free actions, then the product keeping the promise:
 * one sung note against its target. In the source the example follows the
 * buttons, which is also the phone order; from lg it stands beside both text
 * blocks. Nothing sits behind the text.
 */
export function HeroSplit() {
  return (
    <section aria-labelledby="hero-title">
      <div className="mx-auto grid w-full max-w-6xl gap-y-4 px-4 pb-10 pt-6 sm:gap-y-6 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_30rem] lg:items-center lg:gap-x-12 lg:pb-20 lg:pt-20">
        <div className="lg:self-end">
          {/* One kicker line, inside the H1 so the search term stays there
              (lib/on-page-seo.test.tsx), as a small lead-in over the headline. */}
          <h1 id="hero-title">
            <span className="block font-mono text-label uppercase leading-normal tracking-[0.16em] text-dim">
              <span className="text-violet-ink">Suede Sing</span>
              <span aria-hidden="true" className="mx-2 text-line2">·</span>
              <span className="sr-only">: </span>
              Online singing practice with live pitch feedback
            </span>
            {/* Read without layout, the two lines would run together. */}
            <span className="sr-only">. </span>
            {/* One sentence a line; each size fits the second in its column. */}
            <span className="mt-3 block text-[min(2.375rem,10.6vw)] leading-[1.04] tracking-[-0.025em] sm:mt-4 sm:text-[clamp(2.375rem,5.6vw,4.25rem)] lg:text-[clamp(3rem,5vw,4.25rem)]">
              Sing one note.{" "}
              <span className="inline-block">See exactly what came out.</span>
            </span>
          </h1>
          <p className="mt-3 max-w-xl text-mut sm:mt-5 sm:text-xl sm:leading-relaxed">
            Hear a note, sing it back, and watch where your voice lands.
          </p>
          <div className="mt-4 flex flex-col gap-1 sm:mt-7 sm:flex-row sm:items-center sm:gap-3">
            <LinkButton href={rangeTestHref({ mode: "pitch" })} variant="violet" size="lg">
              Start singing
            </LinkButton>
            {/* Text on a phone, so one button leads; outlined from sm up. */}
            <LinkButton
              href={rangeTestHref()}
              variant="outline"
              size="lg"
              className="max-sm:border-transparent max-sm:py-2 max-sm:text-violet-ink max-sm:underline max-sm:decoration-violet/50 max-sm:underline-offset-4"
            >
              Find my vocal range
            </LinkButton>
          </div>
        </div>

        <div className="w-full max-w-[34rem] lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <HeroTrace />
          <p className="mt-4 max-sm:hidden">
            <a
              href="https://suedeai.ai/founder"
              rel="author"
              className="group inline-flex min-h-12 items-center gap-3 rounded-full pr-3 text-sm text-mut transition-colors hover:text-violet-ink"
            >
              <Image
                src="/founder-portrait.jpg"
                alt=""
                width={48}
                height={48}
                className="h-12 w-12 rounded-full object-cover object-[center_20%]"
              />
              <span className="underline decoration-line2 underline-offset-4 group-hover:decoration-violet">
                Built by {AUTHOR_NAME}
              </span>
            </a>
          </p>
        </div>

        <div className="lg:self-start">
          <p className="max-w-xl text-sm text-mut sm:text-base">
            The pitch meter and range test are free with no time limit; guided
            practice gives you {FREE_DAILY_MINUTES} free minutes a day.
          </p>
          <p className="mt-1 text-sm text-dim sm:mt-2">
            No install
            <span className="mx-1.5 text-line2">·</span>No ads
            <span className="mx-1.5 text-line2">·</span>Audio stays on your device
          </p>
          <nav aria-label="App downloads" className="mt-3 grid max-w-xl grid-cols-2 gap-x-6 gap-y-2 sm:mt-6 sm:grid-cols-3 sm:gap-x-4">
            <StoreDownload
              id="hero-iphone"
              href={APP_STORE_URL}
              label="Download for iPhone"
              benefit="Test your range in Suede Voice"
            />
            <StoreDownload
              id="hero-android"
              href={PLAY_STORE_URL}
              label="Get it on Google Play"
              benefit="Free vocal range test on Android"
            />
            {/* Chrome on a phone cannot install an extension. */}
            <StoreDownload
              id="hero-chrome"
              href={CHROME_WEB_STORE_URL}
              label="Add to Chrome"
              benefit="See your pitch as you sing along"
              className="max-sm:hidden"
            />
          </nav>
        </div>
      </div>
    </section>
  );
}
