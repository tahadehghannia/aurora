"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bookmark, Check, ChevronRight, Eye, Headphones, MoreHorizontal, Share2, ThumbsDown, ThumbsUp, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { fetchJson } from "@/lib/api/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { StarRating } from "@/components/content/star-rating";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AddToCollectionDialog } from "@/components/collections/add-to-collection-dialog";
import { AddToPlaylistDialog } from "@/components/playlists/add-to-playlist-dialog";
import { useToggleSave } from "@/hooks/use-library";
import { useRateContent } from "@/hooks/use-ratings";
import { useMarkActivity } from "@/hooks/use-activity";
import { DURATION, EASE_OUT } from "@/components/motion/tokens";
import { setRatingFor } from "@/components/detail/rating-store";
import type { ContentKind } from "@/types/content";

/**
 * The one thing this page most wants you to do. Aurora has no player, so
 * there is never a "Watch" or "Play" button that goes nowhere: each primary
 * action is something that actually happens.
 */
export type PrimaryAction =
  | { type: "save" }
  | { type: "link"; href: string; label: string; detail?: string }
  | { type: "mark" }
  | { type: "playlist"; songId: string };

interface ContentActionsProps {
  kind: ContentKind;
  contentId: string;
  title: string;
  primary: PrimaryAction;
  initialSaved: boolean;
  initialUserScore: number;
  /** Already watched/listened, e.g. an episode in the user's history. */
  initialMarked?: boolean;
  /** The title's strongest mood, for "More like this". */
  topMood?: string | null;
}

const WATCHABLE: ContentKind[] = ["movie", "tv_show", "episode"];
const LISTENABLE: ContentKind[] = ["album", "song"];

const pill = "h-11 rounded-full px-5 text-body-sm font-medium transition-[background-color,transform,border-color] duration-200 active:scale-[0.97]";

