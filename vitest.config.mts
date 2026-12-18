import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// `@/*` mirrors tsconfig.json's `paths`, so tests import modules the way the app does.
export default defineConfig({
  test: {
    // The email gate (lib/email-gate.ts) is on unless a build turns it off,
    // and with it on every mic and audio test would stop at the gate before
    // reaching what it tests. Off here, as in CI's build; the gate's own
    // tests set the value they need.
    env: { NEXT_PUBLIC_EMAIL_GATE: "off" },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
});
