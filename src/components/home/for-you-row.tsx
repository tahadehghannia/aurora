"use client";

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { ContentCard } from "@/components/content/content-card";
import { MediaRow } from "@/components/home/media-row";
import { DISTANCE, DURATION, EASE_IN, EASE_OUT } from "@/components/motion/tokens";
import { applyFilter, availableFilters, type MediaFilter } from "@/lib/home/home-model";
import type { RecommendedCard } from "@/types/content";
import { useCurrentPick } from "@/components/home/pick-store";

const FILTER_LABEL: Record<MediaFilter, string> = {
  all: "All",
  movie: "Movies",
  tv_show: "Series",
  music: "Music",
};

interface ForYouRowProps {
  title: string;
  subtitle: string;
  items: RecommendedCard[];
}

/**
 * The main recommendation row. When it spans more than one medium, filters let
 * the user narrow it; switching slides the row in the direction of the tab
 * they moved to, so the change reads as moving across, not reloading.
 */
export function ForYouRow({ title, subtitle, items }: ForYouRowProps) {
  const reduced = useReducedMotion();
  const filters = availableFilters(items);
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [direction, setDirection] = useState(1);
  // Whatever Tonight's Pick is showing is already the headline; the row skips it.
  const currentPick = useCurrentPick();
  const visible = applyFilter(items, filter).filter((item) => `${item.kind}:${item.id}` !== currentPick);

  const select = (next: MediaFilter) => {
    setDirection(filters.indexOf(next) >= filters.indexOf(filter) ? 1 : -1);
    setFilter(next);
  };

  const toolbar =
    filters.length > 0 ? (
      <LayoutGroup id="for-you-filters">
        <div role="tablist" aria-label="Filter recommendations" className="flex gap-5 border-b border-border">
          {filters.map((f) => {
            const selected = f === filter;
            return (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="for-you-track"
                onClick={() => select(f)}
                className={cn(
                  "relative -mb-px pb-2.5 text-body-sm font-medium transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {FILTER_LABEL[f]}
                {selected && (
                  <motion.span
                    layoutId="for-you-underline"
                    className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand"
                    transition={reduced ? { duration: 0 } : { duration: DURATION.hover, ease: EASE_OUT }}
                  />
                )}
              </button>
            );
          })}
        </div>
      </LayoutGroup>
    ) : undefined;

  const offset = reduced ? 0 : DISTANCE.reveal * 2;

  return (
    <MediaRow id="for-you" title={title} subtitle={subtitle} href="/recommendations" toolbar={toolbar}>
      <AnimatePresence mode="popLayout" initial={false} custom={direction}>
        <motion.div
          key={filter}
          id="for-you-track"
          role={filters.length > 0 ? "tabpanel" : undefined}
          className="flex gap-4 [&>*]:snap-start"
          initial={{ opacity: 0, x: direction * offset }}
          animate={{ opacity: 1, x: 0, transition: { duration: DURATION.content, ease: EASE_OUT } }}
          exit={{ opacity: 0, x: -direction * offset, transition: { duration: DURATION.exit, ease: EASE_IN } }}
        >
          {visible.map((item, index) => (
            <ContentCard key={`${item.kind}-${item.id}`} card={item} variant={index === 0 && filter === "all" ? "large" : "default"} from="for-you" />
          ))}
        </motion.div>
      </AnimatePresence>
    </MediaRow>
  );
}
