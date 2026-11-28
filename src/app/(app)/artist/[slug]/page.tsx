import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getArtistBySlug } from "@/lib/content/queries";
import { albumToCard, artistToCard } from "@/lib/content/mappers";
import { getUserContentState } from "@/lib/content/user-state";
import { getPersonalContext, getRelatedArtists } from "@/lib/detail/detail-data";
import { parseArrival, plural } from "@/lib/detail/detail-model";
import { settle } from "@/lib/home/data";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions } from "@/components/detail/content-actions";
import { WhyRecommendedSection } from "@/components/detail/why-recommended-section";
import { DetailSection } from "@/components/detail/detail-section";
import { ExpandableText } from "@/components/detail/expandable-text";
import { TrackList } from "@/components/detail/track-list";
import { WhatNext } from "@/components/detail/what-next";
import { BeyondBlock, CardRow, ConnectionBlock } from "@/components/detail/detail-blocks";
import { RowSkeleton } from "@/components/home/home-skeletons";

interface ArtistPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: ArtistPageProps): Promise<Metadata> {
  const { slug } = await params;
  const artist = await getArtistBySlug(slug);
  return { title: artist?.name ?? "Artist", description: artist?.bio?.slice(0, 160) };
}

const TOP_TRACKS = 5;

/**
 * An artist page is about a person's body of work: who they are, the songs
 * people return to, the albums, and who sounds related.
 */
export default async function ArtistPage({ params, searchParams }: ArtistPageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const artist = await getArtistBySlug(slug);
  if (!artist) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const card = artistToCard(artist);
  const arrival = parseArrival(from);

  const [{ saved, userScore }, personal] = await Promise.all([
    getUserContentState(userId, "artist", artist.id),
    getPersonalContext(userId, card),
  ]);

  const albums = artist.albums.map((al) => albumToCard({ ...al, artist }));
  const topTracks = artist.songs.slice(0, TOP_TRACKS);

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="artist"
        variant="artist"
        artworkUrl={artist.imageUrl}
        eyebrow={arrival?.label ?? "Artist"}
        title={artist.name}
        meta={
          [
            artist.genres.slice(0, 3).join(", "),
            albums.length > 0 ? plural(albums.length, "album") : null,
            artist.songs.length > 0 ? plural(artist.songs.length, "song") : null,
          ].filter(Boolean) as string[]
        }
        moods={artist.moods}
        actions={
          <ContentActions
            kind="artist"
            contentId={artist.id}
            title={artist.name}
            primary={{ type: "save" }}
            initialSaved={saved}
            initialUserScore={userScore}
            topMood={artist.moods[0]}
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

      {topTracks.length > 0 && (
        <DetailSection id="top-tracks" title="Top tracks" subtitle="Their most popular songs.">
          <div className="max-w-3xl">
            <TrackList
              label={`Top tracks by ${artist.name}`}
              tracks={topTracks.map((s) => ({
                id: s.id,
                slug: s.slug,
                title: s.title,
                durationSec: s.durationSec,
                rating: s.communityRating,
                albumTitle: s.album?.title,
              }))}
            />
          </div>
        </DetailSection>
      )}

      {artist.bio && (
        <DetailSection id="about" title="About">
          <ExpandableText text={artist.bio} />
        </DetailSection>
      )}

      <CardRow id="albums" title="Albums" subtitle="Newest first." items={albums} />

      <Suspense fallback={null}>
        <ConnectionBlock
          userId={userId}
          match={personal.match}
          target={{ id: artist.id, kind: "artist", genres: artist.genres, artistId: artist.id, artistName: artist.name }}
        />
      </Suspense>

      <Suspense fallback={<RowSkeleton shape="square" />}>
        <RelatedArtists artistId={artist.id} genres={artist.genres} />
      </Suspense>

      <Suspense fallback={null}>
        <BeyondBlock kind="artist" id={artist.id} userId={userId} />
      </Suspense>

      <WhatNext title={artist.name} mood={artist.moods[0]} genre={artist.genres[0]} medium="playlist" />
    </div>
  );
}

async function RelatedArtists({ artistId, genres }: { artistId: string; genres: string[] }) {
  const result = await settle("related artists", () => getRelatedArtists(artistId, genres));
  if (!result.ok) return null;
  return <CardRow id="related-artists" title="Related artists" subtitle="Artists who share their genres." items={result.value} />;
}
