"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

/** Shown when a detail page fails to load (catalogue or database error). Retry re-renders the segment. */
export function DetailError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[detail] render failed:", error.message);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <AlertTriangle size={32} strokeWidth={1.5} className="text-error" aria-hidden />
      <div className="space-y-1">
        <h1 className="text-h5 font-semibold text-foreground">This page couldn&apos;t load</h1>
        <p className="max-w-sm text-body-sm text-muted-foreground">
          Something went wrong fetching it. It&apos;s usually temporary.
        </p>
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-body-sm font-medium text-primary-foreground hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Try again
        </button>
        <Link href="/home" className="inline-flex h-10 items-center rounded-full border border-border px-5 text-body-sm font-medium text-foreground hover:bg-muted">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
