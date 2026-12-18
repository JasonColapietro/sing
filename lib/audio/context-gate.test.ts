import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const gate = vi.hoisted(() => ({ open: false }));
vi.mock("@/lib/account-gate", () => ({
  canUseTools: () => gate.open,
  requireAccountToUse: () => gate.open,
}));
vi.mock("./devices", () => ({
  canChooseOutput: () => false,
  getOutputDeviceId: () => "default",
}));
vi.mock("./piano", () => ({ preloadPiano: () => {} }));

/** Enough of an AudioContext to follow where sound could go. */
class FakeNode {
  connections: unknown[] = [];
  threshold = { value: 0 };
  knee = { value: 0 };
  ratio = { value: 0 };
  attack = { value: 0 };
  release = { value: 0 };
  gain = { value: 1 };
  curve: Float32Array | null = null;
  oversample = "none";
  constructor(readonly context: FakeContext) {}
  connect(next: unknown) {
    this.connections.push(next);
    return next;
  }
}

class FakeContext {
  static made: FakeContext[] = [];
  // A context made inside a click starts out running.
  state = "running";
  destination = { name: "speakers" };
  suspend = vi.fn(async () => {
    this.state = "suspended";
  });
  resume = vi.fn(async () => {
    this.state = "running";
  });
  close = vi.fn(async () => {
    this.state = "closed";
  });
  listeners: Array<() => void> = [];
  constructor() {
    FakeContext.made.push(this);
  }
  addEventListener(_type: string, fn: () => void) {
    this.listeners.push(fn);
  }
  createGain() {
    return new FakeNode(this);
  }
  createDynamicsCompressor() {
    return new FakeNode(this);
  }
  createWaveShaper() {
    return new FakeNode(this);
  }
}

const taps: Array<() => void> = [];

/** Whether anything reachable from `node` is the context's speakers. */
function reachesSpeakers(node: FakeNode): boolean {
  return node.connections.some(
    (next) =>
      next === node.context.destination ||
      (next instanceof FakeNode && reachesSpeakers(next)),
  );
}

async function audio() {
  vi.resetModules();
  return import("./context");
}

beforeEach(() => {
  gate.open = false;
  FakeContext.made = [];
  taps.length = 0;
  vi.stubGlobal("window", {});
  vi.stubGlobal("AudioContext", FakeContext);
  vi.stubGlobal("document", {
    visibilityState: "visible",
    addEventListener: (type: string, fn: () => void) => {
      if (type === "pointerdown") taps.push(fn);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("shared audio context at the gate", () => {
  it("hands back a context that cannot sound while the gate is shut", async () => {
    const { getAudioContext, getOutput } = await audio();
    const ctx = getAudioContext() as unknown as FakeContext;
    expect(ctx.suspend).toHaveBeenCalledOnce();
    expect(ctx.resume).not.toHaveBeenCalled();
    // A note started before suspend() settles still has nowhere to go.
    expect(reachesSpeakers(getOutput() as unknown as FakeNode)).toBe(false);
  });

  it("does not wake that context on the next tap, even once the gate opens", async () => {
    const { getAudioContext } = await audio();
    const ctx = getAudioContext() as unknown as FakeContext;
    await ctx.suspend.mock.results[0].value;
    for (const tap of taps) tap();
    gate.open = true;
    for (const tap of taps) tap();
    expect(ctx.resume).not.toHaveBeenCalled();
  });

  it("replaces it with a fresh, audible context once the gate opens", async () => {
    const { getAudioContext, getOutput } = await audio();
    const shut = getAudioContext() as unknown as FakeContext;
    getOutput();
    gate.open = true;

    const live = getAudioContext() as unknown as FakeContext;
    expect(live).not.toBe(shut);
    // Whatever was queued on the shut one must never play.
    expect(shut.close).toHaveBeenCalledOnce();
    expect(shut.resume).not.toHaveBeenCalled();
    expect(live.suspend).not.toHaveBeenCalled();
    const out = getOutput() as unknown as FakeNode;
    expect(out.context).toBe(live);
    expect(reachesSpeakers(out)).toBe(true);
    expect(FakeContext.made).toHaveLength(2);
  });

  it("is one audible context from the start for someone already through the gate", async () => {
    gate.open = true;
    const { getAudioContext, getOutput } = await audio();
    const ctx = getAudioContext() as unknown as FakeContext;
    expect(getAudioContext()).toBe(ctx);
    expect(ctx.suspend).not.toHaveBeenCalled();
    expect(ctx.close).not.toHaveBeenCalled();
    expect(reachesSpeakers(getOutput() as unknown as FakeNode)).toBe(true);
    expect(FakeContext.made).toHaveLength(1);
  });
});
