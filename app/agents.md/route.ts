import { buildLlmsTxt } from "@/lib/llms-txt";

/**
 * /agents.md (and /AGENTS.md, rewritten here in next.config.ts): the same body
 * as /llms.txt for agents that probe this path instead. It calls the same
 * builder as app/llms.txt/route.ts rather than holding a copy, so the two
 * cannot drift. Served as markdown and kept out of search with
 * X-Robots-Tag: noindex so it does not compete with /llms.txt. That header
 * covers this duplicate only; no published page is affected.
 */
export const dynamic = "force-static";
/** Same hourly rebuild as /llms.txt (see that route). */
export const revalidate = 3600;

export function GET(): Response {
  return new Response(buildLlmsTxt(), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "x-robots-tag": "noindex",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
