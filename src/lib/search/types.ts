import type { ContentCard } from "@/types/content";
import type { MatchTier } from "@/lib/search/rank";

/**
 * Client-safe shapes for search. The service that produces them is
 * server-only; the UI imports only these.
 */

export const SEARCH_KINDS = ["movie", "tv_show", "episode", "artist", "album", "song"] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];

export const SORTS = ["relevance", "popularity", "rating", "newest", "oldest"] as const;
export type SearchSort = (typeof SORTS)[number];

export const SORT_LABEL: Record<SearchSort, string> = {
  relevance: "Best match",
  popularity: "Most popular",
  rating: "Highest rated",
  newest: "Newest",
  oldest: "Oldest",
};

export const KIND_LABEL: Record<SearchKind, { one: string; many: string }> = {
  movie: { one: "Movie", many: "Movies" },
  tv_show: { one: "Series", many: "Series" },
  episode: { one: "Episode", many: "Episodes" },
  artist: { one: "Artist", many: "Artists" },
  album: { one: "Album", many: "Albums" },
  song: { one: "Song", many: "Songs" },
};

export interface SearchFilters {
  type?: SearchKind;
  /** Genre slug. */
  genre?: string;
  yearFrom?: number;
  yearTo?: number;
  /**
   * Minimum rating on a 5-star scale. Screen titles are rated out of 10 in
   * the catalogue and music out of 5; the service converts, so "4 stars"
   * means the same thing for both.
   */
  minStars?: number;
  /** Restrict to titles by one director or series creator. */
  creator?: string;
}

export interface SearchRequest extends SearchFilters {
  query: string;
  sort?: SearchSort;
  page?: number;
  limit?: number;
}

export interface SearchHit {
  card: ContentCard;
  kind: SearchKind;
  score: number;
  tier: MatchTier;
  /** How it matched, in words, when it wasn't by its own title. */
  matchedVia?: string;
  /** Extra facts for the result row (runtime, season, duration). */
  detail?: string;
}

export interface SearchGroup {
  kind: SearchKind;
  total: number;
  hits: SearchHit[];
}

export interface PersonHit {
  name: string;
  role: string;
  titleCount: number;
}

export interface CategoryHit {
  type: "genre" | "mood";
  label: string;
  href: string;
  /** The query is this category's name exactly. */
  exact: boolean;
}

export interface SearchResponse {
  query: string;
  bestMatch: SearchHit | null;
  groups: SearchGroup[];
  people: PersonHit[];
  categories: CategoryHit[];
  didYouMean: string | null;
  /** The phrase reads as a description of a mood, not a title. */
  discovery: { detected: boolean; moods: string[] };
  /** "Something like X": X, and titles similar to it. */
  similarTo: { title: string; href: string; items: ContentCard[] } | null;
  /** The query names a genre: its best-known titles, kept apart from title matches. */
  genreSpotlight: { genre: string; href: string; items: ContentCard[] } | null;
  /** Matches per type, for the type tabs. */
  counts: Partial<Record<SearchKind, number>>;
  /** Present when results are narrowed to one type, for "Load more". */
  page: { page: number; hasMore: boolean; total: number } | null;
  total: number;
}

export type SuggestionItem =
  | { type: "result"; id: string; label: string; sublabel: string; href: string; imageUrl: string; kind: SearchKind }
  | { type: "person"; id: string; label: string; sublabel: string; query: string; creator: string }
  | { type: "category"; id: string; label: string; sublabel: string; href: string }
  | { type: "recent"; id: string; label: string; query: string };
