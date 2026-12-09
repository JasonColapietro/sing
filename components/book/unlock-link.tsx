"use client";

import type { ComponentProps } from "react";
import { ASK_READ_EVERY_CHAPTER, ASK_UNLOCK_LIBRARY, PRO_BUY_HREF, ProAskLabel } from "@/components/pro/ui";
import { LinkButton } from "@/components/ui";

/**
 * The books' buy link. It names what the reader was stopped at: a chapter
 * gate and a free chapter's end card sell reading every chapter (the body
 * line beside each already says the five PDFs are theirs to keep), and
 * `library` names the PDFs, for a page where the library itself is the
 * subject. Priced by ProAskLabel: the monthly entry while its signups are
 * open, reserved in place so the prerendered button does not move.
 */
export function BookUnlockLink({
  sells = "chapters",
  ...props
}: Pick<ComponentProps<typeof LinkButton>, "size" | "variant"> & {
  sells?: "chapters" | "library";
}) {
  return (
    <LinkButton href={PRO_BUY_HREF} {...props}>
      <ProAskLabel ask={sells === "library" ? ASK_UNLOCK_LIBRARY : ASK_READ_EVERY_CHAPTER} />
    </LinkButton>
  );
}
