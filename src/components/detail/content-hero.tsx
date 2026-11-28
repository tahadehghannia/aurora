"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Artwork } from "@/components/detail/artwork";
import { DISTANCE, DURATION, EASE_OUT, STAGGER } from "@/components/motion/tokens";
import type { ContentKind } from "@/types/content";

export type HeroVariant = "cinematic" | "music" | "artist";

interface ContentHeroProps {
  kind: ContentKind;
  /**
   * cinematic: backdrop-led, for movies, series and episodes.
   * music: the cover is the image, on a field of its own colour.
   * artist: a portrait, centred on the person rather than a product.
   */
  variant: HeroVariant;
  backdropUrl?: string | null;
  artworkUrl?: string | null;
  /** Omit for episodes, where the still is the whole picture. */
  showArtwork?: boolean;
  /** Context above the title: why the user is here, or what kind of thing this is. */
  eyebrow?: React.ReactNode;
  title: string;
  /** Who made it, or what it belongs to, usually linked. */
  byline?: React.ReactNode;
  meta: string[];
  rating?: { value: number; count: number } | null;
  moods?: string[];
  actions: React.ReactNode;
  /** "Why Aurora recommends this", when there's a real reason. */
  why?: React.ReactNode;
}

/**
 * The first viewport of every detail page: what it is, whether it might fit,
 * and what to do. Media differ in how they lead (a backdrop, a cover, a face)
 * but the reading order is always the same.
 *
 * Entrance: the backdrop settles in first, then the artwork is revealed, then
 * the title, facts and actions follow in sequence.
 */
