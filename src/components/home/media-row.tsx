"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";

interface MediaRowProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Where the row leads when the user wants more than a row. */
  href?: string;
  hrefLabel?: string;
  /** Rendered between the header and the track, e.g. filter tabs. */
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}

/**
 * The shared horizontal row on Home.
 *
 * Browsing uses native momentum scrolling with soft snap points, so it feels
 * like the platform rather than a carousel widget. On pointer devices, arrow
 * controls page by roughly one screen of cards. The whole row reveals once as
 * it enters the viewport; the cards do not each animate on their own.
 */
export function MediaRow({ title, subtitle, href, hrefLabel = "See all", toolbar, children, className, id }: MediaRowProps) {
  const headingId = id ? `${id}-heading` : undefined;

  return (
    <Reveal as="section" className={cn("flex flex-col gap-4", className)} aria-labelledby={headingId}>
      <div className="flex items-end justify-between gap-4 px-4 sm:px-8">
        <div className="min-w-0">
          <h2 id={headingId} className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-body-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="group flex shrink-0 items-center gap-1 rounded-sm text-body-sm text-muted-foreground transition-colors duration-300 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {hrefLabel}
            <ArrowRight size={14} className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" aria-hidden />
          </Link>
        )}
      </div>
      {toolbar && <div className="px-4 sm:px-8">{toolbar}</div>}
      <ScrollTrack>{children}</ScrollTrack>
    </Reveal>
  );
}

export function ScrollTrack({ children, className }: { children: React.ReactNode; className?: string }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    frame.current = null;
    const el = trackRef.current;
    if (!el) return;
    const start = el.scrollLeft <= 4;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    // Only re-render when an edge actually changes, not on every scroll frame.
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  }, []);

  const schedule = useCallback(() => {
    if (frame.current === null) frame.current = requestAnimationFrame(measure);
  }, [measure]);

  useEffect(() => {
    measure();
    const el = trackRef.current;
    if (!el) return;
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    return () => {
      observer.disconnect();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [measure, schedule]);

  const page = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <div className={cn("group/track relative", className)}>
      <div
        ref={trackRef}
        onScroll={schedule}
        className="no-scrollbar flex snap-x snap-proximity gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 pt-1 sm:scroll-px-8 sm:px-8 [&>*]:snap-start"
      >
        {children}
      </div>

      {/* Edge fades tell the user there's more, without an arrow on touch screens. */}
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-background to-transparent transition-opacity duration-300 sm:w-14",
          edges.start ? "opacity-0" : "opacity-100"
        )}
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-background to-transparent transition-opacity duration-300 sm:w-14",
          edges.end ? "opacity-0" : "opacity-100"
        )}
      />

      <TrackButton side="left" hidden={edges.start} onClick={() => page(-1)} />
      <TrackButton side="right" hidden={edges.end} onClick={() => page(1)} />
    </div>
  );
}

function TrackButton({ side, hidden, onClick }: { side: "left" | "right"; hidden: boolean; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      tabIndex={hidden ? -1 : 0}
      aria-hidden={hidden}
      aria-label={side === "left" ? "Scroll back" : "Scroll forward"}
      className={cn(
        "absolute top-[38%] z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-neutral-900/85 text-white shadow-md transition-[opacity,transform] duration-300 hover:bg-neutral-800 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 md:flex",
        side === "left" ? "left-3" : "right-3",
        hidden ? "pointer-events-none opacity-0" : "opacity-0 group-hover/track:opacity-100"
      )}
    >
      <Icon size={18} aria-hidden />
    </button>
  );
}
