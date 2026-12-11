"use client";

import { useProState } from "@/lib/pro";
import { BookUnlockLink } from "@/components/book/unlock-link";
import { ATLAS_CONTENTS } from "@/lib/atlas-data";
import { LinkButton } from "@/components/ui";
import { PdfDownload } from "@/components/book/pdf-download";
import { LIBRARY_LINE } from "@/lib/pro-inventory";

/** Start reading if subscribed, otherwise sample the free chapter. */
export function AtlasCta() {
  const pro = useProState();
  const first = ATLAS_CONTENTS[0];

  if (pro.active && first) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <LinkButton href={`/atlas/${first.slug}`} size="md">
          Start reading
        </LinkButton>
        <PdfDownload book="atlas" filename="the-voice-atlas.pdf" />
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {first && (
        <LinkButton href={`/atlas/${first.slug}`} size="md">
          Read a free chapter
        </LinkButton>
      )}
      <BookUnlockLink variant="outline" />
      <span className="text-xs text-dim">
        First {ATLAS_CONTENTS.filter((c) => c.free).length} chapters free. Every Pro plan includes {LIBRARY_LINE}.
      </span>
    </div>
  );
}
