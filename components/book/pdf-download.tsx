"use client";

import { useState } from "react";
import { useProState } from "@/lib/pro";
import type workbooks from "@/lib/workbooks.json";

/**
 * Pro-only PDF download. Fetches /api/book/pdf (which re-checks the Stripe
 * billing record) and hands the bytes to the browser as a download — the PDFs
 * have no public URL.
 */
export function PdfDownload(props:
  | { book: "measured-voice" | "atlas"; filename: string; title?: string }
  | { workbook: (typeof workbooks)[number] }
) {
  const title = "workbook" in props ? props.workbook.title : props.title;
  const book = "book" in props ? props.book : props.workbook.slug;
  const filename = "filename" in props ? props.filename : `${book}.pdf`;
  const pro = useProState();
  const [state, setState] = useState<"idle" | "working" | "error">("idle");

  const download = async () => {
    if (!pro.subscriptionId && !pro.paymentIntentId) return;
    setState("working");
    try {
      const res = await fetch("/api/book/pdf", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          subscriptionId: pro.subscriptionId,
          paymentIntentId: pro.paymentIntentId,
          book,
        }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setState("idle");
    } catch {
      setState("error");
    }
  };

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        aria-label={title
          ? `${state === "working" ? "Preparing" : "Download"} the PDF of ${title}`
          : undefined}
        aria-busy={state === "working"}
        onClick={download}
        disabled={state === "working"}
        className="inline-flex items-center justify-center gap-2 rounded-full border border-line2 px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-violet hover:text-violet-ink disabled:opacity-60"
      >
        {state === "working" ? "Preparing…" : "Download the PDF"}
      </button>
      {/* An alert: otherwise a screen reader heard only "Preparing…" turn
          back into "Download the PDF". */}
      {state === "error" && (
        <span role="alert" className="text-xs text-rec">
          Couldn&apos;t start the download. Try again in a moment.
        </span>
      )}
    </span>
  );
}
