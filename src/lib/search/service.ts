import "server-only";
import { cache } from "react";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db/prisma";
import { buildTasteSignal, type TasteSignal } from "@/lib/recommendations/signals";
import { getSimilarTo } from "@/lib/recommendations";
import { albumToCard, artistToCard, episodeToCard, movieToCard, showToCard, songToCard } from "@/lib/content/mappers";
import { CATALOG_MOODS } from "@/lib/mood/vocabulary";
import { formatRuntime, formatTrackTime } from "@/lib/detail/detail-model";
import { editDistance, normalize, parseQuery } from "@/lib/search/query";
import { didYouMean, matchTier, pickBestMatch, rankHit, type MatchTier } from "@/lib/search/rank";
import { CONTENT_ROUTE, type ContentCard } from "@/types/content";
import type {
  CategoryHit,
  PersonHit,
  SearchFilters,
  SearchGroup,
  SearchHit,
  SearchKind,
  SearchRequest,
  SearchResponse,
  SearchSort,
} from "@/lib/search/types";

/**
 * Aurora's search service:
 *
 *   query -> parse -> fuzzy candidates from the trigram index (per type)
 *         -> filters applied in the database -> normalised cards
 *         -> relevance ranking -> grouping, best match, suggestions
 *
 * Fuzzy matching runs in Postgres against GIN trigram indexes (see the
 * add_search_trigram_indexes migration), so a keystroke never scans the
 * catalogue in JavaScript. Filters are part of the database query, never a
 * pass over an already-truncated page of results.
 */

const CANDIDATES_PER_KIND = 120;
const GROUP_PREVIEW: Record<SearchKind, number> = { movie: 8, tv_show: 6, episode: 4, artist: 6, album: 6, song: 6 };
const PAGE_SIZE = 24;

/* --- Candidate retrieval (the only raw SQL) ------------------------------- */

type Candidate = {
  id: string;
  /** Best of whole-text and word-level similarity, used for ranking. */
  sim: number;
  /** Whole-text similarity only: the stricter test for a typo. */
  whole?: number;
  /** Best single-word similarity. */
  word?: number;
  via?: string;
};

const TEXT_COLUMN: Record<SearchKind, { table: string; column: string }> = {
  movie: { table: "movies", column: "title" },
  tv_show: { table: "tv_shows", column: "title" },
  episode: { table: "episodes", column: "title" },
  artist: { table: "artists", column: "name" },
  album: { table: "albums", column: "title" },
  song: { table: "songs", column: "title" },
};

/**
 * Rows whose text is similar to the query: trigram similarity for typos,
 * word similarity for partial titles, and a plain substring match so very
 * short queries (too few trigrams) still find prefixes.
 */
async function fuzzyIds(table: string, column: string, q: string, limit = CANDIDATES_PER_KIND): Promise<Candidate[]> {
  const t = Prisma.raw(`"${table}"`);
  const c = Prisma.raw(`"${column}"`);
  const rows = await prisma.$queryRaw<{ id: string; whole: number; word: number }[]>(Prisma.sql`
    SELECT id,
      similarity(aurora_search_norm(${c}), aurora_search_norm(${q}))::float AS whole,
      word_similarity(aurora_search_norm(${q}), aurora_search_norm(${c}))::float AS word
    FROM ${t}
    WHERE aurora_search_norm(${c}) % aurora_search_norm(${q})
       OR aurora_search_norm(${q}) <% aurora_search_norm(${c})
       OR aurora_search_norm(${c}) LIKE '%' || aurora_search_norm(${q}) || '%'
    ORDER BY GREATEST(similarity(aurora_search_norm(${c}), aurora_search_norm(${q})),
                      word_similarity(aurora_search_norm(${q}), aurora_search_norm(${c}))) DESC
    LIMIT ${limit}
  `);
  return rows.map((r) => {
    const whole = Number(r.whole);
    const word = Number(r.word);
    return { id: r.id, sim: Math.max(whole, word), whole, word };
  });
}

