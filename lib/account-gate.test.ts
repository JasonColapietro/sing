import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ ready: true }));
vi.mock("./accounts", () => ({ accountsReady: () => state.ready }));

const assign = vi.fn();
const emailGate = vi.hoisted(() => ({ on: true, pass: false, open: vi.fn() }));
vi.mock("./email-gate", () => ({
  emailGateOn: () => emailGate.on,
  hasEmailPass: () => emailGate.pass,
  openEmailGate: emailGate.open,
}));

function visit(path: string, clerk?: { loaded?: boolean; user?: unknown }) {
  vi.stubGlobal("window", {
    location: { pathname: path.split("?")[0], search: path.includes("?") ? `?${path.split("?")[1]}` : "", assign },
    Clerk: clerk,
  });
}

async function gate() {
  vi.resetModules();
  return import("./account-gate");
}

beforeEach(() => {
  state.ready = true;
  assign.mockReset();
  emailGate.on = true;
  emailGate.pass = false;
  emailGate.open.mockReset();
});
afterEach(() => vi.unstubAllGlobals());

describe("account gate", () => {
  it("sends a signed-out singer who presses start to sign-in and back", async () => {
    visit("/warmups?ex=hum", { loaded: true, user: null });
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(false);
    expect(assign).toHaveBeenCalledWith("/sign-in?redirect_url=%2Fwarmups%3Fex%3Dhum");
  });

  it("lets a signed-in singer use every tool", async () => {
    visit("/studio", { loaded: true, user: { id: "user_1" } });
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(true);
    expect(assign).not.toHaveBeenCalled();
  });

  it("leaves famous singers' ranges open", async () => {
    visit("/singers/adele", { loaded: true, user: null });
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(true);
  });

  it("asks for a sign-in, never an email, while accounts are on", async () => {
    visit("/studio", { loaded: true, user: null });
    const { requireAccountToUse, toolGateMessage } = await gate();
    expect(requireAccountToUse()).toBe(false);
    expect(emailGate.open).not.toHaveBeenCalled();
    expect(toolGateMessage()).toBe("Sign in to use the practice tools.");
  });

  it("does not bounce anyone before Clerk has loaded", async () => {
    visit("/studio", { loaded: false });
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(true);
  });

  it("redirects only once when several entry points fire together", async () => {
    visit("/songs/x", { loaded: true, user: null });
    const { requireAccountToUse } = await gate();
    requireAccountToUse();
    requireAccountToUse();
    expect(assign).toHaveBeenCalledOnce();
  });
});


describe("email gate, while accounts are not configured", () => {
  beforeEach(() => {
    state.ready = false;
  });

  it("opens the email dialog instead of redirecting, and keeps the tool shut", async () => {
    visit("/studio");
    const { canUseTools, requireAccountToUse, toolGateMessage } = await gate();
    expect(canUseTools()).toBe(false);
    expect(requireAccountToUse()).toBe(false);
    expect(emailGate.open).toHaveBeenCalledOnce();
    expect(assign).not.toHaveBeenCalled();
    expect(toolGateMessage()).toBe(
      "Enter your email to use the practice tools, then press start again.",
    );
  });

  it("lets a browser that gave an address use every tool", async () => {
    emailGate.pass = true;
    visit("/warmups");
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(true);
    expect(emailGate.open).not.toHaveBeenCalled();
  });

  it("has no exempt pages: famous singers' ranges ask too", async () => {
    visit("/singers/adele");
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(false);
    expect(emailGate.open).toHaveBeenCalledOnce();
  });

  it("gates nothing on a build that turned it off", async () => {
    emailGate.on = false;
    visit("/studio");
    const { requireAccountToUse } = await gate();
    expect(requireAccountToUse()).toBe(true);
    expect(emailGate.open).not.toHaveBeenCalled();
  });

  it("never gates a server render", async () => {
    const { canUseTools } = await gate();
    expect(canUseTools()).toBe(true);
  });
});
