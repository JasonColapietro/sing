import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import nextConfig from "@/next.config";
import { GET as agentsMd } from "./route";
import { GET as llmsTxt } from "../llms.txt/route";

describe("/agents.md", () => {
  it("serves the llms.txt body as noindexed markdown", async () => {
    const res = agentsMd();
    expect(await res.text()).toBe(await llmsTxt().text());
    expect(res.headers.get("content-type")).toBe("text/markdown; charset=utf-8");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("answers /AGENTS.md through a rewrite, not a second copy", async () => {
    const rewrites = await nextConfig.rewrites?.();
    const afterFiles = Array.isArray(rewrites) ? rewrites : rewrites?.afterFiles;
    expect(afterFiles).toContainEqual({ source: "/AGENTS.md", destination: "/agents.md" });
  });
});