async function fuzzyPeople(q: string): Promise<{ name: string; role: "director" | "creator"; count: number; sim: number }[]> {
  return prisma.$queryRaw(Prisma.sql`
    SELECT name, role, count::int AS count, sim::float AS sim FROM (
      SELECT director AS name, 'director' AS role, count(*) AS count,
        max(GREATEST(similarity(aurora_search_norm(director), aurora_search_norm(${q})),
                     word_similarity(aurora_search_norm(${q}), aurora_search_norm(director)))) AS sim
      FROM movies
      WHERE director IS NOT NULL AND (aurora_search_norm(director) % aurora_search_norm(${q}) OR aurora_search_norm(${q}) <% aurora_search_norm(director))
      GROUP BY director
      UNION ALL
      SELECT creator AS name, 'creator' AS role, count(*) AS count,
        max(GREATEST(similarity(aurora_search_norm(creator), aurora_search_norm(${q})),
                     word_similarity(aurora_search_norm(${q}), aurora_search_norm(creator)))) AS sim
      FROM tv_shows
      WHERE creator IS NOT NULL AND (aurora_search_norm(creator) % aurora_search_norm(${q}) OR aurora_search_norm(${q}) <% aurora_search_norm(creator))
      GROUP BY creator
    ) people
    ORDER BY sim DESC
    LIMIT 6
  `);
}

/* --- Filters, expressed as Prisma where-clauses --------------------------- */

const getGenreName = cache(async (slug: string) => (await prisma.genre.findUnique({ where: { slug }, select: { name: true } }))?.name ?? null);

export const getGenres = cache(() => prisma.genre.findMany({ orderBy: { name: "asc" }, select: { name: true, slug: true } }));

/** Which kinds a filter set can apply to. A year filter can't include artists, who have no year. */
function kindsFor(filters: SearchFilters): SearchKind[] {
  if (filters.type) return [filters.type];
  if (filters.creator) return ["movie", "tv_show"];
  const kinds: SearchKind[] = ["movie", "tv_show", "episode", "artist", "album", "song"];
  return kinds.filter((kind) => {
    if (kind === "artist" && (filters.yearFrom || filters.yearTo || filters.minStars)) return false;
    return true;
  });
}

function yearRange(filters: SearchFilters) {
  if (!filters.yearFrom && !filters.yearTo) return undefined;
  return { ...(filters.yearFrom ? { gte: filters.yearFrom } : {}), ...(filters.yearTo ? { lte: filters.yearTo } : {}) };
}

/**
 * Music popularity in the catalogue sits between 50 and 100 (median ~90);
 * screen popularity spans 0-100 (median ~48). Rescaled onto one range so the
 * popularity tie-breaker doesn't always favour songs over films.
 */
const musicPopularity = (value: number) => Math.max(0, Math.min(100, (value - 50) * 2));

/** The catalogue stores screen ratings out of 10 and music out of 5. */
const screenRating = (stars?: number) => (stars ? { gte: stars * 2 } : undefined);
const musicRating = (stars?: number) => (stars ? { gte: stars } : undefined);

/* --- Loading and normalising each kind ------------------------------------ */

interface Loaded {
  card: ContentCard;
  kind: SearchKind;
  text: string;
  popularity: number;
  year?: number;
  ratingStars: number;
  detail?: string;
}

