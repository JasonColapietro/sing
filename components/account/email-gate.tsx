"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Button, FIELD_CLASS_NAME, MIC_PRIVACY } from "@/components/ui";
import {
  closeEmailGate,
  emailGateClosedOnServer,
  emailGateOpen,
  grantEmailPass,
  isEmail,
  normalizeEmail,
  subscribeEmailGate,
  suggestEmail,
} from "@/lib/email-gate";
import { useModalFocus } from "@/lib/use-modal-focus";

const INVALID = "Enter a valid email address, like name@example.com.";
const NOT_SAVED = "We couldn't save that just now. Try again in a moment.";
const OFFLINE = "We couldn't reach Suede Sing. Check your connection and try again.";

/** The host of the page that sent the visitor here, never its full address. */
function referrerHost(): string | undefined {
  try {
    if (!document.referrer) return undefined;
    const host = new URL(document.referrer).hostname;
    return host && host !== window.location.hostname ? host : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The dialog a signed-out visitor meets when they press start, play or enable
 * while accounts are off: one email address opens every tool in this browser.
 *
 * Opened by lib/account-gate.ts at the mic and audio entry points, so it only
 * ever appears in answer to something the visitor pressed; no page shows it on
 * load, and every page stays readable behind it. It can be closed without an
 * address, and the tools then stay shut.
 *
 * One field, a visible label, the address's own keyboard and autofill, and an
 * error that names the fix and leaves what was typed in place. The address is
 * checked here only for typing mistakes; /api/email-pass decides whether it
 * was logged, and the pass is recorded only when it says so.
 */
export default function EmailGate() {
  const open = useSyncExternalStore(
    subscribeEmailGate,
    emailGateOpen,
    emailGateClosedOnServer,
  );
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descId = useId();
  const errorId = useId();
  const noteId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Spoken after the dialog has gone, when there is nothing left on screen to
  // say the address was taken.
  const [granted, setGranted] = useState(false);

  useModalFocus(open, dialogRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeEmailGate();
    };
    window.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const suggestion = suggestEmail(email);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const value = normalizeEmail(email);
    if (!isEmail(value)) {
      setError(INVALID);
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/email-pass", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: value,
          path: window.location.pathname,
          referrer: referrerHost(),
        }),
      });
      if (response.ok) {
        setGranted(true);
        setEmail("");
        grantEmailPass();
        return;
      }
      const data = (await response.json().catch(() => null)) as {
        error?: unknown;
      } | null;
      setError(typeof data?.error === "string" ? data.error : NOT_SAVED);
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
    inputRef.current?.focus();
  };

  return (
    <>
      <p role="status" className="sr-only">
        {granted ? "You're in. Press start again." : ""}
      </p>
      {open && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-ink/40"
            onClick={closeEmailGate}
          />
          <div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            // outline-none: useModalFocus focuses the dialog itself, and the
            // global focus ring would box the whole card.
            className="animate-fadeup relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-violet bg-panel p-6 outline-none sm:p-8"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-dim">
              One step first
            </span>
            <h2 id={titleId} className="mt-3 text-2xl sm:text-3xl">
              Enter your email to start practicing
            </h2>
            <p id={descId} className="mt-3 text-sm text-mut sm:text-base">
              The practice rooms open with an email address. Enter yours once
              and every tool in this browser is ready: the pitch meter, the
              range test, warmups and songs.
            </p>
            <form className="mt-5" onSubmit={submit} noValidate>
              <label
                htmlFor={`${titleId}-email`}
                className="block text-sm font-medium text-ink"
              >
                Email address
              </label>
              <input
                ref={inputRef}
                id={`${titleId}-email`}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                maxLength={254}
                placeholder="name@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  if (error) setError(null);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${errorId} ${noteId}` : noteId}
                className={`${FIELD_CLASS_NAME} mt-1.5 w-full`}
              />
              {suggestion && (
                <p className="mt-2 text-sm text-mut">
                  Did you mean{" "}
                  <button
                    type="button"
                    className="min-h-11 font-medium text-violet-ink underline underline-offset-2"
                    onClick={() => {
                      setEmail(suggestion);
                      setError(null);
                      inputRef.current?.focus();
                    }}
                  >
                    {suggestion}
                  </button>
                  ?
                </p>
              )}
              {error && (
                <p id={errorId} role="alert" className="mt-2 text-sm text-rec">
                  {error}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button
                  type="submit"
                  variant="violet"
                  size="md"
                  aria-disabled={busy || undefined}
                >
                  {busy ? "Opening…" : "Open the practice rooms"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={closeEmailGate}
                >
                  Not now
                </Button>
              </div>
              <p id={noteId} className="mt-4 text-xs text-dim">
                No password. We keep your address so we can reach you about
                Suede Sing, under the{" "}
                <a
                  href="https://suedeai.org/privacy/"
                  className="underline underline-offset-2 hover:text-ink"
                >
                  privacy policy
                </a>
                . {MIC_PRIVACY}
              </p>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
