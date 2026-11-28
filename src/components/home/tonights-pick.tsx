"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { Bookmark, Shuffle, EyeOff, ChevronDown, Check, Undo2, Star, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { fetchJson } from "@/lib/api/client";
import { buttonVariants } from "@/components/ui/button";
import { DISTANCE, DURATION, EASE_IN, EASE_OUT, STAGGER } from "@/components/motion/tokens";
import { CONTENT_ROUTE, type ContentKind } from "@/types/content";
import type { OnePick } from "@/lib/recommendations/one-pick";
import { setCurrentPick } from "@/components/home/pick-store";

const KIND_LABEL: Partial<Record<ContentKind, string>> = {
  movie: "Movie",
  tv_show: "Series",
  album: "Album",
  song: "Song",
  artist: "Artist",
};

type Busy = "another" | "save" | "not-for-me" | "undo" | null;

interface TonightsPickProps {
  initialPick: OnePick;
  /** "Tonight's pick" for users Aurora knows; softer wording for early users. */
  label?: string;
}

/**
 * One pick, not a wall of options.
 *
 * The stage stays put while its contents change: "Try another" and "Not for
 * me" swap the artwork, title, metadata and reason in sequence inside the same
 * frame, so it reads as the recommendation changing, not the page reloading.
 * Everything shown comes from the personalization pipeline; nothing here is
 * decorative copy.
 */
