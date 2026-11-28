"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ArrowRight, Hash, SearchX, Smile, Star, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { Reveal } from "@/components/motion/reveal";
import { DURATION, EASE_OUT, STAGGER } from "@/components/motion/tokens";
import { KIND_LABEL, type CategoryHit, type PersonHit, type SearchGroup, type SearchHit, type SearchKind } from "@/lib/search/types";
import { CONTENT_ROUTE, type ContentCard } from "@/types/content";

/* --- A single result row -------------------------------------------------- */

type Shape = "poster" | "still" | "round" | "square";

const SHAPE: Record<SearchKind, Shape> = {
  movie: "poster",
  tv_show: "poster",
  episode: "still",
  artist: "round",
  album: "square",
  song: "square",
};

const ART_CLASS: Record<Shape, string> = {
  poster: "h-[4.5rem] w-12 rounded-md",
  still: "h-12 w-[5.25rem] rounded-md",
  round: "size-14 rounded-full",
  square: "size-12 rounded-md",
};

/**
 * The community rating as stored, the same number every other Aurora surface
 * shows. (The catalogue mixes scales; converting here alone would make search
 * disagree with cards and detail pages.)
 */
function stars(hit: SearchHit): number | null {
  const rating = hit.card.rating ?? 0;
  return rating <= 0 || hit.kind === "artist" ? null : rating;
}