async function loadKind(kind: SearchKind, ids: string[], filters: SearchFilters, genreName: string | null): Promise<Loaded[]> {
  if (ids.length === 0) return [];
  const years = yearRange(filters);
  const genreSome = filters.genre ? { genres: { some: { slug: filters.genre } } } : {};

  switch (kind) {
    case "movie": {
      const rows = await prisma.movie.findMany({
        where: {
          id: { in: ids },
          ...genreSome,
          ...(years ? { releaseYear: years } : {}),
          ...(filters.minStars ? { communityRating: screenRating(filters.minStars) } : {}),
          ...(filters.creator ? { director: filters.creator } : {}),
        },
        include: { genres: true },
      });
      return rows.map((m) => ({
        card: movieToCard(m),
        kind,
        text: m.title,
        popularity: m.popularity,
        year: m.releaseYear,
        ratingStars: m.communityRating / 2,
        detail: [String(m.releaseYear), formatRuntime(m.runtimeMin), m.genres.slice(0, 2).map((g) => g.name).join(", ")].filter(Boolean).join(" · "),
      }));
    }
    case "tv_show": {
      const rows = await prisma.tVShow.findMany({
        where: {
          id: { in: ids },
          ...genreSome,
          ...(years ? { firstAirYear: years } : {}),
          ...(filters.minStars ? { communityRating: screenRating(filters.minStars) } : {}),
          ...(filters.creator ? { creator: filters.creator } : {}),
        },
        include: { genres: true },
      });
      return rows.map((s) => ({
        card: showToCard(s),
        kind,
        text: s.title,
        popularity: s.popularity,
        year: s.firstAirYear,
        ratingStars: s.communityRating / 2,
        detail: [String(s.firstAirYear), `${s.seasonCount} season${s.seasonCount === 1 ? "" : "s"}`, s.genres.slice(0, 2).map((g) => g.name).join(", ")].filter(Boolean).join(" · "),
      }));
    }
    case "episode": {
      const rows = await prisma.episode.findMany({
        where: {
          id: { in: ids },
          ...(filters.genre ? { show: { genres: { some: { slug: filters.genre } } } } : {}),
          ...(years ? { airDate: { ...(years.gte ? { gte: new Date(Date.UTC(years.gte, 0, 1)) } : {}), ...(years.lte ? { lte: new Date(Date.UTC(years.lte, 11, 31)) } : {}) } } : {}),
          ...(filters.minStars ? { communityRating: screenRating(filters.minStars) } : {}),
        },
        include: { show: true },
      });
      return rows.map((e) => ({
        card: episodeToCard(e),
        kind,
        text: e.title,
        popularity: e.show.popularity * 0.5,
        year: e.airDate?.getUTCFullYear(),
        ratingStars: e.communityRating / 2,
        detail: `${e.show.title} · S${e.season} E${e.episodeNumber}`,
      }));
    }
    case "artist": {
      const rows = await prisma.artist.findMany({
        where: { id: { in: ids }, ...(genreName ? { genres: { has: genreName } } : {}) },
      });
      // The catalogue holds some artists twice (one per provider); keep the stronger entry.
      const byName = new Map<string, (typeof rows)[number]>();
      for (const artist of rows) {
        const key = normalize(artist.name);
        const existing = byName.get(key);
        if (!existing || artist.popularity > existing.popularity) byName.set(key, artist);
      }
      return [...byName.values()].map((a) => ({
        card: artistToCard(a),
        kind,
        text: a.name,
        popularity: musicPopularity(a.popularity),
        ratingStars: 0,
        detail: a.genres.slice(0, 2).join(", ") || "Artist",
      }));
    }
    case "album": {
      const rows = await prisma.album.findMany({
        where: {
          id: { in: ids },
          ...genreSome,
          ...(years ? { releaseYear: years } : {}),
          ...(filters.minStars ? { communityRating: musicRating(filters.minStars) } : {}),
        },
        include: { genres: true, artist: true },
      });
      // The same release can exist under two copies of an artist; show it once.
      const albums = new Map<string, (typeof rows)[number]>();
      for (const album of rows) {
        const key = `${normalize(album.title)}|${normalize(album.artist.name)}`;
        const existing = albums.get(key);
        if (!existing || album.popularity > existing.popularity) albums.set(key, album);
      }
      return [...albums.values()].map((al) => ({
        card: albumToCard(al),
        kind,
        text: al.title,
        popularity: musicPopularity(al.popularity),
        year: al.releaseYear,
        ratingStars: al.communityRating,
        detail: `${al.artist.name} · ${al.releaseYear}`,
      }));
    }
    case "song": {
      const rows = await prisma.song.findMany({
        where: {
          id: { in: ids },
          ...genreSome,
          ...(years ? { album: { releaseYear: years } } : {}),
          ...(filters.minStars ? { communityRating: musicRating(filters.minStars) } : {}),
        },
        include: { genres: true, artist: true, album: true },
      });
      // Some songs exist twice (single and album release); one per title and artist.
      const unique = new Map<string, (typeof rows)[number]>();
      for (const song of rows) {
        const key = `${normalize(song.title)}|${normalize(song.artist.name)}`;
        const existing = unique.get(key);
        if (!existing || song.popularity > existing.popularity) unique.set(key, song);
      }
      return [...unique.values()].map((s) => ({
        card: songToCard(s),
        kind,
        text: s.title,
        popularity: musicPopularity(s.popularity),
        year: s.album?.releaseYear,
        ratingStars: s.communityRating,
        detail: [s.artist.name, s.album?.title, formatTrackTime(s.durationSec)].filter(Boolean).join(" · "),
      }));
    }
  }
}

/* --- Candidates for one kind, including matches through a related name ---- */

