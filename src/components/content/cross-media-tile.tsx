import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CONTENT_ROUTE, type ContentKind } from "@/types/content";
import type { CrossMediaConnection, RelationshipType } from "@/lib/crossmedia/types";

export const KIND_LABEL: Partial<Record<ContentKind, string>> = {
  movie: "Movie",
  tv_show: "Series",
  episode: "Episode",
  artist: "Artist",
  album: "Album",
  song: "Song",
};

/**
 * How a connection is described. A direct relationship is a fact; taste and
 * mood connections are Aurora's suggestions, and are worded as such so one is
 * never mistaken for the other.
 */
export const RELATIONSHIP_LABEL: Record<RelationshipType, string> = {
  DIRECT_RELATIONSHIP: "Directly related",
  TASTE_BASED: "Suggested from your taste",
  MOOD_BASED: "Shares its mood",
  COMMUNITY_BASED: "Liked by similar listeners",
};

/** Artwork takes the shape of its medium: round for artists, square for music, a poster for screen. */
export function CrossMediaTile({ connection, from }: { connection: CrossMediaConnection; from?: string }) {
  const { card, connectionLabel, reason } = connection;
  const isArtist = card.kind === "artist";
  const isSquare = card.kind === "album" || card.kind === "song";
  const href = `/${CONTENT_ROUTE[card.kind]}/${card.slug}${from ? `?from=${from}` : ""}`;

  return (
    <Link
      href={href}
      className={cn(
        "group flex shrink-0 flex-col gap-2.5 rounded-lg transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:hover:-translate-y-1 motion-safe:active:scale-[0.98]",
        isSquare || isArtist ? "w-40 sm:w-44" : "w-32 sm:w-36"
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden bg-muted shadow-sm",
          isArtist ? "aspect-square rounded-full" : isSquare ? "aspect-square rounded-lg" : "aspect-[2/3] rounded-lg"
        )}
      >
        {card.imageUrl && (
          <Image
            src={card.imageUrl}
            alt=""
            fill
            sizes="176px"
            className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.04]"
          />
        )}
      </div>
      <div className="min-w-0 space-y-0.5">
        <p className="text-caption text-muted-foreground">
          {KIND_LABEL[card.kind] ?? card.kind}
          <span aria-hidden> · </span>
          {connectionLabel}
        </p>
        <p className="truncate text-body-sm font-medium text-foreground">{card.title}</p>
        <p className="line-clamp-2 text-caption text-muted-foreground">{reason}</p>
      </div>
    </Link>
  );
}
