import { SEARCH_KINDS, SORTS, type SearchKind, type SearchSort } from "@/lib/search/types";

/**
 * The search page's state lives in the URL, so a search can be shared,
 * reloaded, or returned to with the back button. These helpers translate
 * between the two, and are the only place that knows the parameter names.
 */
export interface SearchState {
  q: string;
  type?: SearchKind;
  genre?: string;
  yearFrom?: number;
  yearTo?: number;
  minStars?: number;
  creator?: string;
  sort: SearchSort;
}

type ParamSource = { get(name: string): string | null };

const int = (value: string | null) => {
  const n = value ? Number.parseInt(value, 10) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

export function readState(params: ParamSource): SearchState {
  const type = params.get("type");
  const sort = params.get("sort");
  const stars = params.get("minStars");
  return {
    q: params.get("q") ?? "",
    type: SEARCH_KINDS.includes(type as SearchKind) ? (type as SearchKind) : undefined,
    genre: params.get("genre") ?? undefined,
    yearFrom: int(params.get("yearFrom")),
    yearTo: int(params.get("yearTo")),
    minStars: stars ? Number(stars) || undefined : undefined,
    creator: params.get("creator") ?? undefined,
    sort: SORTS.includes(sort as SearchSort) ? (sort as SearchSort) : "relevance",
  };
}

export function toParams(state: SearchState, extra: Record<string, string | number | undefined> = {}): URLSearchParams {
  const params = new URLSearchParams();
  const entries: [string, string | number | undefined][] = [
    ["q", state.q.trim() || undefined],
    ["type", state.type],
    ["genre", state.genre],
    ["yearFrom", state.yearFrom],
    ["yearTo", state.yearTo],
    ["minStars", state.minStars],
    ["creator", state.creator],
    ["sort", state.sort === "relevance" ? undefined : state.sort],
    ...Object.entries(extra),
  ];
  for (const [key, value] of entries) if (value !== undefined && value !== "") params.set(key, String(value));
  return params;
}

export function activeFilterCount(state: SearchState): number {
  return [state.genre, state.yearFrom || state.yearTo, state.minStars, state.creator].filter(Boolean).length;
}

/** Year choices as ranges a person thinks in. */
export const YEAR_RANGES: { label: string; from?: number; to?: number }[] = [
  { label: "2020s", from: 2020 },
  { label: "2010s", from: 2010, to: 2019 },
  { label: "2000s", from: 2000, to: 2009 },
  { label: "1990s", from: 1990, to: 1999 },
  { label: "Before 1990", to: 1989 },
];

export function yearLabel(from?: number, to?: number): string | null {
  if (!from && !to) return null;
  const preset = YEAR_RANGES.find((r) => r.from === from && r.to === to);
  if (preset) return preset.label;
  if (from && to) return `${from} to ${to}`;
  return from ? `${from} and later` : `Up to ${to}`;
}

export const STAR_OPTIONS = [3, 3.5, 4, 4.5];
