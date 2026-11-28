"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, Sparkles, TrendingUp, X } from "lucide-react";
import { toast } from "sonner";
import { fetchJson } from "@/lib/api/client";
import { MediaRow } from "@/components/home/media-row";
import { ContentCard } from "@/components/content/content-card";
import { CONTENT_ROUTE, type ContentCard as Card } from "@/types/content";

/** Each mood is a real request the search page treats as discovery. */
const MOODS = [
  { label: "Calm", query: "something calm and beautiful" },
  { label: "Dark", query: "something dark but not horror" },
  { label: "Emotional", query: "something emotional tonight" },
  { label: "Funny", query: "something funny and easy" },
  { label: "Thought-provoking", query: "something thought-provoking" },
  { label: "Music for studying", query: "music for studying" },
];

interface ZeroStateProps {
  onSearch: (query: string) => void;
  trending: string[];
  genres: { name: string; slug: string }[];
  popular: { title: string; subtitle: string; items: Card[] };
  initialRecent: string[];
}

/**
 * Search before a query: a second way into discovery. The user's own recent
 * searches come first, then what others are searching, then ways to explore
 * without knowing a title. It never repeats Home's personal sections.
 */
export function SearchZeroState({ onSearch, trending, genres, popular, initialRecent }: ZeroStateProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [surprising, setSurprising] = useState(false);

  const { data: recent = [] } = useQuery({
    queryKey: ["search-history"],
    queryFn: () => fetchJson<string[]>("/api/search/history"),
    initialData: initialRecent,
  });

  const remove = useMutation({
    mutationFn: (q?: string) => fetchJson(`/api/search/history${q ? `?q=${encodeURIComponent(q)}` : ""}`, { method: "DELETE" }),
    onMutate: (q) => {
      queryClient.setQueryData<string[]>(["search-history"], (list = []) => (q ? list.filter((item) => item !== q) : []));
    },
    onError: () => {
      toast.error("Couldn't update your recent searches.");
      queryClient.invalidateQueries({ queryKey: ["search-history"] });
    },
  });

  const surprise = async () => {
    setSurprising(true);
    try {
      const result = await fetchJson<{ card: Card; reason: string } | null>("/api/taste/surprise");
      if (!result) {
        toast("Rate a few things you love first, so Aurora knows what to surprise you with.");
        return;
      }
      router.push(`/${CONTENT_ROUTE[result.card.kind]}/${result.card.slug}`);
    } catch {
      toast.error("Couldn't find a surprise just now.");
    } finally {
      setSurprising(false);
    }
  };

  return (
    <div className="flex flex-col gap-10">
      {recent.length > 0 && (
        <section aria-labelledby="recent-searches" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 id="recent-searches" className="text-body-lg font-semibold tracking-tight text-foreground">
              Recent searches
            </h2>
            <button
              type="button"
              onClick={() => remove.mutate(undefined)}
              className="rounded-sm text-body-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear all
            </button>
          </div>
          <ul className="flex flex-wrap gap-2">
            {recent.map((q) => (
              <li key={q} className="flex items-center rounded-full border border-border bg-card">
                <button
                  type="button"
                  onClick={() => onSearch(q)}
                  className="flex h-9 items-center gap-2 rounded-l-full pl-3.5 pr-2 text-body-sm text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Clock size={14} className="text-muted-foreground" aria-hidden />
                  {q}
                </button>
                <button
                  type="button"
                  onClick={() => remove.mutate(q)}
                  aria-label={`Remove ${q} from recent searches`}
                  className="flex size-9 items-center justify-center rounded-r-full text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X size={13} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="explore-mood" className="flex flex-col gap-3">
          <h2 id="explore-mood" className="text-body-lg font-semibold tracking-tight text-foreground">
            Explore a mood
          </h2>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((mood) => (
              <button
                key={mood.label}
                type="button"
                onClick={() => onSearch(mood.query)}
                className="h-9 rounded-full bg-muted/70 px-4 text-body-sm text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {mood.label}
              </button>
            ))}
            <button
              type="button"
              onClick={surprise}
              disabled={surprising}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-brand/50 px-4 text-body-sm font-medium text-brand transition-[background-color,transform] duration-200 hover:bg-brand-subtle active:scale-[0.97] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {surprising ? <Loader2 size={14} className="motion-safe:animate-spin" aria-hidden /> : <Sparkles size={14} aria-hidden />}
              Surprise me
            </button>
          </div>
        </section>

        {trending.length > 0 ? (
          <section aria-labelledby="trending-searches" className="flex flex-col gap-3">
            <h2 id="trending-searches" className="text-body-lg font-semibold tracking-tight text-foreground">
              Trending searches
            </h2>
            <ol className="flex flex-wrap gap-2">
              {trending.map((q) => (
                <li key={q}>
                  <button
                    type="button"
                    onClick={() => onSearch(q)}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3.5 text-body-sm text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TrendingUp size={14} className="text-muted-foreground" aria-hidden />
                    {q}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <section aria-labelledby="browse-genres" className="flex flex-col gap-3">
            <h2 id="browse-genres" className="text-body-lg font-semibold tracking-tight text-foreground">
              Browse by genre
            </h2>
            <GenreChips genres={genres} onSearch={onSearch} />
          </section>
        )}
      </div>

      {trending.length > 0 && (
        <section aria-labelledby="browse-genres" className="flex flex-col gap-3">
          <h2 id="browse-genres" className="text-body-lg font-semibold tracking-tight text-foreground">
            Browse by genre
          </h2>
          <GenreChips genres={genres} onSearch={onSearch} />
        </section>
      )}

      {popular.items.length > 0 && (
        <div className="-mx-4 sm:-mx-8">
          <MediaRow id="search-popular" title={popular.title} subtitle={popular.subtitle}>
            {popular.items.map((item) => (
              <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" />
            ))}
          </MediaRow>
        </div>
      )}
    </div>
  );
}

function GenreChips({ genres, onSearch }: { genres: { name: string; slug: string }[]; onSearch: (q: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {genres.map((genre) => (
        <button
          key={genre.slug}
          type="button"
          onClick={() => onSearch(genre.name)}
          className="h-9 rounded-full border border-border px-4 text-body-sm text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {genre.name}
        </button>
      ))}
    </div>
  );
}
