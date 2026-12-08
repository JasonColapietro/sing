/**
 * The blocked-microphone state, shared by the copy (lib/audio/mic.ts) and the
 * gates that show it (components/ui.tsx MicGate, components/songs/mic-gate.tsx
 * and the warmups gate, through components/mic-alert.tsx).
 *
 * Once a browser has a "Block" on record for the site, getUserMedia rejects
 * at once with no prompt, so the gate's "Try again" can only fail again. The
 * way forward is the browser's own site controls and then a fresh page, so the
 * message says where those controls are and the gate's action reloads.
 *
 * No imports: components/ui.tsx stays dependency-free apart from MicAlert,
 * and this reaches it through there.
 */

/** What a blocked microphone says, in every room. */
export const MIC_BLOCKED_MESSAGE =
  "Microphone access is blocked for this site. Tap the icon to the left of the web address (a lock or sliders), set Microphone to Allow, then reload this page.";

/** The gate's action once the microphone is blocked, in place of "Try again". */
export const MIC_BLOCKED_ACTION = "Reload after allowing";

/** True when a room's mic error is the blocked state, so its gate offers the reload. */
export function isMicBlocked(error: string | null | undefined): boolean {
  return error === MIC_BLOCKED_MESSAGE;
}

/** The reload itself: a blocked permission is only read again by a fresh page. */
export function reloadAfterAllowing(loc: Pick<Location, "reload"> = window.location): void {
  loc.reload();
}