async function candidatesFor(kind: SearchKind, q: string, filters: SearchFilters): Promise<Map<string, Candidate>> {
  const out = new Map<string, Candidate>();

  // With a creator filter, the creator is the query: take their titles whole.
  if (filters.creator) {
    const rows =
      kind === "movie"
        ? await prisma.movie.findMany({ where: { director: filters.creator }, select: { id: true } })
        : await prisma.tVShow.findMany({ where: { creator: filters.creator }, select: { id: true } });
    rows.forEach((r) => out.set(r.id, { id: r.id, sim: 0.5, via: `By ${filters.creator}` }));
    return out;
  }

  const { table, column } = TEXT_COLUMN[kind];
  for (const c of await fuzzyIds(table, column, q)) out.set(c.id, c);

  // Entity matches: a director's films for "nolan", an artist's releases for "radiohead".
  const related = async (rows: { id: string }[], via: string) => {
    for (const row of rows) if (!out.has(row.id)) out.set(row.id, { id: row.id, sim: 0, via });
  };
  if (kind === "movie" || kind === "tv_show") {
    const people = (await fuzzyPeople(q)).filter((p) => isNameMatch(q, p.name, p.sim) && p.role === (kind === "movie" ? "director" : "creator"));
    for (const person of people.slice(0, 2)) {
      const rows =
        kind === "movie"
          ? await prisma.movie.findMany({ where: { director: person.name }, select: { id: true }, take: 30 })
          : await prisma.tVShow.findMany({ where: { creator: person.name }, select: { id: true }, take: 30 });
      await related(rows, `${kind === "movie" ? "Directed" : "Created"} by ${person.name}`);
    }
  }
  if (kind === "album" || kind === "song") {
    const artists = await fuzzyIds("artists", "name", q, 6);
    if (artists.length > 0) {
      const sims = new Map(artists.map((a) => [a.id, a.sim]));
      const artistRows = (await prisma.artist.findMany({ where: { id: { in: artists.map((a) => a.id) } }, select: { id: true, name: true } })).filter(
        (artist) => isNameMatch(q, artist.name, sims.get(artist.id) ?? 0)
      );
      for (const artist of artistRows) {
        const rows =
          kind === "album"
            ? await prisma.album.findMany({ where: { artistId: artist.id }, select: { id: true }, take: 30 })
            : await prisma.song.findMany({ where: { artistId: artist.id }, select: { id: true }, orderBy: { popularity: "desc" }, take: 30 });
        await related(rows, `By ${artist.name}`);
      }
    }
  }
  return out;
}

/**
 * A person or artist counts as matched when the query names them (whole
 * word or prefix), or is a very close typo of the name. Loose trigram overlap
 * isn't enough: "dark" must not pull in Frank Darabont's films.
 */
function isNameMatch(q: string, name: string, similarity: number): boolean {
  const tier = matchTier(q, name);
  return tier !== "fuzzy" && tier !== "contains" ? true : similarity >= 0.7;
}

/** How close a fuzzy match must be to stay: short queries share trigrams by accident. */
function fuzzyFloor(q: string): number {
  const length = normalize(q).length;
  if (length <= 4) return 0.6;
  if (length <= 7) return 0.45;
  return 0.35;
}

/**
 * A fuzzy match is kept only when it plausibly is what the user was typing:
 * the whole text is close, or (for longer queries) one word of it is very
 * close. Shared letter-triples inside unrelated words don't qualify.
 */
function isTypoMatch(q: string, candidate: Candidate | undefined): boolean {
  if (!candidate) return false;
  const floor = fuzzyFloor(q);
  if ((candidate.whole ?? candidate.sim) >= floor) return true;
  return normalize(q).length >= 5 && (candidate.word ?? 0) >= 0.75;
}

/* --- Taste, as a tie-breaker only ------------------------------------------ */

function tasteAffinity(card: ContentCard, signal: TasteSignal | null): number {
  if (!signal?.hasSignal) return 0;
  const genres = (card.genres ?? []).reduce((sum, g) => sum + Math.max(0, signal.genreWeights.get(g) ?? 0), 0);
  const artist = card.artistId ? Math.max(0, signal.artistWeights.get(card.artistId) ?? 0) : 0;
  return Math.min(1, (genres + artist * 1.5) / 8);
}

/* --- Sorting --------------------------------------------------------------- */

function sortHits<T extends SearchHit & { loaded: Loaded }>(hits: T[], sort: SearchSort): T[] {
  const by: Record<SearchSort, (a: T, b: T) => number> = {
    relevance: (a, b) => b.score - a.score,
    popularity: (a, b) => b.loaded.popularity - a.loaded.popularity || b.score - a.score,
    rating: (a, b) => b.loaded.ratingStars - a.loaded.ratingStars || b.score - a.score,
    newest: (a, b) => (b.loaded.year ?? -Infinity) - (a.loaded.year ?? -Infinity) || b.score - a.score,
    oldest: (a, b) => (a.loaded.year ?? Infinity) - (b.loaded.year ?? Infinity) || b.score - a.score,
  };
  return hits.sort(by[sort]);
}

