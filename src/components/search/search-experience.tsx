"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery, useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchJson } from "@/lib/api/client";
import { DURATION, EASE_OUT } from "@/components/motion/tokens";
import { CrossMediaTile } from "@/components/content/cross-media-tile";
import { SearchInput } from "@/components/search/search-input";
import { SearchFilterBar } from "@/components/search/search-filters";
import { SearchZeroState } from "@/components/search/search-zero-state";
import {
  BestMatch,
  CardStrip,
  DidYouMean,
  NoResults,
  PeopleAndCategories,
  ResultGroup,
  ResultsSkeleton,
  SearchError,
} from "@/components/search/search-results";
import { activeFilterCount, readState, toParams, type SearchState } from "@/components/search/search-state";
import { KIND_LABEL, SEARCH_KINDS, type SearchKind, type SearchResponse, type SuggestionItem } from "@/lib/search/types";
import type { ContentCard } from "@/types/content";
import type { CrossMediaResult } from "@/lib/crossmedia/types";

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

interface SearchExperienceProps {
  initialParams: Record<string, string | undefined>;
  genres: { name: string; slug: string }[];
  browseGenres: { name: string; slug: string }[];
  trending: string[];
  popular: { title: string; subtitle: string; items: ContentCard[] };
  initialRecent: string[];
}

/**
 * Aurora Search. One field serves both needs: finding a known thing (live
 * results, typo-tolerant, best match first) and finding something when you
 * don't know what (moods, genres, trends, a description in your own words).
 *
 * Results update as you type, keeping the previous results on screen while
 * the next ones load. A search is only remembered once the user commits to it.
 */
