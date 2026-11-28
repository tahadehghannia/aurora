import type { ContentCard, ContentKind } from "@/types/content";

/**
 * Pure decisions behind the Home page: which experience a user gets, and which
 * sections have enough real data behind them to earn a place.
 *
 * Nothing here touches the database, so every rule that decides what Home
 * claims about a person is unit-testable. Home adapts to the user; it never
 * pretends to know more than the data says.
 */

/**
 * How much Home is allowed to personalize.
 *
 * - `new`: no signal at all. Home says so and helps the user start.
 * - `early`: onboarding picks or a handful of ratings. Recommendations are
 *   preference-based and the copy says where they came from.
 * - `active`: real behaviour. Most sections can appear.
 * - `mature`: enough history for identity, DNA and hybrid ranking to lead.
 */
export type HomeStage = "new" | "early" | "active" | "mature";

export interface StageInput {
  hasSignal: boolean;
  /** 1-5, from recommendations/maturity.ts. */
  maturityStage: number;
}

export function homeStage({ hasSignal, maturityStage }: StageInput): HomeStage {
  if (!hasSignal) return "new";
  if (maturityStage <= 2) return "early";
  if (maturityStage <= 4) return "active";
  return "mature";
}

/** Where the "For you" recommendations came from, in words the user can check. */
export function forYouSubtitle(stage: HomeStage, maturityStage: number): string {
  if (stage === "early") {
    return maturityStage === 1
      ? "From the genres and moods you picked when you joined."
      : "From your first few ratings and saves.";
  }
  return "Ranked from what you rate, save and watch.";
}

export function greetingFor(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** The n strongest positive entries of a weight map, strongest first. */
export function topEntries(weights: Map<string, number>, n: number): string[] {
  return [...weights.entries()]
    .filter(([, weight]) => weight > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key]) => key);
}

export function keyOfCard(card: Pick<ContentCard, "kind" | "id">): string {
  return `${card.kind}:${card.id}`;
}

/**
 * "Trending in your taste": what's trending, kept only where it shares a genre
 * with the user's strongest genres, and ordered by how many it shares.
 *
 * Returns an empty list when too few trending titles match. Home then falls
 * back to an honestly-labelled "Popular right now" instead of passing generic
 * trending off as personal.
 */
export function trendingInTaste(
  trending: ContentCard[],
  topGenres: string[],
  seenKeys: ReadonlySet<string>,
  { limit = 12, minimum = 4 }: { limit?: number; minimum?: number } = {}
): ContentCard[] {
  if (topGenres.length === 0) return [];
  const rank = new Map(topGenres.map((genre, index) => [genre, topGenres.length - index]));

  const matched = trending
    .filter((card) => !seenKeys.has(keyOfCard(card)))
    .map((card, order) => ({
      card,
      order,
      overlap: (card.genres ?? []).reduce((sum, genre) => sum + (rank.get(genre) ?? 0), 0),
    }))
    .filter((entry) => entry.overlap > 0)
    // Stable on trending order, so it stays a trending list, just a filtered one.
    .sort((a, b) => b.overlap - a.overlap || a.order - b.order)
    .map((entry) => entry.card)
    .slice(0, limit);

  return matched.length >= minimum ? matched : [];
}

/** Removes anything the user already has in their orbit. */
export function withoutSeen<T extends Pick<ContentCard, "kind" | "id">>(items: T[], seenKeys: ReadonlySet<string>): T[] {
  return items.filter((item) => !seenKeys.has(keyOfCard(item)));
}

/**
 * Drops titles an earlier section already showed, so scrolling keeps finding
 * something new. If that would leave a row too thin to be worth showing, the
 * row keeps its original list: a repeat is better than an empty shelf.
 */
export function excludeShown<T extends Pick<ContentCard, "kind" | "id">>(
  items: T[],
  shown: ReadonlySet<string>,
  minimum = 4
): T[] {
  const fresh = items.filter((item) => !shown.has(keyOfCard(item)));
  return fresh.length >= minimum ? fresh : items;
}

/** Which media kinds a list actually contains, in a stable display order. */
export type MediaFilter = "all" | "movie" | "tv_show" | "music";

const MUSIC_KINDS: ReadonlySet<ContentKind> = new Set(["album", "song", "artist"]);

export function mediaFilterOf(kind: ContentKind): Exclude<MediaFilter, "all"> | null {
  if (kind === "movie") return "movie";
  if (kind === "tv_show") return "tv_show";
  if (MUSIC_KINDS.has(kind)) return "music";
  return null;
}

/** Filter tabs worth showing: only kinds present, and only when there are at least two. */
export function availableFilters(items: Pick<ContentCard, "kind">[]): MediaFilter[] {
  const present = new Set(items.map((item) => mediaFilterOf(item.kind)).filter(Boolean));
  const ordered = (["movie", "tv_show", "music"] as const).filter((kind) => present.has(kind));
  return ordered.length >= 2 ? ["all", ...ordered] : [];
}

export function applyFilter<T extends Pick<ContentCard, "kind">>(items: T[], filter: MediaFilter): T[] {
  return filter === "all" ? items : items.filter((item) => mediaFilterOf(item.kind) === filter);
}

export interface SocialActivity {
  id: string;
  userId: string;
  userName: string;
  kind: "rated" | "saved" | "collection" | "playlist";
  card?: ContentCard;
  score?: number;
  createdAt: Date;
}

export interface SocialDiscovery {
  id: string;
  userName: string;
  action: "rated" | "saved";
  score?: number;
  card: ContentCard;
}

/**
 * Friends activity, but only where it leads to something the user could
 * discover: a strong rating or a save, on a title the user hasn't touched.
 * One entry per title and at most two per person, so Home never turns into
 * a feed of one friend's afternoon.
 */
export function socialDiscoveries(
  activity: SocialActivity[],
  seenKeys: ReadonlySet<string>,
  limit = 4
): SocialDiscovery[] {
  const perPerson = new Map<string, number>();
  const usedCards = new Set<string>();
  const result: SocialDiscovery[] = [];

  for (const item of activity) {
    if (!item.card) continue;
    if (item.kind !== "rated" && item.kind !== "saved") continue;
    if (item.kind === "rated" && (item.score ?? 0) < 4) continue;

    const key = keyOfCard(item.card);
    if (seenKeys.has(key) || usedCards.has(key)) continue;
    if ((perPerson.get(item.userId) ?? 0) >= 2) continue;

    usedCards.add(key);
    perPerson.set(item.userId, (perPerson.get(item.userId) ?? 0) + 1);
    result.push({ id: item.id, userName: item.userName, action: item.kind, score: item.score, card: item.card });
    if (result.length >= limit) break;
  }

  return result;
}

/**
 * The line that introduces "Step outside your usual". It names the user's real
 * strongest genre and the lead item's real genre, or says nothing specific.
 */
export function outsideFraming(topGenre: string | undefined, lead: Pick<ContentCard, "genres"> | undefined): string {
  const leadGenre = lead?.genres?.find((genre) => genre !== topGenre);
  if (topGenre && leadGenre) return `You usually lean ${topGenre.toLowerCase()}. This one is ${leadGenre.toLowerCase()}, and well loved.`;
  return "Well-loved picks from outside the genres you usually choose.";
}

/** Titles for "Keep exploring" come from recent behaviour first, all-time taste second. */
export function continueGenre(recentGenres: string[], allTimeGenres: string[]): { genre: string; recent: boolean } | null {
  if (recentGenres[0]) return { genre: recentGenres[0], recent: true };
  if (allTimeGenres[0]) return { genre: allTimeGenres[0], recent: false };
  return null;
}

export function slugify(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