/* --- People and categories ------------------------------------------------ */

async function findPeople(q: string): Promise<PersonHit[]> {
  const rows = await fuzzyPeople(q);
  const byName = new Map<string, PersonHit & { sim: number }>();
  for (const row of rows) {
    if (!isNameMatch(q, row.name, row.sim)) continue;
    const role = row.role === "director" ? "Director" : "Series creator";
    const existing = byName.get(row.name);
    if (existing) {
      existing.role = "Director and series creator";
      existing.titleCount += row.count;
    } else {
      byName.set(row.name, { name: row.name, role, titleCount: row.count, sim: row.sim });
    }
  }
  return [...byName.values()].sort((a, b) => b.sim - a.sim).slice(0, 3).map(({ name, role, titleCount }) => ({ name, role, titleCount }));
}

async function findCategories(q: string): Promise<CategoryHit[]> {
  const text = normalize(q);
  if (text.length < 3) return [];
  const close = (label: string) => {
    const l = normalize(label);
    return l === text || l.startsWith(text) || editDistance(l, text) <= (text.length > 5 ? 2 : 1);
  };
  const genres = (await getGenres())
    .filter((g) => close(g.name))
    .slice(0, 2)
    .map((g): CategoryHit => ({ type: "genre", label: g.name, href: `/discover?genre=${g.slug}`, exact: normalize(g.name) === text }));
  const moods = CATALOG_MOODS.filter((m) => close(m))
    .slice(0, 2)
    .map((m): CategoryHit => ({ type: "mood", label: m, href: `/discover?mood=${encodeURIComponent(m)}`, exact: normalize(m) === text }));
  return [...genres, ...moods];
}

/**
 * Searching a genre by name ("sci-fi") means "show me that genre". When the
 * query is exactly a genre, its best-loved titles are shown as their own
 * clearly labelled block, separate from title matches.
 */
async function spotlightFor(categories: CategoryHit[], filters: SearchFilters): Promise<SearchResponse["genreSpotlight"]> {
  if (filters.type || filters.creator) return null;
  const genre = categories.find((c) => c.type === "genre" && c.exact);
  if (!genre) return null;
  const slug = genre.href.split("genre=")[1];
  const [movies, shows, albums] = await Promise.all([
    prisma.movie.findMany({ where: { genres: { some: { slug } } }, orderBy: [{ popularity: "desc" }], take: 8, include: { genres: true } }),
    prisma.tVShow.findMany({ where: { genres: { some: { slug } } }, orderBy: [{ popularity: "desc" }], take: 4, include: { genres: true } }),
    prisma.album.findMany({ where: { genres: { some: { slug } } }, orderBy: [{ popularity: "desc" }], take: 4, include: { genres: true, artist: true } }),
  ]);
  const items = [...movies.map(movieToCard), ...shows.map(showToCard), ...albums.map(albumToCard)];
  return items.length > 0 ? { genre: genre.label, href: genre.href, items } : null;
}

/* --- The public API --------------------------------------------------------- */

