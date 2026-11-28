import type { ContentKind } from "@/types/content";

/**
 * Pure decisions behind the Content Detail pages: how facts are worded, which
 * of the user's own preferences a title touches, where "Continue" should go,
 * and what context the user arrived with.
 *
 * No database, no React. Every rule that decides what a detail page claims
 * about the viewer lives here, so each one is unit-tested.
 */

/* --- Formatting ----------------------------------------------------------- */

/** 139 -> "2h 19m"; 45 -> "45m". */
export function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** 222 -> "3:42". */
export function formatTrackTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Total running time of a track list: 2710 -> "45 min", 4000 -> "1 hr 7 min". */
export function formatTotalDuration(seconds: number): string | null {
  if (seconds <= 0) return null;
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${minutes} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** A calendar date the way a person says it: "12 March 2024". */
export function formatAirDate(date: Date | null | undefined): string | null {
  if (!date) return null;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

/* --- Arrival context ------------------------------------------------------ */

/**
 * Where the user came from, carried as `?from=` on links. Only a closed set is
 * recognised, so a hand-edited URL can never make the page claim a
 * recommendation that wasn't made.
 */
const ARRIVALS = {
  pick: { label: "Tonight's pick for you", recommended: true },
  "for-you": { label: "Recommended for you", recommended: true },
  because: { label: "Recommended for you", recommended: true },
  outside: { label: "Picked to stretch your taste", recommended: true },
  mood: { label: "From your mood request", recommended: true },
  crossmedia: { label: "Connected to something you loved", recommended: true },
  dna: { label: "From your Entertainment DNA", recommended: false },
  friends: { label: "From people you follow", recommended: false },
} as const;

export type ArrivalKey = keyof typeof ARRIVALS;

export interface Arrival {
  key: ArrivalKey;
  label: string;
  /** True when Aurora itself recommended the title, so its reasons lead the page. */
  recommended: boolean;
}

export function parseArrival(from: string | string[] | undefined): Arrival | null {
  const key = Array.isArray(from) ? from[0] : from;
  if (!key || !(key in ARRIVALS)) return null;
  const entry = ARRIVALS[key as ArrivalKey];
  return { key: key as ArrivalKey, label: entry.label, recommended: entry.recommended };
}

/* --- Taste connection ----------------------------------------------------- */

export interface TasteMatchInput {
  /** The title's own moods and genres. */
  moods: string[];
  genres: string[];
  /** The viewer's strongest moods and genres, strongest first. */
  topMoods: string[];
  topGenres: string[];
}

export interface TasteMatchResult {
  /** The viewer's strong moods this title carries, in the viewer's order. */
  moods: string[];
  genres: string[];
  /** How many of the viewer's strongest preferences the title touches. */
  matchedCount: number;
  consideredCount: number;
}

/**
 * Which of the viewer's strongest preferences this title actually shares.
 * Ordered by the viewer's own ranking, so the first trait named is the one
 * that matters most to them, not to the catalogue.
 */
export function matchTaste({ moods, genres, topMoods, topGenres }: TasteMatchInput): TasteMatchResult {
  const moodSet = new Set(moods);
  const genreSet = new Set(genres);
  const matchedMoods = topMoods.filter((mood) => moodSet.has(mood));
  const matchedGenres = topGenres.filter((genre) => genreSet.has(genre));
  return {
    moods: matchedMoods,
    genres: matchedGenres,
    matchedCount: matchedMoods.length + matchedGenres.length,
    consideredCount: topMoods.length + topGenres.length,
  };
}

/** The one-line summary under "Your connection", or null when there's nothing honest to say. */
export function connectionSummary(match: TasteMatchResult): string | null {
  const { matchedCount } = match;
  if (matchedCount === 0) return null;
  if (matchedCount === 1) return "This touches one of your strongest preferences.";
  if (matchedCount === 2) return "This matches two of your strongest preferences.";
  return `This matches ${matchedCount} of your strongest preferences.`;
}

/* --- Evidence behind "Why this?" ------------------------------------------ */

export interface RatedTitle {
  title: string;
  href: string;
  score: number;
  kind: ContentKind;
  genres: string[];
  moods: string[];
  creator?: string | null;
  artistId?: string | null;
  /** Same item as the page, which is never evidence for itself. */
  id: string;
}

export interface EvidenceTarget {
  id: string;
  genres: string[];
  moods: string[];
  creator?: string | null;
  artistId?: string | null;
}

export interface RatedEvidence {
  title: string;
  href: string;
  score: number;
  /** What this rated title shares with the page, in plain words. */
  shared: string;
}

/**
 * The user's own highly-rated titles that genuinely relate to this one: same
 * creator or artist first (a real identity match), then the most shared
 * genres and moods. Nothing is included on a coincidence of one broad tag
 * when stronger evidence exists.
 */
export function ratedEvidence(target: EvidenceTarget, rated: RatedTitle[], limit = 3): RatedEvidence[] {
  const genres = new Set(target.genres);
  const moods = new Set(target.moods);

  const scored = rated
    .filter((item) => item.id !== target.id && item.score >= 4)
    .map((item) => {
      const sameCreator = !!target.creator && item.creator === target.creator;
      const sameArtist = !!target.artistId && item.artistId === target.artistId;
      const sharedGenres = item.genres.filter((g) => genres.has(g));
      const sharedMoods = item.moods.filter((m) => moods.has(m));
      const weight = (sameCreator || sameArtist ? 10 : 0) + sharedGenres.length * 2 + sharedMoods.length + item.score / 10;

      let shared: string | null = null;
      if (sameCreator) shared = `Also by ${target.creator}`;
      else if (sameArtist) shared = "Same artist";
      else if (sharedGenres.length > 0 && sharedMoods.length > 0)
        shared = `${sharedGenres[0]}, ${sharedMoods[0].toLowerCase()}`;
      else if (sharedGenres.length > 0) shared = sharedGenres.slice(0, 2).join(", ");
      else if (sharedMoods.length > 1) shared = sharedMoods.slice(0, 2).join(", ").toLowerCase();

      return { item, weight, shared };
    })
    .filter((entry): entry is typeof entry & { shared: string } => entry.shared !== null)
    .sort((a, b) => b.weight - a.weight);

  return scored.slice(0, limit).map(({ item, shared }) => ({ title: item.title, href: item.href, score: item.score, shared }));
}

/* --- Series progress ------------------------------------------------------ */

export interface EpisodeRef {
  id: string;
  slug: string;
  title: string;
  season: number;
  episodeNumber: number;
}

export type NextEpisode =
  | { mode: "start"; episode: EpisodeRef }
  | { mode: "continue"; episode: EpisodeRef }
  | { mode: "rewatch"; episode: EpisodeRef };

/**
 * Where "Continue" leads: the first episode after the furthest one the user
 * has watched. Nothing watched means "Start"; everything watched means they
 * can rewatch from the top. Episodes must already be in air order.
 */
export function nextEpisode(episodes: EpisodeRef[], watchedIds: ReadonlySet<string>): NextEpisode | null {
  if (episodes.length === 0) return null;
  let furthest = -1;
  episodes.forEach((episode, index) => {
    if (watchedIds.has(episode.id)) furthest = index;
  });
  if (furthest === -1) return { mode: "start", episode: episodes[0] };
  if (furthest === episodes.length - 1) return { mode: "rewatch", episode: episodes[0] };
  return { mode: "continue", episode: episodes[furthest + 1] };
}

export function episodeCode(episode: Pick<EpisodeRef, "season" | "episodeNumber">): string {
  return `S${episode.season} · E${episode.episodeNumber}`;
}

/** The episodes either side of the current one, across season boundaries. */
export function episodeNeighbours<T extends EpisodeRef>(episodes: T[], currentId: string): { previous: T | null; next: T | null } {
  const index = episodes.findIndex((episode) => episode.id === currentId);
  if (index === -1) return { previous: null, next: null };
  return { previous: episodes[index - 1] ?? null, next: episodes[index + 1] ?? null };
}
