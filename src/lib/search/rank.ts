import { editDistance, normalize } from "@/lib/search/query";

/**
 * Search relevance. The order of evidence is fixed and personalization sits
 * at the bottom of it:
 *
 *   1. exact title          4. the query found inside the title
 *   2. title starts with it 5. fuzzy (typo-tolerant) similarity
 *   3. a word starts with it
 *
 * then, only to break near-ties, popularity and the user's own taste. The
 * tiers are 10+ points apart and the two bonuses together can add at most
 * 8, so taste can reorder equally relevant results but can never lift a
 * weaker match above a stronger one. Searching "Interstellar" returns
 * Interstellar first, whatever the user usually watches.
 */

export type MatchTier = "exact" | "prefix" | "word" | "contains" | "fuzzy" | "related";

const TIER_SCORE: Record<MatchTier, number> = {
  exact: 100,
  prefix: 88,
  word: 78,
  contains: 66,
  fuzzy: 0, // scaled by similarity below
  related: 30,
};

export const MAX_POPULARITY_BONUS = 4;
export const MAX_TASTE_BONUS = 4;

export function matchTier(query: string, candidate: string): MatchTier {
  const q = normalize(query);
  const c = normalize(candidate);
  if (!q || !c) return "fuzzy";
  if (c === q) return "exact";
  // Leading articles don't count: "the dark knight" starts with "dark knight".
  const bare = c.replace(/^(the|a|an) /, "");
  if (c.startsWith(q) || bare.startsWith(q)) return "prefix";
  if (` ${c}`.includes(` ${q}`)) return "word";
  if (c.includes(q)) return "contains";
  return "fuzzy";
}

export interface RankInput {
  query: string;
  /** The text that matched: a title, or an artist/creator name. */
  matchedText: string;
  /** Trigram similarity from the database, 0-1. */
  similarity: number;
  /** 0-100. */
  popularity?: number;
  /** 0-1, how strongly this fits the user's measured taste. */
  tasteAffinity?: number;
  /** Matched through a related field (artist name on an album), not its own title. */
  viaRelation?: boolean;
}

export interface Ranked {
  score: number;
  tier: MatchTier;
}

export function rankHit({ query, matchedText, similarity, popularity = 0, tasteAffinity = 0, viaRelation = false }: RankInput): Ranked {
  const tier = viaRelation ? "related" : matchTier(query, matchedText);
  // Fuzzy matches score by closeness, capped below the weakest literal tier.
  const base = tier === "fuzzy" ? Math.min(TIER_SCORE.contains - 10, similarity * 70) : TIER_SCORE[tier];
  const popularityBonus = (Math.max(0, Math.min(100, popularity)) / 100) * MAX_POPULARITY_BONUS;
  const tasteBonus = Math.max(0, Math.min(1, tasteAffinity)) * MAX_TASTE_BONUS;
  return { score: base + popularityBonus + tasteBonus, tier };
}

/**
 * The single result confident enough to lead the page: an exact or prefix
 * match that isn't tied with another result of the same strength.
 */
export function pickBestMatch<T extends { score: number; tier: MatchTier }>(ranked: T[]): T | null {
  const [top, second] = [...ranked].sort((a, b) => b.score - a.score);
  if (!top) return null;
  if (top.tier === "exact") return top;
  if (top.tier === "prefix" && (!second || second.tier !== "prefix" || top.score - second.score >= 3)) return top;
  return null;
}

/**
 * "Did you mean": offered only when nothing matched literally and one title
 * is a plausible correction: close by trigrams and by edit distance.
 */
export function didYouMean(query: string, candidates: { text: string; similarity: number; tier: MatchTier }[]): string | null {
  if (candidates.some((c) => c.tier !== "fuzzy" && c.tier !== "related")) return null;
  const q = normalize(query);
  const best = candidates
    .filter((c) => c.similarity >= 0.35)
    .map((c) => ({ ...c, distance: editDistance(q, normalize(c.text)) }))
    .filter((c) => c.distance > 0 && c.distance <= Math.max(2, Math.ceil(q.length * 0.34)))
    .sort((a, b) => a.distance - b.distance || b.similarity - a.similarity)[0];
  return best?.text ?? null;
}
