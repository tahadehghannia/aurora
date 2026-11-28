import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireSession } from "@/lib/auth/session";
import { getEpisodeBySlug } from "@/lib/content/queries";
import { getUserContentState } from "@/lib/content/user-state";
import { getShowEpisodes, getWatchedEpisodeIds } from "@/lib/detail/detail-data";
import { episodeCode, episodeNeighbours, formatAirDate, formatRuntime, parseArrival } from "@/lib/detail/detail-model";
import { ContentHero } from "@/components/detail/content-hero";
import { ContentActions } from "@/components/detail/content-actions";
import { DetailSection } from "@/components/detail/detail-section";
import { ExpandableText } from "@/components/detail/expandable-text";
import { EpisodeList } from "@/components/detail/episode-list";
import { Reveal } from "@/components/motion/reveal";

interface EpisodePageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ from?: string }>;
}

export async function generateMetadata({ params }: EpisodePageProps): Promise<Metadata> {
  const { slug } = await params;
  const episode = await getEpisodeBySlug(slug);
  return { title: episode ? `${episode.title} · ${episode.show.title}` : "Episode" };
}

/**
 * An episode is a focused page: which episode this is, what happens, whether
 * you've seen it, and the way to the next one. The series page carries the
 * discovery; this one keeps you moving through the show.
 */
export default async function EpisodePage({ params, searchParams }: EpisodePageProps) {
  const [{ slug }, { from }] = await Promise.all([params, searchParams]);
  const episode = await getEpisodeBySlug(slug);
  if (!episode) notFound();

  const session = await requireSession();
  const userId = session.user.id;
  const arrival = parseArrival(from);

  const episodes = await getShowEpisodes(episode.showId);
  const [{ saved, userScore }, watched] = await Promise.all([
    getUserContentState(userId, "episode", episode.id),
    getWatchedEpisodeIds(userId, episodes.map((e) => e.id)),
  ]);
  const { previous, next } = episodeNeighbours(episodes, episode.id);

  return (
    <div className="flex flex-col gap-14 pb-24 sm:gap-16">
      <ContentHero
        kind="episode"
        variant="cinematic"
        backdropUrl={episode.stillUrl ?? episode.show.backdropUrl ?? episode.show.posterUrl}
        showArtwork={false}
        eyebrow={
          arrival?.label ?? (
            <Link href={`/show/${episode.show.slug}`} className="hover:underline">
              {episode.show.title}
            </Link>
          )
        }
        title={episode.title}
        byline={`Season ${episode.season}, episode ${episode.episodeNumber}`}
        meta={[formatAirDate(episode.airDate), formatRuntime(episode.runtimeMin)].filter(Boolean) as string[]}
        rating={{ value: episode.communityRating, count: episode.ratingCount }}
        actions={
          <ContentActions
            kind="episode"
            contentId={episode.id}
            title={episode.title}
            primary={{ type: "mark" }}
            initialSaved={saved}
            initialUserScore={userScore}
            initialMarked={watched.has(episode.id)}
            topMood={episode.show.moods[0]}
          />
        }
      />

      {episode.overview && (
        <DetailSection id="overview" title="What happens">
          <ExpandableText text={episode.overview} />
        </DetailSection>
      )}

      {(previous || next) && (
        <Reveal as="section" aria-label="Episode navigation" className="px-4 sm:px-8">
          <nav className="grid gap-3 sm:grid-cols-2">
            {previous ? (
              <EpisodeNavLink href={`/episode/${previous.slug}`} direction="previous" code={episodeCode(previous)} title={previous.title} />
            ) : (
              <span aria-hidden className="hidden sm:block" />
            )}
            {next && <EpisodeNavLink href={`/episode/${next.slug}`} direction="next" code={episodeCode(next)} title={next.title} />}
          </nav>
        </Reveal>
      )}

      {episodes.length > 1 && (
        <DetailSection id="episodes" title={`More from ${episode.show.title}`}>
          <EpisodeList
            currentId={episode.id}
            nextId={next?.id}
            episodes={episodes.map((e) => ({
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

      <Reveal className="px-4 sm:px-8">
        <Link
          href={`/show/${episode.show.slug}`}
          className="group inline-flex items-center gap-1.5 text-body-sm font-medium text-brand hover:text-brand-hover"
        >
          About {episode.show.title}
          <ChevronRight size={15} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </Reveal>
    </div>
  );
}

function EpisodeNavLink({
  href,
  direction,
  code,
  title,
}: {
  href: string;
  direction: "previous" | "next";
  code: string;
  title: string;
}) {
  const next = direction === "next";
  return (
    <Link
      href={href}
      className={
        "group flex items-center gap-3 rounded-xl border border-border p-4 transition-colors duration-300 hover:border-foreground/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " +
        (next ? "justify-end text-right sm:col-start-2" : "")
      }
    >
      {!next && <ChevronLeft size={18} aria-hidden className="shrink-0 text-muted-foreground transition-transform duration-300 motion-safe:group-hover:-translate-x-0.5" />}
      <span className="min-w-0">
        <span className="block text-caption text-muted-foreground">
          {next ? "Next episode" : "Previous episode"} · {code}
        </span>
        <span className="block truncate text-body-sm font-medium text-foreground">{title}</span>
      </span>
      {next && <ChevronRight size={18} aria-hidden className="shrink-0 text-muted-foreground transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />}
    </Link>
  );
}
