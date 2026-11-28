import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getMovieBySlug } from "@/lib/content/queries";
import { movieToCard } from "@/lib/content/mappers";
import { getUserContentState } from "@/lib/content/user-state";
import { getPersonalContext } from "@/lib/detail/detail-data";
import { formatRuntime, parseArrival } from "@/lib/detail/detail-model";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions } from "@/components/detail/content-actions";
import { WhyRecommendedSection } from "@/components/detail/why-recommended-section";
import { DetailSection } from "@/components/detail/detail-section";
import { ExpandableText } from "@/components/detail/expandable-text";
import { CastList, FactList, type Fact } from "@/components/detail/facts";
import { WhatNext } from "@/components/detail/what-next";
import { BeyondBlock, CommunityBlock, ConnectionBlock, SimilarBlock, UnexpectedBlock } from "@/components/detail/detail-blocks";
import { RowSkeleton } from "@/components/home/home-skeletons";

interface MoviePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: MoviePageProps): Promise<Metadata> {
  const { slug } = await params;
  const movie = await getMovieBySlug(slug);
  return { title: movie?.title ?? "Movie", description: movie?.tagline ?? movie?.overview.slice(0, 160) };
}

const LANGUAGE = new Intl.DisplayNames(["en"], { type: "language" });

export default async function MoviePage({ params, searchParams }: MoviePageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const movie = await getMovieBySlug(slug);
  if (!movie) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const card = movieToCard(movie);
  const arrival = parseArrival(from);
  const genres = movie.genres.map((g) => g.name);

  const [{ saved, userScore }, personal] = await Promise.all([
    getUserContentState(userId, "movie", movie.id),
    getPersonalContext(userId, card),
  ]);

  const facts: Fact[] = [
    movie.director && { label: "Director", value: movie.director },
    movie.cast.length > 0 && { label: "Cast", value: <CastList cast={movie.cast} /> },
    { label: "Released", value: String(movie.releaseYear) },
    formatRuntime(movie.runtimeMin) && { label: "Runtime", value: formatRuntime(movie.runtimeMin) },
    genres.length > 0 && { label: "Genres", value: genres.join(", ") },
    movie.language && { label: "Language", value: LANGUAGE.of(movie.language) ?? movie.language },
  ].filter(Boolean) as Fact[];

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="movie"
        variant="cinematic"
        backdropUrl={movie.backdropUrl ?? movie.posterUrl}
        artworkUrl={movie.posterUrl}
        eyebrow={arrival?.label ?? "Movie"}
        title={movie.title}
        byline={movie.director ? `Directed by ${movie.director}` : undefined}
        meta={[String(movie.releaseYear), formatRuntime(movie.runtimeMin), genres.slice(0, 3).join(", ")].filter(Boolean) as string[]}
        rating={{ value: movie.communityRating, count: movie.ratingCount }}
        moods={movie.moods}
        actions={
          <ContentActions
            kind="movie"
            contentId={movie.id}
            title={movie.title}
            primary={{ type: "save" }}
            initialSaved={saved}
            initialUserScore={userScore}
            topMood={movie.moods[0]}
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

      {movie.overview && (
        <DetailSection id="overview" title="Overview" subtitle={movie.tagline ?? undefined}>
          <ExpandableText text={movie.overview} />
        </DetailSection>
      )}

      <Suspense fallback={null}>
        <ConnectionBlock
          userId={userId}
          match={personal.match}
          target={{ id: movie.id, kind: "movie", genres, creator: movie.director }}
        />
      </Suspense>

      <DetailSection id="details" title="Details">
        <FactList facts={facts} />
      </DetailSection>

      <Suspense fallback={<RowSkeleton />}>
        <SimilarBlock kind="movie" id={movie.id} />
      </Suspense>

      <Suspense fallback={null}>
        <BeyondBlock kind="movie" id={movie.id} userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <CommunityBlock
          userId={userId}
          kind="movie"
          id={movie.id}
          community={{ value: movie.communityRating, count: movie.ratingCount }}
          userScore={userScore}
          noun="movie"
        />
      </Suspense>

      <Suspense fallback={null}>
        <UnexpectedBlock kind="movie" id={movie.id} userId={userId} />
      </Suspense>

      <WhatNext title={movie.title} mood={movie.moods[0]} genre={genres[0]} medium="watchlist" />
    </div>
  );
}
