import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { buildTasteSignal } from "@/lib/recommendations/signals";
import { getTasteMatches } from "@/lib/taste/taste-match";
import { songToCard, artistToCard, albumToCard } from "@/lib/content/mappers";
import { topEntries } from "@/lib/home/home-model";
import { CONTENT_TYPE_MAP, type ContentCard, type ContentKind } from "@/types/content";
import { matchTaste, ratedEvidence, type RatedEvidence, type RatedTitle, type TasteMatchResult } from "@/lib/detail/detail-model";

/**
 * The viewer-side facts a detail page needs. Everything here reads the user's
 * real ratings, saves and history; nothing is inferred beyond what the
 * recommendation engine already computes.
 */

export interface ViewerTaste {
  hasSignal: boolean;
  topMoods: string[];
  topGenres: string[];
}

export const getViewerTaste = cache(async (userId: string): Promise<ViewerTaste> => {
  const signal = await buildTasteSignal(userId);
  return {
    hasSignal: signal.hasSignal,
    topMoods: topEntries(signal.moodWeights, 5),
    topGenres: topEntries(signal.genreWeights, 5),
  };
});

const RATED_INCLUDE = {
  movie: { include: { genres: true } },
  show: { include: { genres: true } },
  album: { include: { genres: true } },
  song: { include: { genres: true, album: true } },
  artist: true,
} as const;

/** The user's own 4-star-and-up ratings, shaped as evidence candidates. */
export const getRatedTitles = cache(async (userId: string): Promise<RatedTitle[]> => {
  const rows = await prisma.rating.findMany({
    where: { userId, score: { gte: 4 } },
    include: RATED_INCLUDE,
    orderBy: { updatedAt: "desc" },
    take: 80,
  });

  const result: RatedTitle[] = [];
  for (const row of rows) {
    if (row.movie) {
      result.push({
        id: row.movie.id,
        kind: "movie",
        title: row.movie.title,
        href: `/movie/${row.movie.slug}`,
        score: row.score,
        genres: row.movie.genres.map((g) => g.name),
        moods: row.movie.moods,
        creator: row.movie.director,
      });
    } else if (row.show) {
      result.push({
        id: row.show.id,
        kind: "tv_show",
        title: row.show.title,
        href: `/show/${row.show.slug}`,
        score: row.score,
        genres: row.show.genres.map((g) => g.name),
        moods: row.show.moods,
        creator: row.show.creator,
      });
    } else if (row.album) {
      result.push({
        id: row.album.id,
        kind: "album",
        title: row.album.title,
        href: `/album/${row.album.slug}`,
        score: row.score,
        genres: row.album.genres.map((g) => g.name),
        moods: row.album.moods,
        artistId: row.album.artistId,
      });
    } else if (row.song) {
      result.push({
        id: row.song.id,
        kind: "song",
        title: row.song.title,
        href: `/song/${row.song.slug}`,
        score: row.score,
        genres: row.song.genres.map((g) => g.name),
        moods: row.song.moods,
        artistId: row.song.artistId,
      });
    } else if (row.artist) {
      result.push({
        id: row.artist.id,
        kind: "artist",
        title: row.artist.name,
        href: `/artist/${row.artist.slug}`,
        score: row.score,
        genres: row.artist.genres,
        moods: row.artist.moods,
        artistId: row.artist.id,
      });
    }
  }
  return result;
});

/* --- Your connection ------------------------------------------------------ */

export interface ConnectionTarget {
  id: string;
  kind: ContentKind;
  genres: string[];
  creator?: string | null;
  artistId?: string | null;
  artistName?: string | null;
}

/**
 * Countable sentences about the user's history with this kind of thing.
 * Each one is only returned when its count is high enough to mean something.
 */
export async function getConnectionFacts(userId: string, target: ConnectionTarget): Promise<string[]> {
  const [rated, taste, listens, savedByCreator] = await Promise.all([
    getRatedTitles(userId),
    getViewerTaste(userId),
    target.artistId
      ? prisma.listeningHistory.count({
          where: { userId, OR: [{ song: { artistId: target.artistId } }, { album: { artistId: target.artistId } }] },
        })
      : Promise.resolve(0),
    target.creator
      ? prisma.savedItem.count({
          where: {
            userId,
            OR: [{ movie: { director: target.creator } }, { show: { creator: target.creator } }],
            NOT: { contentId: target.id },
          },
        })
      : Promise.resolve(0),
  ]);

  const facts: string[] = [];
  const others = rated.filter((r) => r.id !== target.id);

  if (target.creator) {
    const byCreator = others.filter((r) => r.creator === target.creator).length;
    if (byCreator > 0) facts.push(`You rated ${byCreator === 1 ? "another title" : `${byCreator} other titles`} by ${target.creator} 4 stars or higher.`);
    else if (savedByCreator > 0) facts.push(`You've saved ${savedByCreator === 1 ? "another title" : `${savedByCreator} other titles`} by ${target.creator}.`);
  }

  if (target.artistId && target.artistName) {
    if (listens >= 2) facts.push(`You've played ${target.artistName} ${listens} times.`);
    const byArtist = others.filter((r) => r.artistId === target.artistId).length;
    if (byArtist > 0) facts.push(`You rated ${byArtist === 1 ? "one of their releases" : `${byArtist} of their releases`} 4 stars or higher.`);
  }

  // The genre this title shares with the user's strongest taste, counted.
  const sharedGenre = taste.topGenres.find((genre) => target.genres.includes(genre));
  if (sharedGenre) {
    const count = others.filter((r) => r.genres.includes(sharedGenre)).length;
    if (count >= 2) facts.push(`You've rated ${count} ${sharedGenre.toLowerCase()} titles 4 stars or higher.`);
  }

  return facts.slice(0, 3);
}

