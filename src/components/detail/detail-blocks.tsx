import { getSimilarTo, getExploreBeyond } from "@/lib/recommendations";
import { getCrossMediaConnections } from "@/lib/crossmedia/discovery";
import { getCommunitySignal, getConnectionFacts, type ConnectionTarget } from "@/lib/detail/detail-data";
import { settle } from "@/lib/home/data";
import { MediaRow } from "@/components/home/media-row";
import { ContentCard } from "@/components/content/content-card";
import { TasteConnection } from "@/components/detail/taste-connection";
import { ExploreBeyond } from "@/components/detail/explore-beyond";
import { RatingsAndCommunity } from "@/components/detail/community-signal";
import type { TasteMatchResult } from "@/lib/detail/detail-model";
import type { ContentCard as Card, ContentKind } from "@/types/content";

/**
 * The streamed, below-the-fold parts of a detail page. Each loads on its own
 * and hides itself when it has nothing real to show, so a failed or empty
 * query costs one section, never the page.
 */

export async function ConnectionBlock({ userId, target, match }: { userId: string; target: ConnectionTarget; match: TasteMatchResult }) {
  const facts = await settle("connection facts", () => getConnectionFacts(userId, target));
  return <TasteConnection match={match} facts={facts.ok ? facts.value : []} />;
}

export async function SimilarBlock({ kind, id }: { kind: "movie" | "tv_show" | "album"; id: string }) {
  const result = await settle("more like this", () => getSimilarTo(kind, id, 14));
  if (!result.ok || result.value.length === 0) return null;
  return (
    <MediaRow id="similar" title="More like this" subtitle={SIMILAR_SUBTITLE[kind]}>
      {result.value.map((item) => (
        <ContentCard key={`${item.kind}-${item.id}`} card={item} variant={kind === "album" ? "compact" : "default"} />
      ))}
    </MediaRow>
  );
}

const SIMILAR_SUBTITLE = {
  movie: "Other films in the same genres, closest in mood first.",
  tv_show: "Other series in the same genres, closest in mood first.",
  album: "Other albums in the same genres, closest in mood first.",
};

export async function BeyondBlock({ kind, id, userId }: { kind: ContentKind; id: string; userId: string }) {
  const result = await settle("cross media", () => getCrossMediaConnections(kind, id, userId));
  if (!result.ok) return null;
  return <ExploreBeyond result={result.value} />;
}

/** Same mood, a different genre: the gentle nudge outside the obvious next step. */
export async function UnexpectedBlock({ kind, id, userId }: { kind: "movie" | "tv_show"; id: string; userId: string }) {
  const result = await settle("explore beyond", () => getExploreBeyond(kind, id, userId, 10));
  if (!result.ok || result.value.length === 0) return null;
  return (
    <MediaRow id="unexpected" title="Try something unexpected" subtitle="The same mood, in a genre you might not have picked.">
      {result.value.map((item) => (
        <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" />
      ))}
    </MediaRow>
  );
}

export async function CommunityBlock({
  userId,
  kind,
  id,
  community,
  userScore,
  noun,
}: {
  userId: string;
  kind: ContentKind;
  id: string;
  community: { value: number; count: number };
  userScore: number;
  noun: string;
}) {
  const signal = await settle("community", () => getCommunitySignal(userId, kind, id));
  return <RatingsAndCommunity community={community} contentId={id} userScore={userScore} signal={signal.ok ? signal.value : null} noun={noun} />;
}

/** A plain row of cards, for the page-specific rows (albums, related artists, songs). */
export function CardRow({
  id,
  title,
  subtitle,
  items,
  variant = "compact",
  href,
}: {
  id: string;
  title: string;
  subtitle?: string;
  items: Card[];
  variant?: "default" | "compact";
  href?: string;
}) {
  if (items.length === 0) return null;
  return (
    <MediaRow id={id} title={title} subtitle={subtitle} href={href}>
      {items.map((item) => (
        <ContentCard key={`${item.kind}-${item.id}`} card={item} variant={variant} />
      ))}
    </MediaRow>
  );
}
