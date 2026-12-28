import { rangeTestHref } from "@/lib/site";
import Image from "next/image";
import { LinkButton } from "@/components/ui";
import { StudioGlyph } from "./glyphs";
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
  id: "hero-iphone" | "hero-android" | "hero-chrome";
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
      className={`group relative flex min-h-11 flex-col justify-center rounded-lg py-2 text-sm sm:px-3 lg:pl-14 hover:bg-panel ${className}`}
    >
      <svg className="absolute left-3 hidden text-mut group-hover:text-violet-ink lg:block" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {id === "hero-chrome" ? (
          <path d="M2 4h20v16H2zM2 9h20M5 6.5h.1M8 6.5h.1M11 6.5h.1M7 15h2l2-3 2 5 2-3h2" />
        ) : (
          <path d="M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM10 5h4M11 19h2" />
        )}
      </svg>
      <span className="inline-flex items-center gap-1 font-bold text-ink group-hover:text-violet-ink">
        <span id={`${id}-label`} className="underline-offset-4 group-hover:underline">{label}</span>
        <svg width="14" height="14" className="shrink-0 text-violet-ink" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M3 13 13 3M4 3h9v9" />
        </svg>
      </span>
      <span id={`${id}-benefit`} className="mt-1 text-pretty text-mut">{benefit}</span>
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
      <div className="mx-auto grid w-full max-w-6xl gap-y-5 px-4 pt-6 sm:px-6 sm:pt-12 lg:grid-cols-2 lg:items-center lg:gap-x-12 lg:pt-16">
        <div className="sm:max-lg:mx-auto sm:max-lg:w-full sm:max-lg:max-w-[34rem] lg:self-end">
          {/* One kicker line, inside the H1 so the search term stays there
              (lib/on-page-seo.test.tsx), as a small lead-in over the headline. */}
          <h1 id="hero-title">
            <span className="flex items-center gap-2 font-mono text-label uppercase leading-normal tracking-[0.12em] text-violet-ink">
              <StudioGlyph width={28} height={28} className="shrink-0" />
              Online singing practice
            </span>
            <span className="sr-only">. </span>
            <span className="mt-3 block text-[clamp(3rem,13.5vw,5rem)] leading-[1.02] tracking-[-0.025em] sm:text-[clamp(4rem,6.5vw,5.5rem)]">
              Sing one note.{" "}
              <em className="block text-violet-ink">See your pitch.</em>
            </span>
          </h1>
          <p className="mt-3 max-w-md text-pretty text-mut sm:mt-5 sm:text-xl sm:leading-relaxed">
            Get live pitch feedback as you sing. See if you’re sharp, flat or in tune.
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

        <div className="w-full max-w-[34rem] sm:max-lg:justify-self-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-self-end">
          <HeroTrace />
          <p className="mt-3 text-center max-lg:hidden">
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
                className="h-9 w-9 rounded-full object-cover object-[center_20%]"
              />
              <span className="underline decoration-line2 underline-offset-4 group-hover:decoration-violet">
                Built by {AUTHOR_NAME}
              </span>
            </a>
          </p>
        </div>

        <div className="sm:max-lg:mx-auto sm:max-lg:w-full sm:max-lg:max-w-[34rem] lg:self-start">
          <p className="max-w-md text-pretty text-sm text-mut sm:text-base">
            Free unlimited pitch meter and vocal range test.
            Get {FREE_DAILY_MINUTES} free minutes of guided practice a day.
          </p>
          <p className="mt-2 text-pretty text-sm font-medium text-cool">
            No install · No ads · Audio stays on your device
          </p>
        </div>
        <nav aria-label="App downloads" className="grid grid-cols-2 gap-x-4 border-t border-line py-4 sm:grid-cols-3 lg:col-span-2 lg:mt-8 lg:py-5">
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
    </section>
  );
}
