import "server-only";
import { prisma } from "@/lib/db/prisma";
import { normalize } from "@/lib/search/query";

const WINDOW_DAYS = 14;
/** A search is "trending" only when several different people made it. */
const MIN_PEOPLE = 2;
const LIMIT = 8;

/**
 * Searches several members made in the last two weeks, ranked by how many
 * people searched them. Returns nothing rather than a list of one person's
 * habits when there isn't enough activity to call anything a trend.
 */
const TRENDING_TTL_MS = 5 * 60 * 1000;
let trendingCache: { at: number; value: Promise<string[]> } | null = null;

/** The same for everyone and slow to change, so computed at most every five minutes. */
export function getTrendingSearches(): Promise<string[]> {
  if (trendingCache && Date.now() - trendingCache.at < TRENDING_TTL_MS) return trendingCache.value;
  const value = computeTrendingSearches();
  trendingCache = { at: Date.now(), value };
  value.catch(() => {
    trendingCache = null;
  });
  return value;
}

async function computeTrendingSearches(): Promise<string[]> {
  const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const rows = await prisma.searchHistory.findMany({
    where: { createdAt: { gte: since } },
    select: { query: true, userId: true },
    orderBy: { createdAt: "desc" },
    take: 2000,
  });

  const byQuery = new Map<string, { display: string; people: Set<string> }>();
  for (const row of rows) {
    const key = normalize(row.query);
    if (key.length < 2) continue;
    const entry = byQuery.get(key) ?? { display: row.query.trim(), people: new Set<string>() };
    entry.people.add(row.userId);
    byQuery.set(key, entry);
  }

  const popular = [...byQuery.entries()]
    .filter(([key, entry]) => entry.people.size >= MIN_PEOPLE && key.length >= 3 && !STOPWORDS.has(key))
    .sort((a, b) => b[1].people.size - a[1].people.size)
    .slice(0, LIMIT * 3);

  // Only searches that actually lead somewhere: a trend for a query with no
  // results would be an invitation to a dead end.
  const checked = await Promise.all(popular.map(async ([key, entry]) => ((await matchesCatalogue(key)) ? entry.display : null)));
  return checked.filter((q): q is string => q !== null).slice(0, LIMIT);
}

const STOPWORDS = new Set(["the", "and", "a", "an", "of", "to", "in", "for", "on", "with", "test"]);

async function matchesCatalogue(normalized: string): Promise<boolean> {
  const pattern = `%${normalized}%`;
  const rows = await prisma.$queryRaw<{ found: boolean }[]>`
    SELECT EXISTS (SELECT 1 FROM movies WHERE aurora_search_norm(title) LIKE ${pattern})
        OR EXISTS (SELECT 1 FROM tv_shows WHERE aurora_search_norm(title) LIKE ${pattern})
        OR EXISTS (SELECT 1 FROM artists WHERE aurora_search_norm(name) LIKE ${pattern})
        OR EXISTS (SELECT 1 FROM albums WHERE aurora_search_norm(title) LIKE ${pattern})
        OR EXISTS (SELECT 1 FROM songs WHERE aurora_search_norm(title) LIKE ${pattern}) AS found`;
  return rows[0]?.found ?? false;
}

/** The user's recent searches, newest first, one per distinct query. */
export async function getRecentSearches(userId: string, limit = 8): Promise<string[]> {
  const rows = await prisma.searchHistory.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { query: true },
  });
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const { query } of rows) {
    const key = normalize(query);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(query);
    if (unique.length >= limit) break;
  }
  return unique;
}