export function SearchExperience({ initialParams, genres, browseGenres, trending, popular, initialRecent }: SearchExperienceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  const [state, setState] = useState<SearchState>(() => readState({ get: (key) => initialParams[key] ?? null }));
  const [text, setText] = useState(state.q);
  const [open, setOpen] = useState(false);
  const committed = useRef(new Set<string>());

  const suggestText = useDebounced(text, 110);
  const resultsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Typing updates the field at once and the results a moment later, so a
   * burst of keystrokes costs one search. A new query keeps the filters but
   * drops a creator filter that no longer applies.
   */
  const onType = (value: string) => {
    setText(value);
    if (resultsTimer.current) clearTimeout(resultsTimer.current);
    const apply = () =>
      setState((s) => (s.q === value ? s : { ...s, q: value, creator: s.creator && s.creator === value.trim() ? s.creator : undefined }));
    if (!value.trim()) apply();
    else resultsTimer.current = setTimeout(apply, 220);
  };
  useEffect(() => () => {
    if (resultsTimer.current) clearTimeout(resultsTimer.current);
  }, []);

  // Anything typed before the page became interactive never reached React.
  // Pick it up once hydrated, so a fast typist on a slow connection isn't left
  // looking at their query with no results.
  useEffect(() => {
    const typed = inputRef.current?.value ?? "";
    if (!typed || typed === text) return;
    const id = setTimeout(() => onType(typed), 0);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, on hydration
  }, []);

  // The URL mirrors the search, so it can be shared, reloaded and returned to.
  // history.replaceState (which Next keeps in sync with its router) rather
  // than router.replace: the latter re-renders this dynamic page on the server
  // for every keystroke, re-running its discovery queries for nothing.
  useEffect(() => {
    const qs = toParams(state).toString();
    const next = qs ? `${pathname}?${qs}` : pathname;
    if (`${window.location.pathname}${window.location.search}` !== next) window.history.replaceState(null, "", next);
  }, [state, pathname]);

  // "/" jumps to the search field from anywhere on the page.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) && !target.isContentEditable) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const update = useCallback((patch: Partial<SearchState>) => setState((s) => ({ ...s, ...patch })), []);

  /** Remember a query the user committed to. Fire-and-forget; survives navigation. */
  const commit = useCallback((query: string) => {
    const q = query.trim();
    if (q.length < 2 || committed.current.has(q.toLowerCase())) return;
    committed.current.add(q.toLowerCase());
    void fetch("/api/search/history", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: q }),
      keepalive: true,
    }).catch(() => {});
  }, []);

  const runQuery = useCallback(
    (query: string) => {
      if (resultsTimer.current) clearTimeout(resultsTimer.current);
      setText(query);
      setState((s) => ({ ...s, q: query, creator: undefined }));
      commit(query);
      setOpen(false);
    },
    [commit]
  );

  const hasQuery = state.q.trim().length > 0 || !!state.creator;

  /* --- Suggestions ------------------------------------------------------- */
  const suggestions = useQuery({
    queryKey: ["search-suggest", suggestText.trim()],
    queryFn: ({ signal }) =>
      fetchJson<{ items: SuggestionItem[]; didYouMean: string | null }>(`/api/search/suggest?q=${encodeURIComponent(suggestText.trim())}`, { signal }),
    enabled: open && suggestText.trim().length > 0,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  /* --- Results ------------------------------------------------------------ */
  const baseParams = toParams(state).toString();
  const results = useInfiniteQuery({
    queryKey: ["search", baseParams],
    queryFn: ({ pageParam, signal }) => fetchJson<SearchResponse>(`/api/search?${toParams(state, { page: pageParam })}`, { signal }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page?.hasMore ? last.page.page + 1 : undefined),
    enabled: hasQuery,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const first = results.data?.pages[0];
  const showingStale = results.isPlaceholderData;

  // Type tabs show counts from the all-types view of the same search, which
  // React Query already holds from before a tab was chosen.
  const queryClient = useQueryClient();
  const countsKey = toParams({ ...state, type: undefined }).toString();
  const allView = state.type ? queryClient.getQueryData<InfiniteData<SearchResponse>>(["search", countsKey]) : undefined;
  const counts = state.type ? allView?.pages[0]?.counts : showingStale ? undefined : first?.counts;

  const onPick = (item: SuggestionItem) => {
    switch (item.type) {
      case "result":
      case "category":
        commit(text);
        router.push(item.href);
        break;
      case "person":
        setText(item.query);
        setState((s) => ({ ...s, q: item.query, creator: item.creator, type: undefined }));
        commit(item.query);
        break;
      case "recent":
        runQuery(item.query);
        break;
    }
  };

  const onOpenResult = () => commit(state.q);

  return (
    <div className="flex flex-col gap-6 px-4 pb-24 pt-5 sm:px-8 sm:pt-8">
      <div className="sticky top-0 z-20 -mx-4 bg-background/90 px-4 pb-3 pt-2 backdrop-blur-md sm:static sm:mx-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        <div className="mx-auto w-full max-w-3xl">
          <h1 className="sr-only">Search</h1>
          <SearchInput
            ref={inputRef}
            value={text}
            onChange={onType}
            onSubmit={() => runQuery(text)}
            onPick={onPick}
            suggestions={suggestions.data?.items ?? []}
            didYouMean={suggestions.data?.didYouMean}
            loading={results.isFetching && hasQuery}
            open={open}
            onOpenChange={setOpen}
          />
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl">
        {!hasQuery ? (
          <SearchZeroState onSearch={runQuery} trending={trending} genres={browseGenres} popular={popular} initialRecent={initialRecent} />
        ) : (
          <div className="flex flex-col gap-6">
            <SearchFilterBar state={state} genres={genres} onChange={update} />
            <TypeTabs counts={counts} active={state.type} onSelect={(type) => update({ type })} />

            {results.isError && !first ? (
              <SearchError onRetry={() => results.refetch()} />
            ) : !first ? (
              <ResultsSkeleton />
            ) : (
              <motion.div
                key={countsKey}
                initial={{ opacity: 0 }}
                animate={{ opacity: showingStale ? 0.55 : 1 }}
                transition={{ duration: reduced ? 0 : DURATION.micro, ease: EASE_OUT }}
                aria-busy={results.isFetching}
                className="flex flex-col gap-8"
              >
                <Results
                  response={first}
                  allHits={results.data?.pages.flatMap((p) => p.groups) ?? []}
                  state={state}
                  onOpen={onOpenResult}
                  onRunQuery={runQuery}
                  onUpdate={update}
                  hasMore={!!results.hasNextPage}
                  loadingMore={results.isFetchingNextPage}
                  onLoadMore={() => results.fetchNextPage()}
                />
              </motion.div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* --- Type tabs ------------------------------------------------------------- */

function TypeTabs({ counts, active, onSelect }: { counts?: SearchResponse["counts"]; active?: SearchKind; onSelect: (type?: SearchKind) => void }) {
  const reduced = useReducedMotion();
  const kinds = SEARCH_KINDS.filter((kind) => (counts?.[kind] ?? 0) > 0 || kind === active);
  const total = kinds.reduce((sum, kind) => sum + (counts?.[kind] ?? 0), 0);
  if (kinds.length === 0) return null;

  const tabs: { key: SearchKind | undefined; label: string; count?: number }[] = [
    { key: undefined, label: "All", count: counts ? total : undefined },
    ...kinds.map((kind) => ({ key: kind, label: KIND_LABEL[kind].many, count: counts?.[kind] })),
  ];

  return (
    <LayoutGroup id="search-tabs">
      <div role="tablist" aria-label="Result types" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        {tabs.map((tab) => {
          const selected = tab.key === active;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(tab.key)}
              className={cn(
                "relative isolate h-9 shrink-0 rounded-full px-4 text-body-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected ? "font-medium text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {selected && (
                <motion.span
                  layoutId="search-tab"
                  className="absolute inset-0 -z-10 rounded-full bg-foreground"
                  transition={reduced ? { duration: 0 } : { duration: DURATION.hover, ease: EASE_OUT }}
                />
              )}
              {tab.label}
              {tab.count !== undefined && <span className={cn("ml-1.5 tabular-nums", selected ? "text-background/70" : "text-muted-foreground/70")}>{tab.count}</span>}
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

/* --- The results body ------------------------------------------------------ */

function Results({
  response,
  allHits,
  state,
  onOpen,
  onRunQuery,
  onUpdate,
  hasMore,
  loadingMore,
  onLoadMore,
}: {
  response: SearchResponse;
  allHits: SearchResponse["groups"];
  state: SearchState;
  onOpen: () => void;
  onRunQuery: (q: string) => void;
  onUpdate: (patch: Partial<SearchState>) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}) {
  const typed = !!state.type;
  const merged = typed && allHits.length > 0 ? [{ ...allHits[0], hits: allHits.flatMap((g) => g.hits) }] : response.groups;
  const nothing =
    response.total === 0 && !response.discovery.detected && !response.genreSpotlight && response.people.length === 0 && response.categories.length === 0;

  return (
    <>
      {response.discovery.detected && !typed && <DiscoveryBlock query={response.query} />}

      {response.didYouMean && !response.bestMatch && <DidYouMean suggestion={response.didYouMean} onPick={() => onRunQuery(response.didYouMean!)} />}

      {response.similarTo && (
        <CardStrip
          title={`Because you asked for something like ${response.similarTo.title}`}
          subtitle="Similar in genre and mood."
          items={response.similarTo.items}
          href={response.similarTo.href}
        />
      )}

      {response.bestMatch && !typed && <BestMatch hit={response.bestMatch} onOpen={onOpen} />}

      {!typed && (
        <PeopleAndCategories
          people={response.people}
          categories={response.categories}
          onPerson={(person) => onUpdate({ q: person.name, creator: person.name, type: undefined })}
        />
      )}

      {response.genreSpotlight && !typed && (
        <CardStrip
          title={`Top ${response.genreSpotlight.genre} titles`}
          subtitle="The most-watched and most-played on Aurora in this genre."
          items={response.genreSpotlight.items}
          href={response.genreSpotlight.href}
        />
      )}

      {nothing ? (
        <NoResults query={response.query} filtered={activeFilterCount(state) > 0} onClearFilters={() => onUpdate({ genre: undefined, yearFrom: undefined, yearTo: undefined, minStars: undefined, creator: undefined })} />
      ) : (
        <div className="flex flex-col gap-8">
          {merged.map((group) => (
            <ResultGroup
              key={group.kind}
              group={group}
              onOpen={onOpen}
              showHeading={!typed}
              onSeeAll={typed ? undefined : () => onUpdate({ type: group.kind })}
            />
          ))}
          {typed && merged[0]?.hits.length === 0 && (
            <NoResults query={response.query} filtered={activeFilterCount(state) > 0} onClearFilters={() => onUpdate({ genre: undefined, yearFrom: undefined, yearTo: undefined, minStars: undefined, creator: undefined })} />
          )}
          {typed && hasMore && (
            <button
              type="button"
              onClick={onLoadMore}
              disabled={loadingMore}
              className="mx-auto inline-flex h-10 items-center gap-2 rounded-full border border-border px-5 text-body-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {loadingMore && <Loader2 size={14} className="motion-safe:animate-spin" aria-hidden />}
              Load more
            </button>
          )}
        </div>
      )}

      {!typed && <BeyondYourSearch response={response} />}
    </>
  );
}

/* --- Natural-language discovery -------------------------------------------- */

interface MoodDiscovery {
  intent: { moods: string[]; genres: string[] };
  items: (ContentCard & { reason: string })[];
}

/**
 * When the query reads as a description ("something atmospheric for
 * tonight"), Aurora's mood discovery answers it with real titles, and says
 * how it read the request. Title matches still follow underneath.
 */
function DiscoveryBlock({ query }: { query: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["search-mood", query],
    queryFn: ({ signal }) => fetchJson<MoodDiscovery>("/api/ai/mood-discover", { method: "POST", body: JSON.stringify({ prompt: query }), signal }),
    staleTime: 60_000,
  });

  const understood = data ? [...data.intent.moods, ...data.intent.genres].slice(0, 4) : [];

  return (
    <section aria-labelledby="discovery-heading" className="flex flex-col gap-3 rounded-2xl border border-border bg-card/60 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="discovery-heading" className="flex items-center gap-2 text-body-lg font-semibold tracking-tight text-foreground">
            <Sparkles size={16} className="text-brand" aria-hidden />
            For &ldquo;{query}&rdquo;
          </h2>
          {understood.length > 0 && (
            <p className="text-body-sm text-muted-foreground">
              Read as: <span className="text-foreground">{understood.join(", ").toLowerCase()}</span>
            </p>
          )}
        </div>
        <Link
          href={`/mood?q=${encodeURIComponent(query)}&go=1`}
          className="group inline-flex items-center gap-1 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Build a full watchlist
          <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </div>
      {isLoading && (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="home-skeleton aspect-[2/3] w-28 shrink-0 rounded-md bg-muted" />
          ))}
        </div>
      )}
      {isError && <p className="text-body-sm text-muted-foreground">Couldn&apos;t read that as a mood just now. Title matches are below.</p>}
      {data && data.items.length === 0 && <p className="text-body-sm text-muted-foreground">Nothing in the catalogue fits that description yet.</p>}
      {data && data.items.length > 0 && <CardStrip title="Picked for this" items={data.items.slice(0, 14)} from="mood" />}
    </section>
  );
}

/* --- Beyond the results: clearly suggestions, not matches ------------------- */

function BeyondYourSearch({ response }: { response: SearchResponse }) {
  const best = response.bestMatch;
  const kind = best && best.kind !== "episode" ? best.kind : undefined;
  const genre = response.genreSpotlight?.genre;
  const params = new URLSearchParams();
  if (kind && best) {
    params.set("kind", kind);
    params.set("id", best.card.id);
  }
  if (genre) params.set("genre", genre);
  const key = params.toString();

  const { data } = useQuery({
    queryKey: ["search-related", key],
    queryFn: ({ signal }) => fetchJson<{ beyond: CrossMediaResult | null; forYou: ContentCard[] }>(`/api/search/related?${key}`, { signal }),
    enabled: key.length > 0,
    staleTime: 60_000,
  });

  const connections = useMemo(() => data?.beyond?.connections ?? [], [data]);
  // Suggestions never repeat what the results above already show.
  const shown = useMemo(() => new Set((response.genreSpotlight?.items ?? []).map((item) => `${item.kind}:${item.id}`)), [response.genreSpotlight]);
  const forYou = useMemo(() => (data?.forYou ?? []).filter((item) => !shown.has(`${item.kind}:${item.id}`)), [data, shown]);
  if (!data || (connections.length === 0 && forYou.length === 0)) return null;

  return (
    <AnimatePresence>
      <motion.section
        aria-labelledby="beyond-search"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: DURATION.content }}
        className="flex flex-col gap-6 border-t border-border pt-8"
      >
        <div>
          <h2 id="beyond-search" className="text-h6 font-semibold tracking-tight text-foreground">
            Beyond your search
          </h2>
          <p className="text-body-sm text-muted-foreground">Suggestions from your taste, not search matches.</p>
        </div>
        {connections.length > 0 && best && (
          <div className="flex flex-col gap-3">
            <h3 className="text-body-sm font-medium text-muted-foreground">Where {best.card.title} leads in other media</h3>
            <ul className="no-scrollbar -mx-1 flex gap-4 overflow-x-auto px-1 pb-1">
              {connections.map((connection) => (
                <li key={`${connection.card.kind}-${connection.card.id}`}>
                  <CrossMediaTile connection={connection} from="crossmedia" />
                </li>
              ))}
            </ul>
          </div>
        )}
        {forYou.length > 0 && genre && <CardStrip title={`Recommended for your taste in ${genre}`} items={forYou} from="for-you" />}
      </motion.section>
    </AnimatePresence>
  );
}
