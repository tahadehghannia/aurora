import Link from "next/link";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTrackTime } from "@/lib/detail/detail-model";

export interface Track {
  id: string;
  slug: string;
  title: string;
  durationSec: number;
  rating: number;
  /** Shown for top-tracks lists spanning several albums. */
  albumTitle?: string | null;
}

/**
 * A track list that reads like one: number, title, length. The current track
 * (on a song page) is marked rather than linked.
 */
export function TrackList({ tracks, currentId, label }: { tracks: Track[]; currentId?: string; label: string }) {
  if (tracks.length === 0) return null;
  return (
    <ol aria-label={label} className="flex flex-col">
      {tracks.map((track, index) => {
        const current = track.id === currentId;
        const row = (
          <>
            <span className="w-6 shrink-0 text-right text-body-sm tabular-nums text-muted-foreground">
              {current ? <span className="text-brand">●</span> : index + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate text-body-sm font-medium", current ? "text-brand" : "text-foreground")}>
                {track.title}
              </span>
              {track.albumTitle && <span className="block truncate text-caption text-muted-foreground">{track.albumTitle}</span>}
            </span>
            {track.rating > 0 && (
              <span className="hidden shrink-0 items-center gap-1 text-caption text-muted-foreground sm:flex">
                <Star size={11} className="fill-rating text-rating" aria-hidden />
                {track.rating.toFixed(1)}
              </span>
            )}
            <span className="w-11 shrink-0 text-right text-caption tabular-nums text-muted-foreground">
              {formatTrackTime(track.durationSec)}
            </span>
          </>
        );
        return (
          <li key={track.id}>
            {current ? (
              <div aria-current="true" className="-mx-2 flex items-center gap-4 rounded-lg bg-brand-subtle/60 px-2 py-2.5">
                {row}
              </div>
            ) : (
              <Link
                href={`/song/${track.slug}`}
                className="-mx-2 flex items-center gap-4 rounded-lg px-2 py-2.5 transition-colors duration-200 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {row}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
