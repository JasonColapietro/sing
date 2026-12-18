import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const queue = vi.hoisted(() => ({
  items: [] as unknown[],
  configured: true,
  broken: false,
}));
vi.mock("./redis", () => ({
  getRedis: () =>
    queue.configured
      ? {
          llen: async () => {
            if (queue.broken) throw new Error("redis down");
            return queue.items.length;
          },
          lpush: async (_key: string, value: unknown) => {
            if (queue.broken) throw new Error("redis down");
            queue.items.unshift(value);
            return queue.items.length;
          },
          rpush: async (_key: string, value: unknown) => {
            queue.items.push(value);
            return queue.items.length;
          },
          rpop: async () => queue.items.pop() ?? null,
        }
      : null,
}));

const { EMAIL_GATE_SITE, logEmailGateAddress } = await import("./email-capture");

const fetchMock = vi.fn();

function answer(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

beforeEach(() => {
  queue.items = [];
  queue.configured = true;
  queue.broken = false;
  // A fresh Response each call: a body can be read only once.
  fetchMock.mockReset().mockImplementation(async () => answer({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("logEmailGateAddress", () => {
  it("writes the address to the shared log through the capture function", async () => {
    expect(
      await logEmailGateAddress({
        email: "dana@example.com",
        path: "/range",
        referrer: "google.com",
      }),
    ).toBe("stored");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/rest\/v1\/rpc\/email_gate_capture$/);
    expect(init.method).toBe("POST");
    expect(init.headers.apikey).toMatch(/^sb_publishable_/);
    expect(JSON.parse(init.body)).toEqual({
      p_email: "dana@example.com",
      p_site: EMAIL_GATE_SITE,
      p_path: "/range",
      p_referrer: "google.com",
    });
  });

  it("can be pointed at another project by env", async () => {
    vi.stubEnv("EMAIL_GATE_SUPABASE_URL", "https://other.example");
    vi.stubEnv("EMAIL_GATE_SUPABASE_KEY", "sb_publishable_other");
    await logEmailGateAddress({ email: "dana@example.com" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://other.example/rest/v1/rpc/email_gate_capture");
    expect(init.headers.apikey).toBe("sb_publishable_other");
  });

  it("queues the address when the log is unreachable, and still counts it logged", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("stored");
    expect(queue.items).toEqual([{ email: "dana@example.com" }]);
  });

  it("queues on a server error and on the function's flood guard", async () => {
    fetchMock.mockResolvedValueOnce(answer({ message: "boom" }, 500));
    expect(await logEmailGateAddress({ email: "a@example.com" })).toBe("stored");
    fetchMock.mockResolvedValueOnce(answer({ ok: false, reason: "busy" }));
    expect(await logEmailGateAddress({ email: "b@example.com" })).toBe("stored");
    expect(queue.items).toHaveLength(2);
  });

  it("reports failure when neither store takes the address", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    queue.configured = false;
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("failed");
    queue.configured = true;
    queue.broken = true;
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("failed");
  });

  it("refuses to grow the queue past its bound", async () => {
    fetchMock.mockRejectedValue(new Error("timeout"));
    queue.items = Array.from({ length: 5_000 }, (_, i) => ({ email: `q${i}@example.com` }));
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("failed");
    expect(queue.items).toHaveLength(5_000);
  });

  it("does not queue an address the log itself refuses", async () => {
    fetchMock.mockImplementation(async () => answer({ ok: false, reason: "email" }));
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("rejected");
    expect(queue.items).toEqual([]);
  });

  it("delivers queued addresses, oldest first, after a later success", async () => {
    queue.items = [
      { email: "third@example.com" },
      { email: "second@example.com" },
      { email: "first@example.com" },
    ];
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("stored");
    const sent = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).p_email);
    expect(sent).toEqual(["dana@example.com", "first@example.com", "second@example.com"]);
    expect(queue.items).toEqual([{ email: "third@example.com" }]);
  });

  it("puts a queued address back, in place, when the log fails again mid-drain", async () => {
    queue.items = [{ email: "second@example.com" }, { email: "first@example.com" }];
    fetchMock
      .mockResolvedValueOnce(answer({ ok: true }))
      .mockRejectedValueOnce(new Error("timeout"));
    expect(await logEmailGateAddress({ email: "dana@example.com" })).toBe("stored");
    expect(queue.items).toEqual([
      { email: "second@example.com" },
      { email: "first@example.com" },
    ]);
  });

  it("drops a malformed queue entry instead of stalling behind it", async () => {
    queue.items = [{ email: "real@example.com" }, "garbage"];
    await logEmailGateAddress({ email: "dana@example.com" });
    const sent = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).p_email);
    expect(sent).toEqual(["dana@example.com", "real@example.com"]);
    expect(queue.items).toEqual([]);
  });
});
