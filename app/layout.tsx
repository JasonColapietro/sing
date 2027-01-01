import type { Metadata, Viewport } from "next";
import { Manrope, IBM_Plex_Mono, Instrument_Serif } from "next/font/google";
import { accountsReady } from "@/lib/accounts";
import "./globals.css";
import Nav from "@/components/nav";
import SiteFooter from "@/components/site-footer";
import { GoogleCloudPartnerBadge } from "@/components/GoogleCloudPartnerBadge";
import { SITE_URL } from "@/lib/site";
import ProMoments from "@/components/pro/moments";
import ProSync from "@/components/pro/sync";
import ClerkShell from "@/components/account/clerk-shell";
import { AccountBackupSync } from "@/components/progress/account-backup-sync";
import WeeklyReportCard from "@/components/weekly-report-card";
import { InPageJumps } from "@/components/in-page-jumps";
import { SiteAnalytics } from "@/components/site-analytics";
import { AgentViewFit } from "@/components/agent-view-fit";
import { routeKeywords } from "@/lib/keywords";
import { INDEXABLE_ROBOTS } from "@/lib/robots-meta";
import { PREPAINT_SCRIPT } from "@/lib/prepaint-config";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});
/**
 * The display face, and the only second voice on the site.
 *
 * Before this, --font-display and --font-body were both Manrope, so every
 * `font-display` class in the app — 44 of them — changed nothing, and the
 * wordmark, the headings, the card titles, the book prose, the nav and the
 * buttons were all one face at 400–800. The only contrast of form was IBM Plex
 * Mono, spent entirely on 11px uppercase labels. There was nothing for the eye
 * to grip, which is most of why the site read as a template.
 *
 * A high-contrast serif is the right second voice for this particular product
 * rather than a generic choice: the ground is warm paper, the numbers are
 * already mono, and two books ship with Pro. It carries h1 and h2 only —
 * everything inside an instrument stays Manrope, because a practice room is a
 * console, not an essay.
 *
 * Instrument Serif ships one weight (400), which is why globals.css drops
 * headings from 800 to 400 rather than leaving a bold that would synthesise.
 */
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});
/**
 * Not preloaded. The mono face sets the small tape labels and readouts, never
 * the largest thing on first paint, yet its three weights were three of the
 * six font files every page preloaded ahead of its own content. With
 * display: "swap" a label paints in the fallback mono and swaps when the file
 * arrives. Manrope and Instrument Serif (body and headings) stay preloaded.
 */
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  keywords: routeKeywords("/"),
  metadataBase: new URL(SITE_URL),
  // Inherited by every page that does not set `robots`; pages that do go
  // through pageRobots() so the preview directives survive the shallow merge.
  robots: INDEXABLE_ROBOTS,
  // Google Search Console ownership: set NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
  // on the Vercel project to the token from GSC's URL-prefix "HTML tag"
  // method — no code change needed to (re)verify.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  title: {
    default: "Online Singing Practice with Live Pitch | Suede Sing",
    template: "%s · Suede Sing",
  },
  description:
    "Online singing practice with live pitch feedback, warmups and songs. The pitch meter and range test are free; guided practice is 5 free minutes a day.",
};

export const viewport: Viewport = {
  themeColor: "#f7f0e7",
};

/**
 * Where the email card stays away. data-skip replaces the script's own list,
 * so it is the script's default (sign-in, account and checkout pages), word
 * for word. Practice rooms keep the card: globals.css hides it while a
 * session, a dialog or a live room is on screen, so it never covers a drill.
 */
const EMAIL_CARD_SKIP =
  "/sign-in*, /signin*, /sign-up*, /signup*, /login*, /log-in*, /register*, /join*, /auth/*, /account*, /checkout*, */login, */login/*";

/**
 * The account provider lives in components/account/clerk-shell.tsx, which
 * renders ClerkProvider only when accounts are live on this deployment.
 * Consumers read auth through useAccountAuth, which answers "signed out" when
 * there is no provider, so nothing below throws when it is skipped. See that
 * file for why it is a module of its own.
 */
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const shell = (
    <>
      {/* Sixteen tabbable elements sit ahead of the content on every page —
          the twelve-room nav plus the Pro and progress links — so a keyboard
          or screen-reader user crossed all of them again on every
          navigation. Visible only once focused. Its jump, like every
          plain in-page link's, gets the history repair from InPageJumps, or
          Back after it and a link to another room left that room on
          screen. */}
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:rounded-full focus:border focus:border-violet focus:bg-panel focus:px-4 focus:py-2.5 focus:text-sm focus:text-ink"
      >
        Skip to content
      </a>
      <InPageJumps />
      <Nav />
      <ProSync />
      {/* The free account backup, mounted once for the whole site so a singer
          who signs up from any room is reconciled and backed up there, not
          only after a visit to /progress or the recorder. Rendered only when
          accounts are live: with them off it has nothing to do. */}
      {accountsReady() && <AccountBackupSync />}
      <ProMoments />
      <div id="content" tabIndex={-1} className="min-h-[70dvh] outline-none">
        {/* The Monday summary. Inside #content so the skip link lands on it,
            and in the flow rather than over it so it never blocks a room. */}
        <WeeklyReportCard />
        {children}
      </div>
      <SiteFooter />
      <GoogleCloudPartnerBadge />
    </>
  );

  return (
    // suppressHydrationWarning: the pre-paint script below sets data-sing-plan
    // and data-sing-program on this element before React hydrates it. It
    // covers this element's own attributes only, not anything inside it.
    <html
      lang="en"
      className={`${manrope.variable} ${plexMono.variable} ${instrumentSerif.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Reads the free cap and the running program from localStorage and
            marks <html> before the parser reaches <body>, so the rooms and
            /programs paint the layout that state gives them instead of a
            newcomer's that hydration then rearranges. lib/prepaint.ts. */}
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <ClerkShell>{shell}</ClerkShell>
        {/* Shared Light / Dark / AI agent view switch (suedeai.ai), its
            folded tab narrowed to the page gutter by AgentViewFit. */}
        <script src="https://suedeai.ai/agent-view.js" defer />
        {/* Email sign-up card (public/email-signup.js): a small card that invites a visitor to get updates by email. It never blocks the page and one press closes it. Its options are listed at the top of that file. */}
        <script
          src="/email-signup.js"
          defer
          data-site="sing.suedeai.ai"
          data-name="Suede Sing"
          data-privacy="https://suedeai.org/privacy/"
          data-title="Get new singing tools and warm-ups by email"
          data-pass-if="__session*"
          data-skip={EMAIL_CARD_SKIP}
        />
        <AgentViewFit />
        {/* Vercel serves the analytics script only on its own deployments. */}
        {process.env.VERCEL ? <SiteAnalytics /> : null}
      </body>
    </html>
  );
}
