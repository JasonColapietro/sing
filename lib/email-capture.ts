import "server-only";

import { getRedis } from "./redis";

/**
 * Where an email-gate address is logged.
 *
 * The log is one table shared by every Suede property
 * (public.email_gate_signups in the Supabase project below), written through
 * the insert-only function public.email_gate_capture(). The function is the
 * whole surface: the publishable key can call it and cannot read or write the
 * table, so the key is safe in source, as a publishable key is meant to be.
 * Both values can be pointed elsewhere with EMAIL_GATE_SUPABASE_URL and
 * EMAIL_GATE_SUPABASE_KEY.
 *
 * If that call fails for a reason that may pass (a timeout, a 5xx, the
 * function's own flood guard), the address is queued in Redis instead and the
 * visitor still gets in: a logged address is the requirement, and a queue this
 * server owns is a log. The queue is drained a little after each later
 * success. Only when neither store takes the address does the caller hear
 * "not stored", and the gate stays shut.
 */

const DEFAULT_URL = "https://mckgdwjimtvodxvxyjos.supabase.co";
const DEFAULT_KEY = "sb_publishable_JX7VoS-_mgN69fzuS7-Q1g_qBeDVB-N";

/** The site column for every row this deployment writes. */
export const EMAIL_GATE_SITE = "sing.suedeai.ai";

const PENDING_KEY = "sing:email-gate:pending:v1";
/** Beyond this the queue refuses new entries rather than grow without bound. */
const PENDING_MAX = 5_000;
/** Queued entries retried after each success. */
const DRAIN_PER_REQUEST = 2;
const TIMEOUT_MS = 4_000;

export interface EmailGateEntry {
  email: string;
  /** Pathname the visitor was on, without a query string. */
  path?: string;
  /** Host of the referring page, when there was one. */
  referrer?: string;
}

/**
 * `stored`: in the shared table. `rejected`: the function refused the address
 * itself, and a retry would be refused again. `failed`: worth another try.
 */
type CaptureResult = "stored" | "rejected" | "failed";

async function capture(entry: EmailGateEntry): Promise<CaptureResult> {
  const url = process.env.EMAIL_GATE_SUPABASE_URL || DEFAULT_URL;
  const key = process.env.EMAIL_GATE_SUPABASE_KEY || DEFAULT_KEY;
  try {
    const response = await fetch(`${url}/rest/v1/rpc/email_gate_capture`, {
      method: "POST",
      headers: { apikey: key, "content-type": "application/json" },
      body: JSON.stringify({
        p_email: entry.email,
        p_site: EMAIL_GATE_SITE,
        p_path: entry.path ?? null,
        p_referrer: entry.referrer ?? null,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return "failed";
    const body = (await response.json()) as { ok?: unknown; reason?: unknown };
    if (body?.ok === true) return "stored";
    return body?.reason === "email" || body?.reason === "site"
      ? "rejected"
      : "failed";
  } catch {
    return "failed";
  }
}

function isEntry(value: unknown): value is EmailGateEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { email?: unknown }).email === "string"
  );
}

/** Puts the address in this server's own queue. False when it could not. */
async function enqueue(entry: EmailGateEntry): Promise<boolean> {
  const redis = getRedis();
  if (!redis) return false;
  try {
    if ((await redis.llen(PENDING_KEY)) >= PENDING_MAX) return false;
    await redis.lpush(PENDING_KEY, entry);
    return true;
  } catch {
    return false;
  }
}

/**
 * Moves a few queued addresses into the shared table. Never throws: a drain
 * that fails leaves the queue as it was for the next success to try.
 */
async function drainPending(): Promise<void> {
  const redis = getRedis();
  if (!redis) return;
  try {
    for (let i = 0; i < DRAIN_PER_REQUEST; i += 1) {
      const queued = await redis.rpop<unknown>(PENDING_KEY);
      if (queued === null || queued === undefined) return;
      // A malformed entry cannot be delivered; dropping it unblocks the rest.
      if (!isEntry(queued)) continue;
      const result = await capture(queued);
      if (result === "failed") {
        // Back to the end it came from, so order is kept, and stop: the
        // table is unreachable again.
        await redis.rpush(PENDING_KEY, queued);
        return;
      }
    }
  } catch {
    // Redis unreachable: nothing was lost that was not already queued.
  }
}

/**
 * Logs one address. `stored` means it is durably in the shared table or this
 * server's queue; `rejected` means the address itself was refused; `failed`
 * means nothing holds it and the visitor must try again.
 */
export async function logEmailGateAddress(
  entry: EmailGateEntry,
): Promise<CaptureResult> {
  const result = await capture(entry);
  if (result === "stored") {
    await drainPending();
    return "stored";
  }
  if (result === "rejected") return "rejected";
  return (await enqueue(entry)) ? "stored" : "failed";
}
