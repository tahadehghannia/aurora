"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Check, Sparkles, Star, TagX, Undo2, UserX } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { fetchJson } from "@/lib/api/client";
import { DURATION, EASE_OUT } from "@/components/motion/tokens";
import type { WhyThis } from "@/lib/recommendations/why-this";
import type { RatedEvidence } from "@/lib/detail/detail-model";
import type { ContentCard } from "@/types/content";

interface WhyRecommendedProps {
  whyThis: WhyThis;
  card: Pick<ContentCard, "id" | "kind" | "moods" | "genres" | "creator" | "artistId">;
  /** The user's own related, highly-rated titles. */
  evidence?: RatedEvidence[];
  /** The user's strong moods and genres that this title shares. */
  traits?: string[];
  /** True when Aurora recommended this and the user followed that here. */
  recommended?: boolean;
}

/**
 * Why Aurora thinks this fits. The headline is always visible; "Why this?"
 * opens the receipts: titles the user actually rated, the preferences this
 * shares with them, and the engine's checklist. Every line comes from the
 * user's data. The model may reword the headline, never the evidence.
 */
export function WhyRecommended({ whyThis, card, evidence = [], traits = [], recommended = false }: WhyRecommendedProps) {
  const reduced = useReducedMotion();
  // Arriving from a recommendation keeps its reason in view.
  const [open, setOpen] = useState(recommended);
  const [busy, setBusy] = useState(false);
  const [markedUseful, setMarkedUseful] = useState(false);
  const [lastFeedbackId, setLastFeedbackId] = useState<string | null>(null);
  const { headline, reasons } = whyThis;

  if (!headline && reasons.length === 0) return null;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const markUseful = () =>
    run(async () => {
      const result = await fetchJson<{ feedbackId: string; message: string }>("/api/taste/useful", {
        method: "POST",
        body: JSON.stringify({ kind: card.kind, contentId: card.id }),
      });
      setLastFeedbackId(result.feedbackId);
      setMarkedUseful(true);
      toast.success(result.message);
    });

  const undo = () =>
    run(async () => {
      if (!lastFeedbackId) return;
      await fetchJson("/api/taste/undo", { method: "POST", body: JSON.stringify({ feedbackId: lastFeedbackId }) });
      setLastFeedbackId(null);
      setMarkedUseful(false);
      toast.success("Undone.");
    });

  const topGenre = card.genres?.[0];
  const hideGenre = () =>
    run(async () => {
      if (!topGenre) return;
      await fetchJson("/api/taste/mute", { method: "POST", body: JSON.stringify({ type: "genre", value: topGenre, muted: true }) });
      toast.success(`Aurora will stop suggesting ${topGenre.toLowerCase()}.`);
    });

  const creatorKey = card.creator ? `director:${card.creator}` : card.artistId ? `artist:${card.artistId}` : null;
  const hideCreator = () =>
    run(async () => {
      if (!creatorKey) return;
      await fetchJson("/api/taste/mute", { method: "POST", body: JSON.stringify({ type: "creator", value: creatorKey, muted: true }) });
      toast.success(`Aurora will stop suggesting ${card.creator ?? "this artist"}.`);
    });

  return (
    <div className="max-w-2xl border-l-2 border-brand/70 pl-4">
      <p className="text-caption font-medium text-muted-foreground">
        {recommended ? "Why Aurora recommended this" : "Why this might fit you"}
      </p>
      {headline && <p className="mt-1 text-body-md text-foreground">{headline}</p>}

      {reasons.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="why-this-evidence"
            className="mt-2 inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-brand transition-colors hover:text-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Why this?
            <ChevronDown size={14} aria-hidden className={cn("transition-transform duration-300", open && "rotate-180")} />
          </button>

          <AnimatePresence initial={false}>
            {open && (
              <motion.div
                id="why-this-evidence"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: reduced ? 0 : DURATION.content, ease: EASE_OUT }}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-4 pt-4">
                  {evidence.length > 0 && (
                    <div>
                      <p className="text-caption font-medium text-muted-foreground">You rated</p>
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {evidence.map((item) => (
                          <li key={item.href} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-body-sm">
                            <Link href={item.href} className="font-medium text-foreground hover:underline">
                              {item.title}
                            </Link>
                            <Stars score={item.score} />
                            <span className="text-caption text-muted-foreground">{item.shared}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {traits.length > 0 && (
                    <div>
                      <p className="text-caption font-medium text-muted-foreground">Your taste leans toward</p>
                      <p className="mt-1 text-body-sm text-foreground">{traits.join(", ")}</p>
                    </div>
                  )}

                  <ul className="flex flex-col gap-1.5">
                    {reasons.map((reason) => (
                      <li key={reason.text} className="flex items-start gap-2 text-body-sm text-muted-foreground">
                        <Check size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                        {reason.discoveryHref ? (
                          <Link href={reason.discoveryHref} className="hover:text-foreground">
                            {reason.text}
                          </Link>
                        ) : (
                          <span className={cn(reason.confidence === "low" && "italic")}>{reason.text}</span>
                        )}
                      </li>
                    ))}
                  </ul>

                  <p className="text-body-sm text-foreground/90">That&apos;s why Aurora thinks this may fit your taste.</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-caption text-muted-foreground">
                    {markedUseful ? (
                      <span className="inline-flex items-center gap-1 text-success">
                        <Check size={12} aria-hidden />
                        Thanks
                      </span>
                    ) : (
                      <button type="button" disabled={busy} onClick={markUseful} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50">
                        <Sparkles size={12} aria-hidden />
                        This was useful
                      </button>
                    )}
                    {lastFeedbackId && (
                      <button type="button" disabled={busy} onClick={undo} className="inline-flex items-center gap-1 font-medium text-brand disabled:opacity-50">
                        <Undo2 size={12} aria-hidden />
                        Undo
                      </button>
                    )}
                    {creatorKey && (
                      <button type="button" disabled={busy} onClick={hideCreator} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50">
                        <UserX size={12} aria-hidden />
                        Hide {card.creator ?? "this artist"}
                      </button>
                    )}
                    {topGenre && (
                      <button type="button" disabled={busy} onClick={hideGenre} className="inline-flex items-center gap-1 hover:text-foreground disabled:opacity-50">
                        <TagX size={12} aria-hidden />
                        Hide {topGenre.toLowerCase()}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </div>
  );
}

/** Read-only stars. Deliberately not buttons, so they never look like a rating control. */
function Stars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={12}
          aria-hidden
          className={score >= n - 0.25 ? "fill-rating text-rating" : "fill-transparent text-muted-foreground/40"}
        />
      ))}
    </span>
  );
}