export function ContentActions({
  kind,
  contentId,
  title,
  primary,
  initialSaved,
  initialUserScore,
  initialMarked = false,
  topMood,
}: ContentActionsProps) {
  const reduced = useReducedMotion();
  const [saved, setSaved] = useState(initialSaved);
  const [score, setScore] = useState(initialUserScore);
  const [marked, setMarked] = useState(initialMarked);
  const [ratedNow, setRatedNow] = useState(false);
  const [feedback, setFeedback] = useState<"more" | "less" | "hidden" | null>(null);

  const toggleSave = useToggleSave();
  const rate = useRateContent();
  const markActivity = useMarkActivity();

  const primaryRef = useRef<HTMLDivElement>(null);
  const [primaryOffscreen, setPrimaryOffscreen] = useState(false);

  // The mobile action bar appears only once the real primary action has
  // scrolled out of view, so it's never on screen twice.
  useEffect(() => {
    const el = primaryRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setPrimaryOffscreen(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const watchable = WATCHABLE.includes(kind);
  const listenable = LISTENABLE.includes(kind);

  const onSave = () => {
    const wasSaved = saved;
    setSaved(!wasSaved);
    toggleSave.mutate({ kind, contentId, saved: wasSaved }, { onError: () => setSaved(wasSaved) });
  };

  const onMark = () => {
    if (marked) return;
    setMarked(true);
    markActivity.mutate({ kind, contentId }, { onError: () => setMarked(false) });
  };

  const onRate = (value: number) => {
    const previous = score;
    setScore(value);
    setRatingFor(contentId, value);
    setRatedNow(true);
    rate.mutate(
      { kind, contentId, score: value },
      {
        onError: () => {
          setScore(previous);
          setRatingFor(contentId, previous);
        },
      }
    );
  };

  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        /* the user closed the share sheet */
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    toast.success("Link copied.");
  };

  const sendFeedback = async (type: "more" | "less" | "hidden") => {
    try {
      if (type === "more" && topMood) {
        await fetchJson("/api/taste/mood-feedback", { method: "POST", body: JSON.stringify({ mood: topMood, action: "more" }) });
        toast.success(`Aurora will lean further into ${topMood.toLowerCase()}.`);
      } else if (type === "less") {
        const result = await fetchJson<{ message: string }>("/api/taste/less-like-this", {
          method: "POST",
          body: JSON.stringify({ kind, contentId }),
        });
        toast.success(result.message);
      } else if (type === "hidden") {
        await fetchJson("/api/taste/dismiss", { method: "POST", body: JSON.stringify({ kind, contentId }) });
        toast.success("Got it. Aurora won't recommend this to you again.");
      }
      setFeedback(type);
    } catch {
      toast.error("Couldn't save that. Try again.");
    }
  };

  const saveIcon = (
    <motion.span
      key={saved ? "on" : "off"}
      initial={reduced ? false : { scale: 0.5 }}
      animate={{ scale: 1 }}
      transition={{ duration: DURATION.micro, ease: EASE_OUT }}
      className="inline-flex"
    >
      <Bookmark size={16} aria-hidden className={cn(saved && "fill-current")} />
    </motion.span>
  );

  const saveButton = (asPrimary: boolean) => (
    <Button
      variant={asPrimary && !saved ? "default" : "outline"}
      onClick={onSave}
      disabled={toggleSave.isPending}
      aria-pressed={saved}
      className={cn(pill, saved && "border-brand/60 text-brand hover:text-brand", !asPrimary && "px-4")}
    >
      {saveIcon}
      {saved ? "Saved" : "Save"}
    </Button>
  );

  const markLabel = watchable ? (marked ? "Watched" : "Mark watched") : marked ? "Listened" : "Mark listened";

  const primaryNode = (() => {
    switch (primary.type) {
      case "save":
        return saveButton(true);
      case "mark":
        return (
          <Button onClick={onMark} disabled={marked || markActivity.isPending} className={cn(pill, marked && "bg-secondary text-foreground")}>
            {marked ? <Check size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
            {markLabel}
          </Button>
        );
      case "link":
        return (
          // A real link, styled as the primary button: it navigates, so it must
          // be announced as a link, not a button.
          <Link href={primary.href} className={cn(buttonVariants(), pill, "group/primary")}>
            {primary.label}
            {primary.detail && <span className="font-normal text-primary-foreground/75">{primary.detail}</span>}
            <ChevronRight size={16} aria-hidden className="transition-transform duration-300 motion-safe:group-hover/primary:translate-x-0.5" />
          </Link>
        );
      case "playlist":
        return <AddToPlaylistDialog songId={primary.songId} triggerVariant="default" triggerClassName={pill} />;
    }
  })();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div ref={primaryRef}>{primaryNode}</div>
        {primary.type !== "save" && saveButton(false)}
        <AddToCollectionDialog kind={kind} contentId={contentId} triggerClassName={cn(pill, "px-4")} />

        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon" aria-label="More actions" className="size-11 rounded-full" />}
          >
            <MoreHorizontal size={18} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {(watchable || listenable) && primary.type !== "mark" && (
              <DropdownMenuItem onClick={onMark} disabled={marked}>
                {watchable ? <Eye size={15} aria-hidden /> : <Headphones size={15} aria-hidden />}
                {markLabel}
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={share}>
              <Share2 size={15} aria-hidden />
              Share
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {topMood && (
              <DropdownMenuItem onClick={() => sendFeedback("more")} disabled={feedback !== null}>
                <ThumbsUp size={15} aria-hidden />
                More like this
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => sendFeedback("less")} disabled={feedback !== null}>
              <ThumbsDown size={15} aria-hidden />
              Less like this
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => sendFeedback("hidden")} disabled={feedback !== null}>
              <EyeOff size={15} aria-hidden />
              Not for me
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Rating: one tap, with the result stated immediately. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {score === 0 && <span className="text-body-sm text-muted-foreground">Rate it</span>}
        <motion.div
          key={score}
          initial={reduced || score === 0 ? false : { scale: 0.94 }}
          animate={{ scale: 1 }}
          transition={{ duration: DURATION.micro, ease: EASE_OUT }}
        >
          <StarRating value={score} onChange={onRate} />
        </motion.div>
        <AnimatePresence initial={false}>
          {score > 0 && (
            <motion.span
              initial={{ opacity: 0, x: reduced ? 0 : -4 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="text-body-sm text-muted-foreground"
            >
              Your rating: {score.toFixed(1)}
              {ratedNow && <span className="text-muted-foreground/80"> · Aurora will use this to tune what it suggests.</span>}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      {/* Mobile: the primary action stays one tap away after scrolling. */}
      <AnimatePresence>
        {primaryOffscreen && primary.type !== "playlist" && (
          <motion.div
            initial={{ y: reduced ? 0 : 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduced ? 0 : 24, opacity: 0 }}
            transition={{ duration: DURATION.hover, ease: EASE_OUT }}
            className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-2xl border border-border bg-background/95 p-2 pl-4 shadow-lg backdrop-blur-md md:hidden"
          >
            <p className="min-w-0 flex-1 truncate text-body-sm font-medium text-foreground">{title}</p>
            {primary.type === "link" ? (
              <Link
                href={primary.href}
                className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-primary px-4 text-body-sm font-medium text-primary-foreground active:scale-[0.97]"
              >
                {primary.label}
                <ChevronRight size={15} aria-hidden />
              </Link>
            ) : primary.type === "mark" ? (
              <button
                type="button"
                onClick={onMark}
                disabled={marked}
                aria-label={`${markLabel}: ${title}`}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-body-sm font-medium text-primary-foreground disabled:bg-secondary disabled:text-foreground active:scale-[0.97]"
              >
                {marked ? <Check size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
                {markLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={onSave}
                aria-pressed={saved}
                aria-label={`${saved ? "Saved" : "Save"}: ${title}`}
                className={cn(
                  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-body-sm font-medium active:scale-[0.97]",
                  saved ? "border border-brand/60 text-brand" : "bg-primary text-primary-foreground"
                )}
              >
                {saveIcon}
                {saved ? "Saved" : "Save"}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
