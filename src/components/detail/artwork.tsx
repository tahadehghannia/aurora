"use client";

import { useState } from "react";
import Image from "next/image";
import { Film, Music, Tv, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContentKind } from "@/types/content";

const FALLBACK_ICON: Partial<Record<ContentKind, typeof Film>> = {
  movie: Film,
  tv_show: Tv,
  episode: Tv,
  album: Music,
  song: Music,
  artist: User,
};

interface ArtworkProps {
  src: string | null | undefined;
  alt: string;
  kind: ContentKind;
  sizes: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
}

/**
 * Real artwork, or an honest placeholder when there isn't any or it fails to
 * load: a quiet tile with the medium's icon and the title's initial, never a
 * broken-image glyph or a stock picture standing in for the real thing.
 */
export function Artwork({ src, alt, kind, sizes, priority, className, imageClassName }: ArtworkProps) {
  const [failed, setFailed] = useState(false);
  const Icon = FALLBACK_ICON[kind] ?? Film;

  return (
    <div className={cn("relative overflow-hidden bg-muted", className)}>
      {src && !failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onError={() => setFailed(true)}
          className={cn("object-cover", imageClassName)}
        />
      ) : (
        <div
          role="img"
          aria-label={alt ? `${alt} (no artwork available)` : "No artwork available"}
          className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-neutral-800 to-neutral-900 text-neutral-400"
        >
          <Icon size={28} strokeWidth={1.5} aria-hidden />
          {alt && <span className="text-h5 font-semibold text-neutral-300">{alt.charAt(0).toUpperCase()}</span>}
        </div>
      )}
    </div>
  );
}
