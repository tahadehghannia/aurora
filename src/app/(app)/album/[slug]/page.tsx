import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getAlbumBySlug } from "@/lib/content/queries";
import { albumToCard } from "@/lib/content/mappers";
import { getUserContentState } from "@/lib/content/user-state";
import { getOtherAlbums, getPersonalContext } from "@/lib/detail/detail-data";
import { formatTotalDuration, parseArrival, plural } from "@/lib/detail/detail-model";
import { settle } from "@/lib/home/data";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions } from "@/components/detail/content-actions";
import { WhyRecommendedSection } from "@/components/detail/why-recommended-section";
import { DetailSection } from "@/components/detail/detail-section";
import { FactList, type Fact } from "@/components/detail/facts";
import { TrackList } from "@/components/detail/track-list";
import { WhatNext } from "@/components/detail/what-next";
import { BeyondBlock, CardRow, CommunityBlock, ConnectionBlock, SimilarBlock } from "@/components/detail/detail-blocks";
import { RowSkeleton } from "@/components/home/home-skeletons";

interface AlbumPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: AlbumPageProps): Promise<Metadata> {
  const { slug } = await params;
  const album = await getAlbumBySlug(slug);
  return { title: album ? `${album.title} · ${album.artist.name}` : "Album" };
}

/**
 * An album page leads with the cover and the track list, not a synopsis:
 * music is judged by what's on it. The artist is one tap away.
 */
export default async function AlbumPage({ params, searchParams }: AlbumPageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const album = await getAlbumBySlug(slug);
  if (!album) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const card = albumToCard(album);
  const arrival = parseArrival(from);
  const genres = album.genres.map((g) => g.name);
  const totalSec = album.songs.reduce((sum, s) => sum + s.durationSec, 0);
  const length = formatTotalDuration(totalSec);

  const [{ saved, userScore }, personal] = await Promise.all([
    getUserContentState(userId, "album", album.id),
    getPersonalContext(userId, card),
  ]);

  const artistLink = (
    <Link href={`/artist/${album.artist.slug}`} className="font-medium text-foreground hover:underline">
      {album.artist.name}
    </Link>
  );

  const facts: Fact[] = [
    { label: "Artist", value: artistLink },
    { label: "Released", value: String(album.releaseYear) },
    album.songs.length > 0 && { label: "Tracks", value: String(album.songs.length) },
    length && { label: "Length", value: length },
    genres.length > 0 && { label: "Genres", value: genres.join(", ") },
  ].filter(Boolean) as Fact[];

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="album"
        variant="music"
        artworkUrl={album.coverUrl}
        eyebrow={arrival?.label ?? "Album"}
        title={album.title}
        byline={artistLink}
        meta={
          [
            String(album.releaseYear),
            album.songs.length > 0 ? plural(album.songs.length, "track") : null,
            length,
            genres.slice(0, 2).join(", "),
          ].filter(Boolean) as string[]
        }
        rating={{ value: album.communityRating, count: album.ratingCount }}
        moods={album.moods}
        actions={
          <ContentActions
            kind="album"
            contentId={album.id}
            title={album.title}
            primary={{ type: "save" }}
            initialSaved={saved}
            initialUserScore={userScore}
            topMood={album.moods[0]}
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

      {album.songs.length > 0 ? (
        <DetailSection id="tracks" title="Tracks" subtitle={[plural(album.songs.length, "track"), length].filter(Boolean).join(", ")}>
          <div className="max-w-3xl">
            <TrackList
              label={`${album.title} track list`}
              tracks={album.songs.map((s) => ({ id: s.id, slug: s.slug, title: s.title, durationSec: s.durationSec, rating: s.communityRating }))}
            />
          </div>
        </DetailSection>
      ) : (
        <DetailSection id="tracks" title="Tracks">
          <p className="text-body-sm text-muted-foreground">Aurora doesn&apos;t have this album&apos;s track list yet.</p>
        </DetailSection>
      )}

      <Suspense fallback={null}>
        <ConnectionBlock
          userId={userId}
          match={personal.match}
          target={{ id: album.id, kind: "album", genres, artistId: album.artistId, artistName: album.artist.name }}
        />
      </Suspense>

      <DetailSection id="details" title="Details">
        <FactList facts={facts} />
      </DetailSection>

      <Suspense fallback={<RowSkeleton shape="square" />}>
        <MoreFromArtist artistId={album.artistId} albumId={album.id} artistName={album.artist.name} artistSlug={album.artist.slug} />
      </Suspense>

      <Suspense fallback={<RowSkeleton shape="square" />}>
        <SimilarBlock kind="album" id={album.id} />
      </Suspense>

      <Suspense fallback={null}>
        <BeyondBlock kind="album" id={album.id} userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <CommunityBlock
          userId={userId}
          kind="album"
          id={album.id}
          community={{ value: album.communityRating, count: album.ratingCount }}
          userScore={userScore}
          noun="album"
        />
      </Suspense>

      <WhatNext title={album.title} mood={album.moods[0]} genre={genres[0]} medium="playlist" />
    </div>
  );
}

async function MoreFromArtist({
  artistId,
  albumId,
  artistName,
  artistSlug,
}: {
  artistId: string;
  albumId: string;
  artistName: string;
  artistSlug: string;
}) {
  const result = await settle("other albums", () => getOtherAlbums(artistId, albumId));
  if (!result.ok) return null;
  return <CardRow id="more-by-artist" title={`More from ${artistName}`} items={result.value} href={`/artist/${artistSlug}`} />;
}
