import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function browser(stored: Record<string, string> = {}, blocked = false) {
  const data = new Map(Object.entries(stored));
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => {
        if (blocked) throw new Error("blocked");
        return data.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (blocked) throw new Error("blocked");
        data.set(key, value);
      },
    },
  });
  return data;
}

async function gate() {
  vi.resetModules();
  return import("./email-gate");
}

beforeEach(() => vi.stubEnv("NEXT_PUBLIC_EMAIL_GATE", ""));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("email gate switch", () => {
  it("is on unless the build says off", async () => {
    const { emailGateOn } = await gate();
    expect(emailGateOn()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_EMAIL_GATE", "off");
    expect(emailGateOn()).toBe(false);
    // Anything but the exact word leaves it on: a typo must not open the site.
    vi.stubEnv("NEXT_PUBLIC_EMAIL_GATE", "false");
    expect(emailGateOn()).toBe(true);
  });
});

describe("email pass", () => {
  it("is absent in a browser that never gave an address", async () => {
    browser();
    const { hasEmailPass } = await gate();
    expect(hasEmailPass()).toBe(false);
  });

  it("is remembered across page loads once granted", async () => {
    const data = browser();
    const first = await gate();
    first.openEmailGate();
    first.grantEmailPass();
    expect(first.hasEmailPass()).toBe(true);
    expect(first.emailGateOpen()).toBe(false);
    // The date, never the address.
    expect(data.get(first.EMAIL_PASS_KEY)).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const nextLoad = await gate();
    expect(nextLoad.hasEmailPass()).toBe(true);
  });

  it("holds for the page when storage is blocked", async () => {
    browser({}, true);
    const { grantEmailPass, hasEmailPass } = await gate();
    expect(hasEmailPass()).toBe(false);
    grantEmailPass();
    expect(hasEmailPass()).toBe(true);
  });

  it("is never held on the server", async () => {
    const { hasEmailPass } = await gate();
    expect(hasEmailPass()).toBe(false);
  });
});

describe("email gate dialog state", () => {
  it("tells subscribers once per change", async () => {
    const { closeEmailGate, emailGateOpen, openEmailGate, subscribeEmailGate } =
      await gate();
    const heard = vi.fn();
    const stop = subscribeEmailGate(heard);
    openEmailGate();
    openEmailGate();
    expect(emailGateOpen()).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
    closeEmailGate();
    closeEmailGate();
    expect(emailGateOpen()).toBe(false);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    openEmailGate();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe("email address checks", () => {
  it("accepts ordinary addresses and trims and lowercases them", async () => {
    const { isEmail, normalizeEmail } = await gate();
    expect(normalizeEmail("  Dana@Example.COM ")).toBe("dana@example.com");
    for (const ok of ["dana@example.com", "d.a+tag@sub.example.co.uk"]) {
      expect(isEmail(ok)).toBe(true);
    }
  });

  it("refuses what is not an address", async () => {
    const { EMAIL_MAX_LENGTH, isEmail } = await gate();
    for (const bad of [
      "",
      "dana",
      "dana@",
      "@example.com",
      "dana@example",
      "dana@example.c",
      "dana@@example.com",
      "dana @example.com",
      "dana@example.com.",
      `${"a".repeat(EMAIL_MAX_LENGTH)}@example.com`,
    ]) {
      expect(isEmail(bad), bad).toBe(false);
    }
  });

  it("offers the fix for a mistyped mail domain and nothing otherwise", async () => {
    const { suggestEmail } = await gate();
    expect(suggestEmail("Dana@gmial.com")).toBe("dana@gmail.com");
    expect(suggestEmail("dana@hotmail.con")).toBe("dana@hotmail.com");
    expect(suggestEmail("dana@gmail.com")).toBeNull();
    expect(suggestEmail("dana@studio.example")).toBeNull();
    expect(suggestEmail("gmial.com")).toBeNull();
  });
});
