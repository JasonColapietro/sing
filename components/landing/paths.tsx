import { rangeTestHref } from "@/lib/site";
import Link from "next/link";
import { RowArrow } from "./row-arrow";

/**
 * Two starting paths, placed above the practice-room grid: a beginner and a
 * working singer need opposite entry points, and neither is obvious from a
 * list of room names.
 */

interface Step {
  href: string;
  label: string;
  note: string;
}

interface Path {
  kicker: string;
  heading: string;
  intro: string;
  steps: Step[];
  payoff: string;
}

const PATHS: Path[] = [
  {
    kicker: "If you've never had a lesson",
    heading: "Start with what your voice already does",
    intro:
      "You don't need to know your voice type, read music, or own anything but a microphone. Three rooms in this order answer the questions beginners arrive with.",
    steps: [
      {
        href: rangeTestHref(),
        label: "Find my vocal range",
        note: "Your lowest and highest clear notes today.",
      },
      {
        href: "/warmups",
        label: "Sing a guided warmup",
        note: "A short, easy pattern, scored as you go.",
      },
      {
        href: "/studio",
        label: "Watch your pitch live",
        note: "Your note against the note you meant.",
      },
    ],
    payoff: "Leave with your range measured and a clearer picture of your pitch.",
  },
  {
    kicker: "If you already sing",
    heading: "Go straight to what's limiting you",
    intro:
      "Look beyond the extremes: where your pitch drifts on a held note, which intervals need work, and how the same phrase sounds across takes.",
    steps: [
      {
        href: "/studio",
        label: "Watch a held note for drift",
        note: "See whether your pitch rises or falls.",
      },
      {
        href: "/ear-training",
        label: "Find your weak intervals",
        note: "Interval ID names each one you miss.",
      },
      {
        href: "/recorder",
        label: "Change one thing and A/B it",
        note: "Same phrase, two takes, back to back.",
      },
    ],
    // /pro's wording: the per-note chart is one tally, only the range is
    // charted over time (components/landing/pro-claims.test.tsx).
    payoff:
      "Then let Pro add the detail: a per-note accuracy chart, your range tests charted over months, and every step of the coach's daily plan.",
  },
];

export function StartingPaths() {
  return (
    <section className="border-t border-line">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
        <h2 className="max-w-2xl text-2xl sm:text-3xl">Start where you are</h2>
        <p className="mt-2 max-w-2xl text-sm text-mut sm:mt-3 sm:text-base">
          Prefer a sequence? The free{" "}
          <Link href="/learn" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
            learn-to-sing guide
          </Link>{" "}
          has a seven-day plan, and the free{" "}
          <Link href="/learn/voice" className="text-violet-ink underline decoration-violet/40 underline-offset-2 hover:decoration-violet">
            voice lessons
          </Link>{" "}
          go one small skill at a time.
        </p>

        <div className="mt-6 grid gap-x-8 gap-y-8 sm:mt-8 md:grid-cols-2 lg:gap-x-12">
          {PATHS.map((path) => (
            <div key={path.kicker} className="flex flex-col">
              <p className="text-sm text-dim">{path.kicker}</p>
              <h3 className="mt-1 text-xl">{path.heading}</h3>
              <p className="mt-2 text-sm text-mut max-sm:hidden">{path.intro}</p>

              <ol className="mt-3 divide-y divide-line border-y border-line sm:mt-5">
                {path.steps.map((step, i) => (
                  <li key={step.href}>
                    <Link
                      href={step.href}
                      className="group flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:bg-panel sm:gap-4 sm:py-3.5"
                    >
                      <span aria-hidden className="tabular w-5 shrink-0 self-start pt-0.5 font-mono text-sm text-violet-ink">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink group-hover:text-violet-ink">
                          {step.label}
                        </span>
                        <span className="mt-0.5 block text-sm text-mut">{step.note}</span>
                      </span>
                      <RowArrow />
                    </Link>
                  </li>
                ))}
              </ol>

              <p className="mt-3 text-sm text-mut sm:mt-4">{path.payoff}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