export async function searchCatalog(request: SearchRequest, userId: string | null): Promise<SearchResponse> {
  const parsed = parseQuery(request.query);
  const sort = request.sort ?? "relevance";
  const limit = Math.min(request.limit ?? PAGE_SIZE, 48);
  const page = Math.max(1, request.page ?? 1);
  const filters: SearchFilters = {
    type: request.type,
    genre: request.genre,
    yearFrom: request.yearFrom,
    yearTo: request.yearTo,
    minStars: request.minStars,
    creator: request.creator,
  };

  const empty: SearchResponse = {
    query: parsed.raw,
    bestMatch: null,
    groups: [],
    people: [],
    categories: [],
    didYouMean: null,
    discovery: { detected: parsed.discovery, moods: parsed.moods },
    similarTo: null,
    genreSpotlight: null,
    counts: {},
    page: null,
    total: 0,
  };
  // "Something like X" searches for X; everything else searches the words given.
  const q = parsed.likeTarget ?? parsed.raw;
  if (normalize(q).length === 0 && !filters.creator) return empty;

  const [signal, genreName] = await Promise.all([
    userId ? buildTasteSignal(userId) : Promise.resolve(null),
    filters.genre ? getGenreName(filters.genre) : Promise.resolve(null),
  ]);

  const kinds = kindsFor(filters);
  const perKind = await Promise.all(
    kinds.map(async (kind) => {
      const candidates = await candidatesFor(kind, q, filters);
      const loaded = await loadKind(kind, [...candidates.keys()], filters, genreName);
      const hits = loaded.map((item) => {
        const candidate = candidates.get(item.card.id);
        const ranked = rankHit({
          query: q,
          matchedText: item.text,
          similarity: candidate?.sim ?? 0,
          popularity: item.popularity,
          tasteAffinity: tasteAffinity(item.card, signal),
          viaRelation: !!candidate?.via && matchTier(q, item.text) === "fuzzy" && (candidate?.sim ?? 0) < 0.3,
        });
        return {
          card: item.card,
          kind,
          score: ranked.score,
          tier: ranked.tier,
          matchedVia: ranked.tier === "related" ? candidate?.via : undefined,
          detail: item.detail,
          loaded: item,
          similarity: candidate?.sim ?? 0,
          typoLike: isTypoMatch(q, candidate),
        };
      });
      // Weak fuzzy noise out: keep literal matches, relations, and close typos.
      // A mood description isn't a misspelt title, so it keeps literal matches only.
      const kept = hits.filter((h) => h.tier !== "fuzzy" || (!parsed.discovery && h.typoLike));
      return { kind, hits: sortHits(kept, sort), all: hits };
    })
  );

  const everything = perKind.flatMap((k) => k.hits);
  const [people, categories] = filters.type || filters.creator ? [[], []] : await Promise.all([findPeople(q), findCategories(q)]);

  const strip = (h: (typeof everything)[number]): SearchHit => ({
    card: h.card,
    kind: h.kind,
    score: h.score,
    tier: h.tier,
    matchedVia: h.matchedVia,
    detail: h.detail,
  });

  const bestRaw = sort === "relevance" && !filters.creator ? pickBestMatch(everything) : null;
  const bestMatch = bestRaw ? strip(bestRaw) : null;

  let groups: SearchGroup[];
  let pageInfo: SearchResponse["page"] = null;
  if (filters.type) {
    const only = perKind[0];
    const start = (page - 1) * limit;
    groups = [{ kind: only.kind, total: only.hits.length, hits: only.hits.slice(start, start + limit).map(strip) }];
    pageInfo = { page, total: only.hits.length, hasMore: start + limit < only.hits.length };
  } else {
    groups = perKind
      .map((k) => ({
        kind: k.kind,
        total: k.hits.length,
        // The best match leads the page; its group doesn't repeat it.
        hits: k.hits
          .filter((h) => !(bestMatch && h.card.id === bestMatch.card.id && h.kind === bestMatch.kind))
          .slice(0, GROUP_PREVIEW[k.kind])
          .map(strip),
        top: k.hits[0]?.score ?? 0,
      }))
      // The most relevant kind of thing comes first; nothing is forced in.
      .filter((group) => group.hits.length > 0)
      .sort((a, b) => b.top - a.top)
      .map((group) => ({ kind: group.kind, total: group.total, hits: group.hits }));
  }

  const correction = parsed.discovery ? null : didYouMean(
    q,
    perKind.flatMap((k) => k.all.map((h) => ({ text: h.loaded.text, similarity: h.similarity, tier: h.tier as MatchTier })))
  );

  let similarTo: SearchResponse["similarTo"] = null;
  if (parsed.likeTarget && bestRaw && (bestRaw.kind === "movie" || bestRaw.kind === "tv_show" || bestRaw.kind === "album")) {
    const items = await getSimilarTo(bestRaw.kind, bestRaw.card.id, 12);
    similarTo = { title: bestRaw.card.title, href: `/${CONTENT_ROUTE[bestRaw.kind]}/${bestRaw.card.slug}`, items };
  }

  return {
    ...empty,
    bestMatch,
    groups,
    people,
    categories,
    didYouMean: correction,
    similarTo,
    genreSpotlight: await spotlightFor(categories, filters),
    counts: Object.fromEntries(perKind.filter((k) => k.hits.length > 0).map((k) => [k.kind, k.hits.length])),
    page: pageInfo,
    total: everything.length,
  };
}

/** The small, fast set shown under the input while typing. */
export async function suggest(query: string, userId: string | null) {
  const result = await searchCatalog({ query, limit: 6 }, userId);
  const hits = [result.bestMatch, ...result.groups.flatMap((g) => g.hits)]
    .filter((h): h is SearchHit => h !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
  return { hits, people: result.people.slice(0, 1), categories: result.categories.slice(0, 2), didYouMean: result.didYouMean };
}
