"use client";

import { Star } from "lucide-react";
import { useRatingFor } from "@/components/detail/rating-store";

/** The "You" cell of the Ratings section, live with whatever was just rated above. */
export function YourRating({ contentId, initial }: { contentId: string; initial: number }) {
  const score = useRatingFor(contentId, initial);
  if (score <= 0) {
    return <p className="mt-1 text-body-sm text-muted-foreground">Not rated yet. Your rating tunes what Aurora suggests.</p>;
  }
  return (
    <p className="mt-1 flex items-center gap-2 text-body-md text-foreground">
      <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${score} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} size={13} aria-hidden className={score >= n - 0.25 ? "fill-rating text-rating" : "fill-transparent text-muted-foreground/40"} />
        ))}
      </span>
      <span className="tabular-nums">{score.toFixed(1)}</span>
    </p>
  );
}
