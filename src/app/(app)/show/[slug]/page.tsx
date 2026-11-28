import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { getShowBySlug } from "@/lib/content/queries";
import { showToCard } from "@/lib/content/mappers";
import { getUserContentState } from "@/lib/content/user-state";
import { getPersonalContext, getWatchedEpisodeIds } from "@/lib/detail/detail-data";
import { episodeCode, nextEpisode, parseArrival, plural } from "@/lib/detail/detail-model";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions, type PrimaryAction } from "@/components/detail/content-actions";
import { WhyRecommendedSection } from "@/components/detail/why-recommended-section";
import { DetailSection } from "@/components/detail/detail-section";
import { ExpandableText } from "@/components/detail/expandable-text";
import { CastList, FactList, type Fact } from "@/components/detail/facts";
import { EpisodeList } from "@/components/detail/episode-list";
import { WhatNext } from "@/components/detail/what-next";
import { BeyondBlock, CommunityBlock, ConnectionBlock, SimilarBlock, UnexpectedBlock } from "@/components/detail/detail-blocks";
import { RowSkeleton } from "@/components/home/home-skeletons";

interface ShowPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: ShowPageProps): Promise<Metadata> {
  const { slug } = await params;
  const show = await getShowBySlug(slug);
  return { title: show?.title ?? "Series", description: show?.tagline ?? show?.overview.slice(0, 160) };
}

const LANGUAGE = new Intl.DisplayNames(["en"], { type: "language" });

const PRIMARY_LABEL = { start: "Start", continue: "Continue", rewatch: "Watch again" } as const;

export default async function ShowPage({ params, searchParams }: ShowPageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const show = await getShowBySlug(slug);
  if (!show) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const card = showToCard(show);
  const arrival = parseArrival(from);
  const genres = show.genres.map((g) => g.name);

  const [{ saved, userScore }, personal, watched] = await Promise.all([
    getUserContentState(userId, "tv_show", show.id),
    getPersonalContext(userId, card),
    getWatchedEpisodeIds(userId, show.episodes.map((e) => e.id)),
  ]);

  // "Continue" means the user's real next episode, from their watch history.
  const next = nextEpisode(show.episodes, watched);
  const primary: PrimaryAction = next
    ? { type: "link", href: `/episode/${next.episode.slug}`, label: PRIMARY_LABEL[next.mode], detail: episodeCode(next.episode) }
    : { type: "save" };

  const episodeCount = show.episodes.length;
  const watchedCount = show.episodes.filter((e) => watched.has(e.id)).length;

  const facts: Fact[] = [
    show.creator && { label: "Created by", value: show.creator },
    show.cast.length > 0 && { label: "Cast", value: <CastList cast={show.cast} /> },
    { label: "First aired", value: String(show.firstAirYear) },
    { label: "Seasons", value: String(show.seasonCount) },
    episodeCount > 0 && { label: "Episodes", value: String(episodeCount) },
    genres.length > 0 && { label: "Genres", value: genres.join(", ") },
    show.language && { label: "Language", value: LANGUAGE.of(show.language) ?? show.language },
  ].filter(Boolean) as Fact[];

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="tv_show"
        variant="cinematic"
        backdropUrl={show.backdropUrl ?? show.posterUrl}
        artworkUrl={show.posterUrl}
        eyebrow={arrival?.label ?? "Series"}
        title={show.title}
        byline={show.creator ? `Created by ${show.creator}` : undefined}
        meta={
          [
            String(show.firstAirYear),
            plural(show.seasonCount, "season"),
            episodeCount > 0 ? plural(episodeCount, "episode") : null,
            genres.slice(0, 2).join(", "),
          ].filter(Boolean) as string[]
        }
        rating={{ value: show.communityRating, count: show.ratingCount }}
        moods={show.moods}
        actions={
          <ContentActions
            kind="tv_show"
            contentId={show.id}
            title={show.title}
            primary={primary}
            initialSaved={saved}
            initialUserScore={userScore}
            topMood={show.moods[0]}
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

      {show.overview && (
        <DetailSection id="overview" title="Overview" subtitle={show.tagline ?? undefined}>
          <ExpandableText text={show.overview} />
        </DetailSection>
      )}

      {episodeCount > 0 && (
        <DetailSection
          id="episodes"
          title="Episodes"
          subtitle={
            watchedCount > 0
              ? `You've watched ${watchedCount} of ${episodeCount}.`
              : `${plural(episodeCount, "episode")} across ${plural(show.seasonCount, "season")}.`
          }
        >
          <EpisodeList
            nextId={next && next.mode !== "rewatch" ? next.episode.id : null}
            episodes={show.episodes.map((e) => ({
              id: e.id,
              slug: e.slug,
              title: e.title,
              overview: e.overview,
              season: e.season,
              episodeNumber: e.episodeNumber,
              runtimeMin: e.runtimeMin,
              stillUrl: e.stillUrl,
              rating: e.communityRating,
              watched: watched.has(e.id),
            }))}
          />
        </DetailSection>
      )}

      <Suspense fallback={null}>
        <ConnectionBlock userId={userId} match={personal.match} target={{ id: show.id, kind: "tv_show", genres, creator: show.creator }} />
      </Suspense>

      <DetailSection id="details" title="Details">
        <FactList facts={facts} />
      </DetailSection>

      <Suspense fallback={<RowSkeleton />}>
        <SimilarBlock kind="tv_show" id={show.id} />
      </Suspense>

      <Suspense fallback={null}>
        <BeyondBlock kind="tv_show" id={show.id} userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <CommunityBlock
          userId={userId}
          kind="tv_show"
          id={show.id}
          community={{ value: show.communityRating, count: show.ratingCount }}
          userScore={userScore}
          noun="series"
        />
      </Suspense>

      <Suspense fallback={null}>
        <UnexpectedBlock kind="tv_show" id={show.id} userId={userId} />
      </Suspense>

      <WhatNext title={show.title} mood={show.moods[0]} genre={genres[0]} medium="watchlist" />
    </div>
  );
}
