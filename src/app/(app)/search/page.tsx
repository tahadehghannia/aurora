import type { Metadata } from "next";
import { requireSession } from "@/lib/auth/session";
import { getTrending } from "@/lib/content/queries";
import { getHomeFoundation } from "@/lib/home/data";
import { trendingInTaste } from "@/lib/home/home-model";
import { getGenres } from "@/lib/search/service";
import { getRecentSearches, getTrendingSearches } from "@/lib/search/trending";
import { SearchExperience } from "@/components/search/search-experience";

export const metadata: Metadata = { title: "Search" };

/** The genres worth offering as a starting point, in the order people browse them. */
const BROWSE_GENRES = [
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Crime",
  "Romance",
  "Animation",
  "Documentary",
  "Horror",
  "Fantasy",
  "Pop",
  "Rock",
  "Hip-Hop",
  "Electronic",
  "Jazz",
  "Indie Rock",
];

interface SearchPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const session = await requireSession();
  const userId = session.user.id;
  const params = await searchParams;

  const [genres, trending, recent, foundation, popularPool] = await Promise.all([
    getGenres(),
    getTrendingSearches(),
    getRecentSearches(userId),
    getHomeFoundation(userId),
    getTrending(40),
  ]);

  // "Popular in your taste" only when enough popular titles genuinely match.
  const inTaste = trendingInTaste(popularPool, foundation.topGenres, foundation.seenKeys, { limit: 14 });
  const popular =
    inTaste.length > 0
      ? { title: "Popular in your taste", subtitle: "Trending on Aurora, in the genres you watch most.", items: inTaste }
      : { title: "Popular right now", subtitle: "What people on Aurora are watching and playing.", items: popularPool.slice(0, 14) };

  const byName = new Map(genres.map((g) => [g.name, g]));
  const browseGenres = BROWSE_GENRES.map((name) => byName.get(name)).filter((g): g is { name: string; slug: string } => !!g);

  const initialParams = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value])
  );

  return (
    <SearchExperience
      initialParams={initialParams}
      genres={genres}
      browseGenres={browseGenres}
      trending={trending}
      popular={popular}
      initialRecent={recent}
    />
  );
}