export function TonightsPick({ initialPick, label = "Tonight's pick" }: TonightsPickProps) {
  const reduced = useReducedMotion();
  const [pick, setPick] = useState(initialPick);
  const [busy, setBusy] = useState<Busy>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [lastFeedbackId, setLastFeedbackId] = useState<string | null>(null);

  const { card, reasons, moodContext, likedAnchors, aiReason } = pick;

  useEffect(() => {
    setCurrentPick(`${card.kind}:${card.id}`);
  }, [card.kind, card.id]);
  useEffect(() => () => setCurrentPick(null), []);
  const href = `/${CONTENT_ROUTE[card.kind]}/${card.slug}?from=pick`;
  const lead = aiReason ?? reasons[0]?.text ?? null;
  const genres = (card.genres ?? []).slice(0, 2);
  const meta = [card.year, KIND_LABEL[card.kind], genres.join(", ") || null].filter(Boolean);

  const loadAnother = async (shownKeys: string[]) => {
    const next = await fetchJson<OnePick | null>(
      `/api/recommendations/one-pick?exclude=${encodeURIComponent(shownKeys.join(","))}`
    );
    if (!next) {
      toast("That's everything Aurora would confidently suggest right now.");
      return;
    }
    setPick(next);
    setShowWhy(false);
    setSaved(false);
  };

  const tryAnother = async () => {
    setBusy("another");
    try {
      await loadAnother(pick.shownKeys);
      setLastFeedbackId(null);
    } catch {
      toast.error("Couldn't load another pick. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const toggleSave = async () => {
    setBusy("save");
    const wasSaved = saved;
    setSaved(!wasSaved); // Feedback is immediate; rolled back if the request fails.
    try {
      await fetchJson("/api/library", {
        method: wasSaved ? "DELETE" : "POST",
        body: JSON.stringify({ kind: card.kind, contentId: card.id }),
      });
      toast.success(wasSaved ? "Removed from your library." : "Saved to your library.");
    } catch {
      setSaved(wasSaved);
      toast.error("Couldn't update your library. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const notForMe = async () => {
    setBusy("not-for-me");
    try {
      const result = await fetchJson<{ feedbackId: string; message: string }>("/api/taste/dismiss", {
        method: "POST",
        body: JSON.stringify({ kind: card.kind, contentId: card.id }),
      });
      toast.success(result.message);
      await loadAnother(pick.shownKeys);
      setLastFeedbackId(result.feedbackId);
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const undo = async () => {
    if (!lastFeedbackId) return;
    setBusy("undo");
    try {
      await fetchJson("/api/taste/undo", { method: "POST", body: JSON.stringify({ feedbackId: lastFeedbackId }) });
      setLastFeedbackId(null);
      toast.success("Undone. That title is back in your recommendations.");
    } catch {
      toast.error("Couldn't undo that. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const swapping = busy === "another" || busy === "not-for-me";

  const text: Variants = {
    hidden: { opacity: 0, y: reduced ? 0 : DISTANCE.content },
    shown: {
      opacity: 1,
      y: 0,
      transition: { duration: DURATION.content, ease: EASE_OUT },
    },
  };

  return (
    <section
      aria-labelledby="tonights-pick-title"
      aria-busy={swapping}
      className="group/pick relative isolate overflow-hidden rounded-2xl bg-neutral-950 text-neutral-50 ring-1 ring-white/[0.06]"
    >
      {/* Backdrop: the same artwork, blurred and drifting very slowly. It
          crossfades on change, so the room's light shifts with the pick. */}
      <AnimatePresence initial={!reduced}>
        <motion.div
          key={`backdrop-${card.kind}-${card.id}`}
          aria-hidden
          className="absolute inset-0 -z-10"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.identity, ease: EASE_OUT }}
        >
          {/* Colour wash across the whole frame. */}
          <div className="absolute -inset-[12%]">
            <Image src={card.imageUrl} alt="" fill sizes="40vw" className="object-cover opacity-40 blur-3xl saturate-[1.2]" />
          </div>
          {/* The artwork as a film still on the far side, softened and
              fading into the dark so the copy side stays calm and legible. */}
          <div className="absolute inset-y-0 right-0 w-full overflow-hidden [mask-image:linear-gradient(to_left,black_35%,transparent_95%)] md:w-[62%]">
            <div className="home-drift absolute -inset-[6%]">
              <Image src={card.imageUrl} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover object-center opacity-45 blur-[3px] saturate-[1.1]" />
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-neutral-950/90 via-neutral-950/55 to-neutral-950/10" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-neutral-950/80 via-neutral-950/10 to-neutral-950/30" />
      {/* On phones the copy sits over the still, so it gets an even scrim. */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-neutral-950/50 md:hidden" />

      <div className="grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-5 p-4 sm:grid-cols-[9.5rem_1fr] sm:gap-x-6 sm:p-6 lg:grid-cols-[13rem_1fr] lg:gap-x-10 lg:p-8">
        {/* Artwork: revealed from a soft crop, then settles. Hover adds depth. */}
        <div className="row-span-1 lg:row-span-2">
          <AnimatePresence mode="wait" initial={!reduced}>
            <motion.div
              key={`poster-${card.kind}-${card.id}`}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.04, clipPath: "inset(6% 6% 6% 6% round 12px)" }}
              animate={{ opacity: 1, scale: 1, clipPath: "inset(0% 0% 0% 0% round 12px)" }}
              exit={{ opacity: 0, scale: reduced ? 1 : 0.98, transition: { duration: DURATION.exit, ease: EASE_IN } }}
              transition={{ duration: DURATION.reveal, ease: EASE_OUT }}
            >
              <Link
                href={href}
                transitionTypes={["home-leave"]}
                tabIndex={-1}
                aria-hidden
                className={cn(
                  "relative block aspect-[2/3] overflow-hidden rounded-xl bg-neutral-900 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10 transition-[transform,opacity] duration-500 ease-out motion-safe:group-hover/pick:-translate-y-1",
                  swapping && "opacity-60"
                )}
              >
                <Image
                  src={card.imageUrl}
                  alt=""
                  fill
                  priority
                  sizes="(min-width: 1024px) 208px, (min-width: 640px) 152px, 104px"
                  className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover/pick:scale-[1.03]"
                />
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Title block: label, title, metadata, reason arrive in sequence. */}
        <div className="min-w-0 self-end lg:self-auto lg:pt-2">
          <AnimatePresence mode="wait" initial={!reduced}>
            <motion.div
              key={`copy-${card.kind}-${card.id}`}
              initial="hidden"
              animate="shown"
              exit={{ opacity: 0, y: reduced ? 0 : -DISTANCE.micro, transition: { duration: DURATION.exit, ease: EASE_IN } }}
              variants={{ shown: { transition: { staggerChildren: STAGGER.content, delayChildren: reduced ? 0 : 0.12 } } }}
              className="flex flex-col gap-2 sm:gap-3"
            >
              <motion.p variants={text} className="text-caption font-medium uppercase tracking-[0.14em] text-cinematic-300">
                {label}
              </motion.p>
              <motion.h2
                variants={text}
                id="tonights-pick-title"
                className="text-balance text-h5 font-semibold leading-tight tracking-tight sm:text-h3 lg:text-h2"
              >
                <Link
                  href={href}
                  transitionTypes={["home-leave"]}
                  className="rounded-sm decoration-1 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinematic-400"
                >
                  {card.title}
                </Link>
              </motion.h2>
              <motion.p variants={text} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-neutral-300">
                {card.subtitle && card.kind !== "movie" && card.kind !== "tv_show" && <span>{card.subtitle}</span>}
                {meta.length > 0 && <span>{meta.join(" · ")}</span>}
                {typeof card.rating === "number" && card.rating > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star size={13} className="fill-rating text-rating" aria-hidden />
                    <span className="sr-only">Community rating</span>
                    {card.rating.toFixed(1)}
                  </span>
                )}
              </motion.p>
              {lead && (
                <motion.p
                  variants={text}
                  className="hidden max-w-2xl text-body-lg text-neutral-200 transition-colors duration-300 group-hover/pick:text-neutral-50 sm:block"
                >
                  {lead}
                </motion.p>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* On phones the reason spans the full card width under the artwork. */}
        <div className="col-span-2 flex min-w-0 flex-col gap-4 lg:col-span-1 lg:col-start-2">
          {lead && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={`lead-${card.id}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: DURATION.content, delay: 0.2 } }}
                exit={{ opacity: 0, transition: { duration: DURATION.exit } }}
                className="text-body-md text-neutral-200 sm:hidden"
              >
                {lead}
              </motion.p>
            </AnimatePresence>
          )}

          {(likedAnchors.length > 0 || moodContext) && (
            <p className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-neutral-400">
              {likedAnchors.length > 0 && <span>You rated {likedAnchors.join(" and ")} highly</span>}
              {moodContext && (
                <span>
                  Your strongest mood: <span className="text-neutral-200">{moodContext.toLowerCase()}</span>
                </span>
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={href}
              transitionTypes={["home-leave"]}
              className={cn(buttonVariants({ size: "lg" }), "h-10 rounded-full px-5 text-body-sm transition-transform duration-200 active:scale-[0.97]")}
            >
              View details
              <ArrowUpRight size={16} aria-hidden />
            </Link>
            <PickAction
              label={saved ? "Saved" : "Save"}
              onClick={toggleSave}
              disabled={busy !== null}
              pressed={saved}
              icon={
                <motion.span
                  key={saved ? "saved" : "unsaved"}
                  initial={reduced ? false : { scale: 0.6 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: DURATION.micro, ease: EASE_OUT }}
                  className="inline-flex"
                >
                  <Bookmark size={16} className={cn(saved && "fill-current text-cinematic-300")} aria-hidden />
                </motion.span>
              }
            />
            <PickAction
              label="Try another"
              onClick={tryAnother}
              disabled={busy !== null}
              icon={<Shuffle size={16} className={cn(busy === "another" && "motion-safe:animate-pulse")} aria-hidden />}
            />
            <PickAction label="Not for me" onClick={notForMe} disabled={busy !== null} icon={<EyeOff size={16} aria-hidden />} />
            {lastFeedbackId && (
              <PickAction label="Undo" onClick={undo} disabled={busy !== null} icon={<Undo2 size={16} aria-hidden />} alwaysLabel />
            )}
          </div>

          {reasons.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowWhy((v) => !v)}
                aria-expanded={showWhy}
                aria-controls="tonights-pick-why"
                className="inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-neutral-300 transition-colors hover:text-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinematic-400"
              >
                Why this?
                <ChevronDown
                  size={14}
                  aria-hidden
                  className={cn("transition-transform duration-300", showWhy && "rotate-180")}
                />
              </button>
              <AnimatePresence initial={false}>
                {showWhy && (
                  <motion.ul
                    id="tonights-pick-why"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: reduced ? 0 : DURATION.content, ease: EASE_OUT }}
                    className="overflow-hidden"
                  >
                    <div className="flex flex-col gap-1.5 pt-3">
                      {reasons.map((reason) => (
                        <li key={reason.text} className="flex items-start gap-2 text-body-sm text-neutral-300">
                          <Check size={14} className="mt-0.5 shrink-0 text-cinematic-300" aria-hidden />
                          {reason.discoveryHref ? (
                            <Link href={reason.discoveryHref} className="hover:text-neutral-50 hover:underline">
                              {reason.text}
                            </Link>
                          ) : (
                            <span className={cn(reason.confidence === "low" && "italic")}>{reason.text}</span>
                          )}
                        </li>
                      ))}
                    </div>
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Indeterminate progress while a new pick is on its way. */}
      <AnimatePresence>
        {swapping && (
          <motion.div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-px overflow-hidden bg-white/5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="home-progress h-full w-1/3 bg-cinematic-400/80" />
          </motion.div>
        )}
      </AnimatePresence>
      <p className="sr-only" aria-live="polite">
        {swapping ? "Finding another pick" : `${label}: ${card.title}`}
      </p>
    </section>
  );
}

function PickAction({
  label,
  icon,
  onClick,
  disabled,
  pressed,
  alwaysLabel,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  pressed?: boolean;
  alwaysLabel?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={alwaysLabel ? undefined : label}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.06] text-body-sm font-medium text-neutral-100 transition-[background-color,transform,opacity] duration-200 hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinematic-400 active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50",
        alwaysLabel ? "px-4" : "w-10 sm:w-auto sm:px-4"
      )}
    >
      {icon}
      <span className={cn(!alwaysLabel && "hidden sm:inline")}>{label}</span>
    </button>
  );
}
