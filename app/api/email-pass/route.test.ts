import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const rate = vi.hoisted(() => ({ limited: null as Response | null }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => rate.limited }));
const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/email-capture", () => ({ logEmailGateAddress: log }));

const { POST } = await import("./route");

function send(body: unknown, raw = false) {
  return POST(
    new Request("https://sing.suedeai.ai/api/email-pass", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  rate.limited = null;
  log.mockReset().mockResolvedValue("stored");
});

describe("POST /api/email-pass", () => {
  it("answers ok only after the address is logged, normalized", async () => {
    const response = await send({
      email: "  Dana@Example.com ",
      path: "/warmups?ex=hum#top",
      referrer: "Google.com",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(log).toHaveBeenCalledWith({
      email: "dana@example.com",
      path: "/warmups",
      referrer: "google.com",
    });
  });

  it("refuses to let anyone in when nothing holds the address", async () => {
    log.mockResolvedValue("failed");
    const response = await send({ email: "dana@example.com" });
    expect(response.status).toBe(503);
    expect((await response.json()).ok).toBeUndefined();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("asks again for an address the log itself refused", async () => {
    log.mockResolvedValue("rejected");
    const response = await send({ email: "dana@example.com" });
    expect(response.status).toBe(400);
  });

  it("refuses a non-address without logging anything", async () => {
    for (const email of ["", "dana", "dana@example", 42, null, undefined]) {
      const response = await send({ email });
      expect(response.status, String(email)).toBe(400);
    }
    expect(log).not.toHaveBeenCalled();
  });

  it("drops a path or referrer that is not a plain path or host", async () => {
    await send({
      email: "dana@example.com",
      path: "https://elsewhere.example/steal",
      referrer: "bad host/with?query",
    });
    expect(log).toHaveBeenCalledWith({
      email: "dana@example.com",
      path: undefined,
      referrer: undefined,
    });
  });

  it("refuses a body that is not JSON, not an object, or too large", async () => {
    expect((await send("not json", true)).status).toBe(400);
    expect((await send("null", true)).status).toBe(400);
    expect(
      (await send({ email: "dana@example.com", path: `/${"a".repeat(3000)}` }))
        .status,
    ).toBe(413);
    expect(log).not.toHaveBeenCalled();
  });

  it("returns the limiter's answer, uncached, before reading the body", async () => {
    rate.limited = Response.json({ error: "Too many requests." }, { status: 429 });
    const response = await send({ email: "dana@example.com" });
    expect(response.status).toBe(429);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(log).not.toHaveBeenCalled();
  });
});
