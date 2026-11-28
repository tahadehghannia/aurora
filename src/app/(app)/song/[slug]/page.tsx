import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getSongBySlug } from "@/lib/content/queries";
import { songToCard } from "@/lib/content/mappers";
import { getUserContentState } from "@/lib/content/user-state";
import { getAlbumTracks, getMoreByArtist, getPersonalContext, getRelatedSongs } from "@/lib/detail/detail-data";
import { formatTrackTime, parseArrival } from "@/lib/detail/detail-model";
import { settle } from "@/lib/home/data";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions } from "@/components/detail/content-actions";
import { WhyRecommendedSection } from "@/components/detail/why-recommended-section";
import { DetailSection } from "@/components/detail/detail-section";
import { TrackList } from "@/components/detail/track-list";
import { WhatNext } from "@/components/detail/what-next";
import { BeyondBlock, CardRow, CommunityBlock, ConnectionBlock } from "@/components/detail/detail-blocks";
import { RowSkeleton } from "@/components/home/home-skeletons";

interface SongPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: SongPageProps): Promise<Metadata> {
  const { slug } = await params;
  const song = await getSongBySlug(slug);
  return { title: song ? `${song.title} · ${song.artist.name}` : "Song" };
}

/**
 * A song page: what it is, where it sits on its album, and where it leads.
 * The primary action is adding it to a playlist, the thing people actually
 * do with a song they've just found.
 */
export default async function SongPage({ params, searchParams }: SongPageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const song = await getSongBySlug(slug);
  if (!song) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const card = songToCard(song);
  const arrival = parseArrival(from);
  const genres = song.genres.map((g) => g.name);

  const [{ saved, userScore }, personal, albumTracks] = await Promise.all([
    getUserContentState(userId, "song", song.id),
    getPersonalContext(userId, card),
    song.albumId ? getAlbumTracks(song.albumId) : Promise.resolve([]),
  ]);

  const byline = (
    <>
      <Link href={`/artist/${song.artist.slug}`} className="font-medium text-foreground hover:underline">
        {song.artist.name}
      </Link>
      {song.album && (
        <>
          <span aria-hidden> · </span>
          <Link href={`/album/${song.album.slug}`} className="hover:text-foreground hover:underline">
            {song.album.title}
          </Link>
        </>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="song"
        variant="music"
        artworkUrl={song.album?.coverUrl}
        eyebrow={arrival?.label ?? "Song"}
        title={song.title}
        byline={byline}
        meta={
          [formatTrackTime(song.durationSec), song.album ? String(song.album.releaseYear) : null, genres.slice(0, 2).join(", ")].filter(
            Boolean
          ) as string[]
        }
        rating={{ value: song.communityRating, count: song.ratingCount }}
        moods={song.moods}
        actions={
          <ContentActions
            kind="song"
            contentId={song.id}
            title={song.title}
            primary={{ type: "playlist", songId: song.id }}
            initialSaved={saved}
            initialUserScore={userScore}
            topMood={song.moods[0]}
          />
        }
        why={
          <WhyRecommendedSection
            card={card}
            signal={personal.signal}
            userId={userId}
            evidence={personal.evidence}
            traits={personal.traits}
            recommended={arrival?.recommended}
          />
        }
      />

      {song.album && albumTracks.length > 1 && (
        <DetailSection
          id="on-album"
          title={`On ${song.album.title}`}
          action={
            <Link href={`/album/${song.album.slug}`} className="shrink-0 text-body-sm text-muted-foreground hover:text-foreground">
              View album
            </Link>
          }
        >
          <div className="max-w-3xl">
            <TrackList
              label={`${song.album.title} track list`}
              currentId={song.id}
              tracks={albumTracks.map((t) => ({ id: t.id, slug: t.slug, title: t.title, durationSec: t.durationSec, rating: t.communityRating }))}
            />
          </div>
        </DetailSection>
      )}

      <Suspense fallback={null}>
        <ConnectionBlock
          userId={userId}
          match={personal.match}
          target={{ id: song.id, kind: "song", genres, artistId: song.artistId, artistName: song.artist.name }}
        />
      </Suspense>

      <Suspense fallback={<RowSkeleton shape="square" />}>
        <SongRows songId={song.id} artistId={song.artistId} artistName={song.artist.name} artistSlug={song.artist.slug} moods={song.moods} />
      </Suspense>

      <Suspense fallback={null}>
        <BeyondBlock kind="song" id={song.id} userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <CommunityBlock
          userId={userId}
          kind="song"
          id={song.id}
          community={{ value: song.communityRating, count: song.ratingCount }}
          userScore={userScore}
          noun="song"
        />
      </Suspense>

      <WhatNext title={song.title} mood={song.moods[0]} genre={genres[0]} medium="playlist" />
    </div>
  );
}

async function SongRows({
  songId,
  artistId,
  artistName,
  artistSlug,
  moods,
}: {
  songId: string;
  artistId: string;
  artistName: string;
  artistSlug: string;
  moods: string[];
}) {
  const [more, related] = await Promise.all([
    settle("more by artist", () => getMoreByArtist(artistId, songId)),
    settle("related songs", () => getRelatedSongs(songId, artistId, moods)),
  ]);
  return (
    <>
      {more.ok && <CardRow id="more-by-artist" title={`More by ${artistName}`} items={more.value} href={`/artist/${artistSlug}`} />}
      {related.ok && related.value.length > 0 && (
        <div className="mt-14 sm:mt-16">
          <CardRow id="related-songs" title="Related songs" subtitle="By other artists, in the same mood." items={related.value} />
        </div>
      )}
    </>
  );
}
