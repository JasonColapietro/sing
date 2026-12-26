/**
 * Official store listings for Suede Voice and Suede Sing.
 *
 * The app ships as **Suede Voice**, listed as "Suede Voice: Singing Coach" on
 * both the App Store and Google Play (package ai.suedeai.suedevoice). Both were
 * "Suede Voice: Vocal Range Test" before: the App Store changed in November
 * 2026, and the public Play listing showed the new title when checked on
 * 2026-12-26. This site is Suede Sing. They are the
 * same brand, different surfaces — say "Suede Voice" whenever the copy means
 * the app, so the app's own brand term is searchable somewhere on the web.
 *
 * The URL uses Apple's own canonical slug for this listing, taken from the
 * iTunes lookup API's `trackViewUrl` for id 6767763231 (re-checked 2026-12-05).
 * It previously used `suede-studio-voice`, a retired working name — a third
 * name for the same app, and the one thing on this page that still implied the
 * app had ever been called anything else. Apple has since moved the slug to
 * match the live listing name, so the canonical form is the one to link.
 */
export const APP_NAME = "Suede Voice";
/** The iPhone app's App Store listing name (checked 2026-11-25). */
export const IOS_STORE_NAME = "Suede Voice: Singing Coach";
/** The Android app's Google Play listing name (checked 2026-12-26). */
export const PLAY_STORE_NAME = "Suede Voice: Singing Coach";
export const APP_STORE_URL =
  "https://apps.apple.com/us/app/suede-voice-singing-coach/id6767763231";
export const CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/suede-sing-vocal-coach-pi/dbimnmcokgmibdenmonoafhmdbjhpicd";
export const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=ai.suedeai.suedevoice";
export const VOICE_PAGE_PATH = "/voice";
