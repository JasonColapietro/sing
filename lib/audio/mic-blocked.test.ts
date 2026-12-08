/**
 * A blocked microphone: once the browser remembers a Block, getUserMedia
 * fails at once with no prompt, so the message names where the site's
 * permission lives and the gates offer a reload rather than "Try again".
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./devices", () => ({
  getInputDeviceId: () => "",
  getMonitoring: () => "headphones",
  clearInputDevice: () => {},
}));
vi.mock("@/lib/account-gate", () => ({ requireAccountToUse: () => true }));
import { openMic } from "./mic";
import { MIC_BLOCKED_ACTION, MIC_BLOCKED_MESSAGE, isMicBlocked, reloadAfterAllowing } from "./mic-blocked";
import * as alert from "@/components/mic-alert";

afterEach(() => vi.unstubAllGlobals());

describe("a blocked microphone", () => {
  it.each(["NotAllowedError", "PermissionDeniedError", "SecurityError"])(
    "%s says where to allow the mic and to reload",
    async (name) => {
      vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue({ name }) } });
      const { error } = await openMic();
      expect(error).toBe(MIC_BLOCKED_MESSAGE);
      expect(isMicBlocked(error)).toBe(true);
    },
  );

  it("names the control next to the address and the reload, in plain words", () => {
    expect(MIC_BLOCKED_MESSAGE).toBe(
      "Microphone access is blocked for this site. Tap the icon to the left of the web address (a lock or sliders), set Microphone to Allow, then reload this page.",
    );
    expect(MIC_BLOCKED_MESSAGE).not.toMatch(/try again/i);
    expect(MIC_BLOCKED_ACTION).toBe("Reload after allowing");
  });

  it("keeps the other failures on their own retry", async () => {
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn().mockRejectedValue({ name: "NotReadableError" }) } });
    const { error } = await openMic();
    expect(isMicBlocked(error)).toBe(false);
    expect(isMicBlocked(null)).toBe(false);
  });

  it("reloads the page as its action", () => {
    const reload = vi.fn();
    reloadAfterAllowing({ reload });
    expect(reload).toHaveBeenCalledOnce();
  });

  it("is reachable from MicAlert's module, which every gate already imports", () => {
    expect(alert.MIC_BLOCKED_ACTION).toBe(MIC_BLOCKED_ACTION);
    expect(alert.isMicBlocked(MIC_BLOCKED_MESSAGE)).toBe(true);
    expect(alert.reloadAfterAllowing).toBe(reloadAfterAllowing);
  });
});