/* --- Community ------------------------------------------------------------ */

export interface FriendRating {
  name: string;
  username: string | null;
  score: number;
}

export interface CommunitySignal {
  friends: FriendRating[];
  /** How many of the user's closest taste matches rated this 4+. */
  similarTasteLiked: number;
}

export async function getCommunitySignal(userId: string, kind: ContentKind, contentId: string): Promise<CommunitySignal> {
  const contentType = CONTENT_TYPE_MAP[kind] as never;
  const follows = await prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } });
  const followingIds = follows.map((f) => f.followingId);

  const [friendRatings, matches] = await Promise.all([
    followingIds.length > 0
      ? prisma.rating.findMany({
          where: { contentType, contentId, userId: { in: followingIds }, user: { profile: { isPublic: true } } },
          include: { user: { select: { name: true, profile: { select: { username: true } } } } },
          orderBy: { score: "desc" },
          take: 4,
        })
      : Promise.resolve([]),
    getTasteMatches(userId, 8),
  ]);

  const matchIds = matches.map((m) => m.userId).filter((id) => !followingIds.includes(id));
  const similarTasteLiked =
    matchIds.length > 0
      ? await prisma.rating.count({ where: { contentType, contentId, score: { gte: 4 }, userId: { in: matchIds } } })
      : 0;

  return {
    friends: friendRatings.map((r) => ({
      name: r.user.name ?? r.user.profile?.username ?? "Someone",
      username: r.user.profile?.username ?? null,
      score: r.score,
    })),
    similarTasteLiked,
  };
}

/* --- Series & music specifics -------------------------------------------- */

export async function getWatchedEpisodeIds(userId: string, episodeIds: string[]): Promise<Set<string>> {
  if (episodeIds.length === 0) return new Set();
  const rows = await prisma.watchHistory.findMany({
    where: { userId, contentType: "EPISODE", contentId: { in: episodeIds } },
    select: { contentId: true },
    distinct: ["contentId"],
  });
  return new Set(rows.map((r) => r.contentId));
}

/** Artists that share at least one genre, most popular first. Empty when there's no overlap. */
export async function getRelatedArtists(artistId: string, genres: string[], limit = 10): Promise<ContentCard[]> {
  if (genres.length === 0) return [];
  const rows = await prisma.artist.findMany({
    where: { id: { not: artistId }, genres: { hasSome: genres } },
    orderBy: { popularity: "desc" },
    take: limit,
  });
  return rows.map(artistToCard);
}

/** Songs by other artists that share this song's moods, best rated first. */
export async function getRelatedSongs(songId: string, artistId: string, moods: string[], limit = 10): Promise<ContentCard[]> {
  if (moods.length === 0) return [];
  const rows = await prisma.song.findMany({
    where: { id: { not: songId }, artistId: { not: artistId }, moods: { hasSome: moods } },
    include: { artist: true, album: true, genres: true },
    orderBy: { communityRating: "desc" },
    take: limit,
  });
  return rows.map(songToCard);
}

export async function getMoreByArtist(artistId: string, excludeSongId: string, limit = 8): Promise<ContentCard[]> {
  const rows = await prisma.song.findMany({
    where: { artistId, id: { not: excludeSongId } },
    include: { artist: true, album: true, genres: true },
    orderBy: { popularity: "desc" },
    take: limit,
  });
  return rows.map(songToCard);
}

/* --- Personal context for any title --------------------------------------- */

export interface PersonalContext {
  signal: Awaited<ReturnType<typeof buildTasteSignal>>;
  match: TasteMatchResult;
  evidence: RatedEvidence[];
  /** The viewer's strong moods and genres that this title shares, strongest first. */
  traits: string[];
}

export async function getPersonalContext(userId: string, card: ContentCard): Promise<PersonalContext> {
  const [signal, taste, rated] = await Promise.all([buildTasteSignal(userId), getViewerTaste(userId), getRatedTitles(userId)]);
  const genres = card.genres ?? [];
  const moods = card.moods ?? [];
  const match = matchTaste({ moods, genres, topMoods: taste.topMoods, topGenres: taste.topGenres });
  const evidence = ratedEvidence({ id: card.id, genres, moods, creator: card.creator, artistId: card.artistId }, rated);
  return { signal, match, evidence, traits: [...match.moods, ...match.genres].slice(0, 4) };
}

export async function getShowEpisodes(showId: string) {
  return prisma.episode.findMany({ where: { showId }, orderBy: [{ season: "asc" }, { episodeNumber: "asc" }] });
}

export async function getAlbumTracks(albumId: string) {
  return prisma.song.findMany({ where: { albumId }, orderBy: { id: "asc" } });
}

export async function getOtherAlbums(artistId: string, excludeAlbumId: string, limit = 10): Promise<ContentCard[]> {
  const rows = await prisma.album.findMany({
    where: { artistId, id: { not: excludeAlbumId } },
    include: { genres: true, artist: true },
    orderBy: { releaseYear: "desc" },
    take: limit,
  });
  return rows.map(albumToCard);
}
