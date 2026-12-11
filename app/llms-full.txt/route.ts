import { buildLlmsFullTxt } from "@/lib/llms-txt";

/**
 * /llms-full.txt: /llms.txt plus the answers the pages give, in one file.
 *
 * Same pattern as app/llms.txt/route.ts — composed at build time from the
 * exports the pages render, prerendered with `force-static`, served as plain
 * text with the same revalidation header. See buildLlmsFullTxt() for what it
 * contains and what it deliberately leaves out.
 */
export const dynamic = "force-static";
/**
 * Rebuilt hourly: the price line names the holiday monthly offer only while
 * its signups are open (lib/llms-txt.ts proPriceLine), so the file drops it
 * within the hour after the deadline without a deploy.
 */
export const revalidate = 3600;

export function GET(): Response {
  return new Response(buildLlmsFullTxt(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
    },
  });
}