export function ResultRow({ hit, onOpen }: { hit: SearchHit; onOpen: () => void }) {
  const shape = SHAPE[hit.kind];
  const rating = stars(hit);
  return (
    <Link
      href={`/${CONTENT_ROUTE[hit.kind]}/${hit.card.slug}`}
      onClick={onOpen}
      className="group flex items-center gap-3.5 rounded-xl p-2 transition-colors duration-200 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn("relative shrink-0 overflow-hidden bg-muted", ART_CLASS[shape])}>
        {hit.card.imageUrl && (
          <Image
            src={hit.card.imageUrl}
            alt=""
            fill
            sizes="96px"
            className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-105"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm font-medium text-foreground">{hit.card.title}</span>
        <span className="block truncate text-caption text-muted-foreground">{hit.matchedVia ?? hit.detail}</span>
      </span>
      {rating !== null && (
        <span className="flex shrink-0 items-center gap-1 text-caption tabular-nums text-muted-foreground">
          <Star size={11} className="fill-rating text-rating" aria-hidden />
          <span className="sr-only">Rated</span>
          {rating.toFixed(1)}
        </span>
      )}
    </Link>
  );
}

/* --- Best match ----------------------------------------------------------- */

export function BestMatch({ hit, onOpen }: { hit: SearchHit; onOpen: () => void }) {
  const reduced = useReducedMotion();
  const shape = SHAPE[hit.kind];
  const rating = stars(hit);
  return (
    <motion.section
      aria-labelledby="best-match"
      // A fade, not a slide: the best match is the thing people click first,
      // so it must never be moving under the pointer.
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : DURATION.content, ease: EASE_OUT }}
    >
      <h2 id="best-match" className="mb-2 text-body-sm font-medium text-muted-foreground">
        Best match
      </h2>
      <Link
        href={`/${CONTENT_ROUTE[hit.kind]}/${hit.card.slug}`}
        onClick={onOpen}
        className="group relative flex items-center gap-5 overflow-hidden rounded-2xl border border-border bg-card p-3 pr-5 transition-colors duration-300 hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span
          className={cn(
            "relative shrink-0 overflow-hidden bg-muted shadow-md",
            shape === "poster" && "h-36 w-24 rounded-lg",
            shape === "still" && "h-24 w-40 rounded-lg",
            shape === "round" && "size-28 rounded-full",
            shape === "square" && "size-28 rounded-lg"
          )}
        >
          {hit.card.imageUrl && (
            <Image src={hit.card.imageUrl} alt="" fill sizes="160px" className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.04]" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-caption font-medium text-brand">{KIND_LABEL[hit.kind].one}</span>
          <span className="mt-0.5 block text-h5 font-semibold leading-tight tracking-tight text-foreground sm:text-h4">{hit.card.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted-foreground">
            {hit.detail && <span>{hit.detail}</span>}
            {rating !== null && (
              <span className="inline-flex items-center gap-1">
                <Star size={13} className="fill-rating text-rating" aria-hidden />
                {rating.toFixed(1)}
              </span>
            )}
          </span>
        </span>
        <ArrowRight size={18} aria-hidden className="hidden shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 sm:block" />
      </Link>
    </motion.section>
  );
}

/* --- People and categories ------------------------------------------------ */

export function PeopleAndCategories({
  people,
  categories,
  onPerson,
}: {
  people: PersonHit[];
  categories: CategoryHit[];
  onPerson: (person: PersonHit) => void;
}) {
  if (people.length === 0 && categories.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2" role="list" aria-label="People and categories">
      {people.map((person) => (
        <button
          key={person.name}
          type="button"
          role="listitem"
          onClick={() => onPerson(person)}
          className="group flex items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-4 text-left transition-colors duration-200 hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <User size={16} aria-hidden />
          </span>
          <span>
            <span className="block text-body-sm font-medium text-foreground">{person.name}</span>
            <span className="block text-caption text-muted-foreground">
              {person.role}, {person.titleCount} title{person.titleCount === 1 ? "" : "s"}
            </span>
          </span>
        </button>
      ))}
      {categories.map((category) => {
        const Icon = category.type === "mood" ? Smile : Hash;
        return (
          <Link
            key={`${category.type}-${category.label}`}
            href={category.href}
            role="listitem"
            className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-body-sm text-foreground transition-colors duration-200 hover:border-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon size={15} className="text-muted-foreground" aria-hidden />
            {category.label}
            <span className="text-caption text-muted-foreground">{category.type === "genre" ? "Genre" : "Mood"}</span>
          </Link>
        );
      })}
    </div>
  );
}

/* --- A group of results of one kind -------------------------------------- */

export function ResultGroup({
  group,
  onOpen,
  onSeeAll,
  showHeading = true,
}: {
  group: SearchGroup;
  onOpen: () => void;
  onSeeAll?: () => void;
  showHeading?: boolean;
}) {
  const reduced = useReducedMotion();
  const label = KIND_LABEL[group.kind].many;
  const wide = group.kind === "movie" || group.kind === "tv_show" || group.kind === "song" || group.kind === "album";
  return (
    <section aria-labelledby={`group-${group.kind}`} className="flex flex-col gap-2">
      {showHeading && (
        <div className="flex items-baseline justify-between gap-4">
          <h2 id={`group-${group.kind}`} className="text-body-lg font-semibold tracking-tight text-foreground">
            {label}
            <span className="ml-2 text-body-sm font-normal text-muted-foreground">{group.total}</span>
          </h2>
          {onSeeAll && group.total > group.hits.length && (
            <button
              type="button"
              onClick={onSeeAll}
              className="shrink-0 rounded-sm text-body-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              See all {group.total}
            </button>
          )}
        </div>
      )}
      {!showHeading && <h2 id={`group-${group.kind}`} className="sr-only">{label}</h2>}
      <ul className={cn("grid gap-x-4 gap-y-0.5", wide ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3")}>
        {group.hits.map((hit, index) => (
          <motion.li
            key={`${hit.kind}-${hit.card.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: DURATION.micro, delay: reduced ? 0 : Math.min(index, 8) * STAGGER.tight * 0.5, ease: EASE_OUT }}
          >
            <ResultRow hit={hit} onOpen={onOpen} />
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

/* --- Rows of cards (similar titles, genre spotlight, taste) --------------- */

export function CardStrip({ title, subtitle, items, href, from }: { title: string; subtitle?: string; items: ContentCard[]; href?: string; from?: string }) {
  if (items.length === 0) return null;
  return (
    <Reveal as="section" className="flex flex-col gap-3" aria-labelledby={`strip-${title}`}>
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 id={`strip-${title}`} className="text-body-lg font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {subtitle && <p className="text-body-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {href && (
          <Link href={href} className="shrink-0 text-body-sm text-muted-foreground hover:text-foreground">
            Explore
          </Link>
        )}
      </div>
      <ul className="no-scrollbar -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-1">
        {items.map((item) => (
          <li key={`${item.kind}-${item.id}`} className={cn("shrink-0 snap-start", item.kind === "album" || item.kind === "song" ? "w-32" : "w-28")}>
            <Link href={`/${CONTENT_ROUTE[item.kind]}/${item.slug}${from ? `?from=${from}` : ""}`} className="group flex flex-col gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className={cn("relative block overflow-hidden rounded-md bg-muted", item.kind === "album" || item.kind === "song" ? "aspect-square" : "aspect-[2/3]")}>
                {item.imageUrl && (
                  <Image src={item.imageUrl} alt="" fill sizes="128px" className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105" />
                )}
              </span>
              <span className="truncate text-caption text-muted-foreground group-hover:text-foreground">{item.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

/* --- States ---------------------------------------------------------------- */

export function DidYouMean({ suggestion, onPick }: { suggestion: string; onPick: () => void }) {
  return (
    <p className="text-body-md text-muted-foreground">
      Did you mean{" "}
      <button
        type="button"
        onClick={onPick}
        className="font-semibold text-foreground underline decoration-brand/60 decoration-2 underline-offset-4 hover:decoration-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {suggestion}
      </button>
      ?
    </p>
  );
}

export function NoResults({ query, filtered, onClearFilters }: { query: string; filtered: boolean; onClearFilters: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 py-6">
      <SearchX size={28} strokeWidth={1.5} className="text-muted-foreground" aria-hidden />
      <div>
        <h2 className="text-h6 font-semibold text-foreground">No exact matches for &ldquo;{query}&rdquo;</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">
          {filtered ? "Your filters may be narrowing it too far." : "Try another spelling, a shorter title, or describe what you're in the mood for."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {filtered && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-body-sm font-medium text-primary-foreground hover:bg-brand-hover"
          >
            Clear filters
          </button>
        )}
        <Link
          href={`/mood?q=${encodeURIComponent(query)}`}
          className="inline-flex h-9 items-center rounded-full border border-border px-4 text-body-sm font-medium text-foreground hover:bg-muted"
        >
          Describe it to Aurora instead
        </Link>
      </div>
    </div>
  );
}

export function SearchError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-6">
      <AlertTriangle size={26} strokeWidth={1.5} className="text-error" aria-hidden />
      <div>
        <h2 className="text-h6 font-semibold text-foreground">Something went wrong</h2>
        <p className="mt-1 text-body-sm text-muted-foreground">Search couldn&apos;t load. It&apos;s usually temporary.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onRetry} className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-body-sm font-medium text-primary-foreground hover:bg-brand-hover">
          Try again
        </button>
        <Link href="/discover" className="inline-flex h-9 items-center rounded-full border border-border px-4 text-body-sm font-medium text-foreground hover:bg-muted">
          Explore manually
        </Link>
      </div>
    </div>
  );
}

export function ResultsSkeleton() {
  return (
    <div aria-busy aria-label="Loading results" className="flex flex-col gap-6">
      <div className="home-skeleton h-44 rounded-2xl bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3.5 p-2">
            <div className="home-skeleton h-[4.5rem] w-12 rounded-md bg-muted" />
            <div className="flex-1 space-y-2">
              <div className="home-skeleton h-3.5 w-3/5 rounded bg-muted" />
              <div className="home-skeleton h-3 w-2/5 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
