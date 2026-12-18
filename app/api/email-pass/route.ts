import { NextResponse } from "next/server";
import { logEmailGateAddress } from "@/lib/email-capture";
import { isEmail, normalizeEmail } from "@/lib/email-gate";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Logs the address a visitor gives the email gate (lib/email-gate.ts) and
 * tells the browser whether it may record its pass.
 *
 * The browser grants itself the pass only on `{ ok: true }`, and this route
 * answers that only once the address is durably held (lib/email-capture.ts),
 * so nobody is let into the tools on an address that was not logged. For the
 * same reason there is no honeypot field: one that an autofill extension
 * tripped would have to answer "ok" without storing, and a real visitor would
 * walk in unlogged. Junk is bounded by the limiter here and by the flood
 * guard in the database function.
 */

/** One browser's answer; nothing between here and it may keep a copy. */
const NO_STORE = "private, no-store";
/** An address, a path and a referrer host fit many times over. */
const MAX_BODY_BYTES = 2_000;

function json(body: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body, init);
  response.headers.set("Cache-Control", NO_STORE);
  return response;
}

/** A pathname only: no query string, which can carry tokens. */
function cleanPath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/")) return undefined;
  return value.split("?")[0].split("#")[0].slice(0, 300);
}

/** The host of a referring page, or nothing when it is not a plain host. */
function cleanReferrer(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const host = value.trim().toLowerCase();
  return /^[a-z0-9.-]{1,120}$/.test(host) ? host : undefined;
}

export async function POST(request: Request) {
  const limited = rateLimit(request, "email-pass", {
    limit: 10,
    windowMs: 60_000,
  });
  if (limited) {
    limited.headers.set("Cache-Control", NO_STORE);
    return limited;
  }

  let body: { email?: unknown; path?: unknown; referrer?: unknown };
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return json({ error: "That request is too large." }, { status: 413 });
    }
    body = JSON.parse(text) as typeof body;
  } catch {
    return json({ error: "Expected a JSON body." }, { status: 400 });
  }
  if (typeof body !== "object" || body === null) {
    return json({ error: "Expected a JSON body." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  if (!isEmail(email)) {
    return json(
      { error: "Enter a valid email address, like name@example.com." },
      { status: 400 },
    );
  }

  const result = await logEmailGateAddress({
    email,
    path: cleanPath(body.path),
    referrer: cleanReferrer(body.referrer),
  });
  if (result === "rejected") {
    return json(
      { error: "Enter a valid email address, like name@example.com." },
      { status: 400 },
    );
  }
  if (result === "failed") {
    return json(
      { error: "We couldn't save that just now. Try again in a moment." },
      { status: 503 },
    );
  }
  return json({ ok: true });
}