export function ContentHero({
  kind,
  variant,
  backdropUrl,
  artworkUrl,
  showArtwork = true,
  eyebrow,
  title,
  byline,
  meta,
  rating,
  moods = [],
  actions,
  why,
}: ContentHeroProps) {
  const reduced = useReducedMotion();
  const cinematic = variant === "cinematic";
  const field = backdropUrl ?? artworkUrl;

  const item: Variants = {
    hidden: { opacity: 0, y: reduced ? 0 : DISTANCE.content },
    shown: { opacity: 1, y: 0, transition: { duration: DURATION.content, ease: EASE_OUT } },
  };

  return (
    <section aria-labelledby="content-title" className="group/hero relative isolate overflow-x-clip">
      {/* Backdrop. Cinematic heroes use the real still; music and artists get a
          soft field of the artwork's own colour instead of a fake scene. */}
      {field && (
        <motion.div
          aria-hidden
          className={cn("absolute inset-x-0 top-0 -z-10", cinematic ? "h-[22rem] sm:h-[34rem] lg:h-[40rem]" : "h-full")}
          initial={{ opacity: 0, scale: reduced ? 1 : 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DURATION.identity * 1.2, ease: EASE_OUT }}
        >
          <Image
            src={field}
            alt=""
            fill
            priority
            sizes="100vw"
            className={cn(
              "object-cover",
              cinematic ? "object-[center_25%] opacity-70 dark:opacity-60" : "scale-125 opacity-40 blur-3xl saturate-150 dark:opacity-35"
            )}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/5" />
          {cinematic && <div className="absolute inset-0 bg-gradient-to-r from-background/85 via-background/30 to-transparent" />}
        </motion.div>
      )}

      <div
        className={cn(
          "flex flex-col gap-6 px-4 sm:px-8",
          cinematic ? "pt-44 sm:pt-72 lg:pt-80" : "pt-10 sm:pt-14",
          // Artwork aligns with the top of the title block, so an opened "Why this?"
          // grows downward instead of pushing the artwork out of view.
          variant === "artist" ? "items-center text-center sm:flex-row sm:items-start sm:text-left" : "sm:flex-row sm:items-start",
          "sm:gap-8 lg:gap-10"
        )}
      >
        {showArtwork && (
          <motion.div
            className={cn(
              "shrink-0",
              variant === "artist" && "mx-auto sm:mx-0",
              // On phones the poster sits beside the title rather than above it.
              variant === "cinematic" && "hidden sm:block"
            )}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: DISTANCE.content, clipPath: "inset(8% 8% 8% 8% round 12px)" }}
            animate={{ opacity: 1, y: 0, clipPath: "inset(0% 0% 0% 0% round 12px)" }}
            transition={{ duration: DURATION.reveal, delay: reduced ? 0 : 0.15, ease: EASE_OUT }}
          >
            <Artwork
              src={artworkUrl}
              alt={title}
              kind={kind}
              priority
              sizes={variant === "cinematic" ? "(min-width: 1024px) 240px, 176px" : "(min-width: 1024px) 288px, 224px"}
              className={cn(
                "shadow-[0_30px_70px_-25px_rgba(0,0,0,0.75)] ring-1 ring-black/5 transition-transform duration-700 ease-out dark:ring-white/10 motion-safe:group-hover/hero:-translate-y-1",
                variant === "cinematic" && "aspect-[2/3] w-44 rounded-xl lg:w-60",
                variant === "music" && "aspect-square w-56 rounded-xl sm:w-60 lg:w-72",
                variant === "artist" && "aspect-square w-44 rounded-full sm:w-52 lg:w-60"
              )}
              imageClassName="transition-transform duration-700 ease-out motion-safe:group-hover/hero:scale-[1.02]"
            />
          </motion.div>
        )}

        <motion.div
          className="flex min-w-0 max-w-3xl flex-1 flex-col gap-4"
          initial="hidden"
          animate="shown"
          variants={{ shown: { transition: { staggerChildren: STAGGER.content, delayChildren: reduced ? 0 : 0.3 } } }}
        >
          <div className={cn("flex gap-4", variant === "artist" && "justify-center sm:justify-start")}>
            {/* Poster beside the title on phones, cinematic only. */}
            {showArtwork && cinematic && (
              <motion.div variants={item} className="shrink-0 sm:hidden">
                <Artwork
                  src={artworkUrl}
                  alt={title}
                  kind={kind}
                  sizes="96px"
                  className="aspect-[2/3] w-24 rounded-lg shadow-lg ring-1 ring-white/10"
                />
              </motion.div>
            )}
            <div className="flex min-w-0 flex-col justify-end gap-2">
              {eyebrow && (
                <motion.div variants={item} className="text-body-sm font-medium text-brand">
                  {eyebrow}
                </motion.div>
              )}
              <motion.h1
                variants={item}
                id="content-title"
                className={cn(
                  "text-balance font-semibold leading-[1.05] tracking-tight text-foreground",
                  title.length > 28 ? "text-h4 sm:text-h2" : "text-h3 sm:text-h1 lg:text-display-l"
                )}
              >
                {title}
              </motion.h1>
              {byline && (
                <motion.div variants={item} className="text-body-lg text-muted-foreground">
                  {byline}
                </motion.div>
              )}
            </div>
          </div>

          <motion.div
            variants={item}
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted-foreground",
              variant === "artist" && "justify-center sm:justify-start"
            )}
          >
            {meta.length > 0 && <span>{meta.join(" · ")}</span>}
            {rating && rating.value > 0 && (
              <span className="inline-flex items-center gap-1">
                <Star size={14} className="fill-rating text-rating" aria-hidden />
                <span className="font-medium text-foreground">{rating.value.toFixed(1)}</span>
                <span>
                  from {rating.count.toLocaleString()} {rating.count === 1 ? "rating" : "ratings"}
                </span>
              </span>
            )}
          </motion.div>

          {moods.length > 0 && (
            <motion.ul
              variants={item}
              aria-label="Moods"
              className={cn("flex flex-wrap gap-1.5", variant === "artist" && "justify-center sm:justify-start")}
            >
              {moods.slice(0, 4).map((mood) => (
                <li key={mood}>
                  <Link
                    href={`/discover?mood=${encodeURIComponent(mood)}`}
                    className="inline-flex h-7 items-center rounded-full border border-border bg-background/40 px-3 text-caption text-foreground/85 backdrop-blur-sm transition-colors duration-300 hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {mood}
                  </Link>
                </li>
              ))}
            </motion.ul>
          )}

          <motion.div variants={item}>{actions}</motion.div>
          {why && <motion.div variants={item}>{why}</motion.div>}
        </motion.div>
      </div>
    </section>
  );
}
