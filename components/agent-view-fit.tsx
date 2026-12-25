"use client";

import { useEffect } from "react";

/**
 * Fits the shared Light / Dark / AI agent switch (suedeai.ai/agent-view.js,
 * loaded at the end of app/layout.tsx) to this site's page gutter.
 *
 * On phones the switch folds to a tab on the left edge at 62% of the window
 * height. It was 28px wide plus its padding and border, about 31px, over a
 * 16px page gutter: it covered the first letters of body copy on / and /pro
 * and met the landing's buy button. The switch keeps its shadow root open,
 * so this adds one stylesheet there that narrows the folded tab to 14px
 * (inside the gutter) and 44px tall. Nothing else changes: opened, it is the
 * full switch with its labels; focused from the keyboard, the tab grows back
 * to its own width so its focus ring and glyph are plain; the agent view's
 * docked controls are untouched. The tab keeps the switch's own accessible
 * name and title. app/globals.css hides the switch altogether during a
 * practice session and while a modal dialog is open.
 *
 * Wider than a phone the switch ships expanded at the bottom left (Light,
 * Dark, AI agent and the info button), about 270px wide, and it sat over page
 * text: the "Secure checkout by Stripe" line under /pro's buy buttons and the
 * first characters of /learn's reading column. So it folds to the same tab
 * there too, near the bottom of the window. Up to 1240px the page column fills
 * the window but for its gutter (24px a side, less than a full tab), so there
 * the tab is the phone's narrow one, flush with the edge; past that the
 * margins hold it at its own size. The switch applies its flush edge only up
 * to 640px, so the rule sets it. The tab's own click handler
 * opens it (it is not phone-only), a click outside or a pick folds it again,
 * and while keyboard focus is on one of the options the options stay shown,
 * because on desktop the switch keeps focus on the option it just picked.
 *
 * If the switch changes its markup the selectors match nothing and it is
 * drawn as it ships, so this can only ever be a no-op, never a breakage.
 */
export const AGENT_VIEW_FIT_CSS =
  "@media (max-width:1240px){" +
  ".pill.left:not(.open):not(.docked){left:0;padding:0;gap:0;border-left:0;border-radius:0 999px 999px 0}" +
  ".pill:not(.open):not(.docked) .tab{width:13px;height:44px;font-size:10px}" +
  ".pill:not(.open):not(.docked) .tab:focus-visible{width:28px}" +
  "}" +
  // Every width the switch's own phone fold does not cover: the same fold,
  // applied in its desktop place.
  "@media not all and (max-width:640px){" +
  ".pill:not(.open):not(.docked) .seg,.pill:not(.open):not(.docked) .info{display:none}" +
  // Shown open as well, as on phones, so the tab a keyboard user pressed
  // keeps focus and can fold the switch again.
  ".pill:not(.docked) .tab{display:flex}" +
  ".pill:not(.open):not(.docked):has(.seg:focus-within) .seg{display:flex}" +
  "}";

const MARK = "data-sing-fit";

/** Adds the stylesheet once the switch has mounted. True once it is there. */
export function fitAgentView(doc: Pick<Document, "querySelector" | "createElement">): boolean {
  const root = doc.querySelector("suede-agent-view")?.shadowRoot;
  if (!root) return false;
  if (root.querySelector(`style[${MARK}]`)) return true;
  const style = doc.createElement("style");
  style.setAttribute(MARK, "");
  style.textContent = AGENT_VIEW_FIT_CSS;
  root.appendChild(style);
  return true;
}

export function AgentViewFit() {
  useEffect(() => {
    // The switch's script is deferred and remote: it mounts after hydration
    // or before it, so look now and then watch <body> for its host.
    if (fitAgentView(document)) return;
    const observer = new MutationObserver(() => {
      if (fitAgentView(document)) observer.disconnect();
    });
    observer.observe(document.body, { childList: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
