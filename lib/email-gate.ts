/**
 * The email pass: an email address is what opens the practice tools while
 * accounts are off.
 *
 * lib/account-gate.ts asks for a sign-in at the mic and audio entry points,
 * but only on a deployment whose Clerk keys are real (accountsReady). With
 * development keys that gate is silent, so every tool was open to anyone and
 * nobody who used the site left a way to reach them. This is the gate for
 * that state: the same two entry points open a one-field dialog
 * (components/account/email-gate.tsx), /api/email-pass logs the address, and
 * the browser keeps a pass so the question is asked once per browser.
 *
 * Only the date the pass was granted is kept here. The address itself goes to
 * the server and is not stored in this browser.
 *
 * On by default. `NEXT_PUBLIC_EMAIL_GATE=off` at build time turns it off; CI
 * builds that way because the browser suites press start on every room in
 * fresh contexts that hold no pass.
 */

export const EMAIL_PASS_KEY = "suede-sing:email-pass:v1";

export function emailGateOn(): boolean {
  return process.env.NEXT_PUBLIC_EMAIL_GATE !== "off";
}

/* ------------------------------------------------------------- the pass */

let memoryPass = false;

/** True once this browser has handed over an address. */
export function hasEmailPass(): boolean {
  if (memoryPass) return true;
  if (typeof window === "undefined") return false;
  try {
    memoryPass = Boolean(window.localStorage.getItem(EMAIL_PASS_KEY));
  } catch {
    // Storage blocked: the in-memory pass still covers this page.
  }
  return memoryPass;
}

/** Records the pass and closes the dialog. Call only after the server logged the address. */
export function grantEmailPass(): void {
  memoryPass = true;
  try {
    window.localStorage.setItem(EMAIL_PASS_KEY, new Date().toISOString());
  } catch {
    // Storage blocked: the pass lasts until this page is closed, and the next
    // visit asks again.
  }
  closeEmailGate();
}

/* ----------------------------------------------------- the dialog's state */

/**
 * Whether the dialog is open is external state: the gate is called from audio
 * library code outside React, and the dialog reads it with
 * useSyncExternalStore.
 */
const listeners = new Set<() => void>();
let open = false;

function emit(): void {
  for (const listener of listeners) listener();
}

export function openEmailGate(): void {
  if (open) return;
  open = true;
  emit();
}

export function closeEmailGate(): void {
  if (!open) return;
  open = false;
  emit();
}

export function emailGateOpen(): boolean {
  return open;
}

/** The server never opens a dialog. */
export function emailGateClosedOnServer(): boolean {
  return false;
}

export function subscribeEmailGate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/* ----------------------------------------------------------- the address */

/** The longest address the mail RFCs allow on the wire. */
export const EMAIL_MAX_LENGTH = 254;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * One @, something on both sides, and a dot followed by at least two
 * characters in the domain. Deliberately loose: the check is for typing
 * mistakes, and the same pattern runs in the database function that stores
 * the address, so the two cannot disagree about what is acceptable.
 */
export function isEmail(value: string): boolean {
  return (
    value.length <= EMAIL_MAX_LENGTH &&
    /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/.test(value)
  );
}

/** Mistyped domains worth catching before the address is logged for good. */
const DOMAIN_TYPOS: Readonly<Record<string, string>> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cmo": "gmail.com",
  "gmail.co": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "yaho.com": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "iclould.com": "icloud.com",
  "icloud.con": "icloud.com",
};

/** The address with a likely domain typo corrected, or null when it looks fine. */
export function suggestEmail(value: string): string | null {
  const email = normalizeEmail(value);
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  const fixed = DOMAIN_TYPOS[email.slice(at + 1)];
  return fixed ? `${email.slice(0, at + 1)}${fixed}` : null;
}

/** Test seam: forget the pass and close the dialog. */
export function resetEmailGateForTests(): void {
  memoryPass = false;
  open = false;
  listeners.clear();
}
