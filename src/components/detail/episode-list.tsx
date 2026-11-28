"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Check, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { Artwork } from "@/components/detail/artwork";
import { DISTANCE, DURATION, EASE_IN, EASE_OUT } from "@/components/motion/tokens";
import { formatRuntime } from "@/lib/detail/detail-model";

export interface EpisodeRow {
  id: string;
  slug: string;
  title: string;
  overview: string;
  season: number;
  episodeNumber: number;
  runtimeMin: number | null;
  stillUrl: string | null;
  rating: number;
  watched: boolean;
}

/**
 * Episodes by season. The season that holds the user's next episode opens
 * first; watched episodes are marked, and the next one is called out.
 */
export function EpisodeList({
  episodes,
  nextId,
  currentId,
}: {
  episodes: EpisodeRow[];
  nextId?: string | null;
  /** On an episode page, the episode being viewed. */
  currentId?: string;
}) {
  const reduced = useReducedMotion();
  const seasons = [...new Set(episodes.map((e) => e.season))].sort((a, b) => a - b);
  const startSeason = episodes.find((e) => e.id === (currentId ?? nextId))?.season ?? seasons[0];
  const [season, setSeason] = useState(startSeason);
  const [direction, setDirection] = useState(1);
  const visible = episodes.filter((e) => e.season === season);

  const select = (next: number) => {
    setDirection(next >= season ? 1 : -1);
    setSeason(next);
  };

  return (
    <div className="flex flex-col gap-4">
      {seasons.length > 1 && (
        <LayoutGroup id="season-tabs">
          <div role="tablist" aria-label="Seasons" className="no-scrollbar flex gap-5 overflow-x-auto border-b border-border">
            {seasons.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={s === season}
                aria-controls="episode-panel"
                onClick={() => select(s)}
                className={cn(
                  "relative -mb-px shrink-0 pb-2.5 text-body-sm font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  s === season ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                Season {s}
                {s === season && (
                  <motion.span
                    layoutId="season-underline"
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand"
                    transition={reduced ? { duration: 0 } : { duration: DURATION.hover, ease: EASE_OUT }}
                  />
                )}
              </button>
            ))}
          </div>
        </LayoutGroup>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.ol
          key={season}
          id="episode-panel"
          role={seasons.length > 1 ? "tabpanel" : undefined}
          aria-label={`Season ${season} episodes`}
          className="flex flex-col"
          initial={{ opacity: 0, x: reduced ? 0 : direction * DISTANCE.reveal }}
          animate={{ opacity: 1, x: 0, transition: { duration: DURATION.content, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: DURATION.exit, ease: EASE_IN } }}
        >
          {visible.map((episode) => {
            const isNext = episode.id === nextId;
            const isCurrent = episode.id === currentId;
            return (
              <li key={episode.id}>
                <Link
                  href={`/episode/${episode.slug}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "group -mx-2 flex items-center gap-4 rounded-xl p-2 transition-colors duration-300 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    (isNext || isCurrent) && "bg-brand-subtle/60"
                  )}
                >
                  <Artwork
                    src={episode.stillUrl}
                    alt=""
                    kind="episode"
                    sizes="160px"
                    className="aspect-video w-28 shrink-0 rounded-lg sm:w-40"
                      imageClassName="transition-transform duration-700 ease-out motion-safe:group-hover:scale-105"
                    />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-body-sm font-medium text-foreground">
                      <span className="tabular-nums text-muted-foreground">{episode.episodeNumber}</span>
                      <span className="truncate">{episode.title}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-caption text-muted-foreground">{episode.overview}</p>
                    <p className="mt-1 flex items-center gap-3 text-caption text-muted-foreground">
                      {formatRuntime(episode.runtimeMin) && <span>{formatRuntime(episode.runtimeMin)}</span>}
                      {episode.rating > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Star size={11} className="fill-rating text-rating" aria-hidden />
                          {episode.rating.toFixed(1)}
                        </span>
                      )}
                      {isCurrent ? (
                        <span className="font-medium text-brand">Viewing now</span>
                      ) : (
                        isNext && <span className="font-medium text-brand">Up next</span>
                      )}
                    </p>
                  </div>
                  {episode.watched && (
                    <span className="flex shrink-0 items-center gap-1 text-caption text-muted-foreground">
                      <Check size={14} className="text-success" aria-hidden />
                      <span className="hidden sm:inline">Watched</span>
                      <span className="sr-only sm:hidden">Watched</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </motion.ol>
      </AnimatePresence>
    </div>
  );
}
