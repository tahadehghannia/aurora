import Link from "next/link";
import { SearchX } from "lucide-react";
import { cn } from "@/lib/utils";
import { RowSkeleton } from "@/components/home/home-skeletons";

function Block({ className }: { className?: string }) {
  return <div className={cn("home-skeleton rounded-md bg-muted", className)} />;
}

/** Shaped like the hero it stands in for, so nothing shifts when the page arrives. */
export function DetailSkeleton({ variant }: { variant: "cinematic" | "music" | "artist" }) {
  const cinematic = variant === "cinematic";
  return (
    <div aria-busy aria-label="Loading" className="flex flex-col gap-14 pb-20">
      <div className="relative">
        {cinematic && <Block className="absolute inset-x-0 top-0 h-[22rem] rounded-none opacity-40 sm:h-[34rem] lg:h-[40rem]" />}
        <div
          className={cn(
            "relative flex flex-col gap-6 px-4 sm:flex-row sm:items-end sm:gap-10 sm:px-8",
            cinematic ? "pt-44 sm:pt-72 lg:pt-80" : "pt-10 sm:pt-14"
          )}
        >
          <Block
            className={cn(
              "shrink-0",
              cinematic && "hidden aspect-[2/3] w-44 rounded-xl sm:block lg:w-60",
              variant === "music" && "aspect-square w-56 rounded-xl sm:w-60 lg:w-72",
              variant === "artist" && "mx-auto aspect-square w-44 rounded-full sm:mx-0 sm:w-52 lg:w-60"
            )}
          />
          <div className="flex flex-1 flex-col gap-3">
            <Block className="h-4 w-40" />
            <Block className="h-12 w-3/4 max-w-xl" />
            <Block className="h-4 w-1/2 max-w-sm" />
            <div className="mt-2 flex gap-2">
              <Block className="h-11 w-32 rounded-full" />
              <Block className="h-11 w-24 rounded-full" />
              <Block className="h-11 w-40 rounded-full" />
            </div>
          </div>
        </div>
      </div>
      <div className="space-y-2 px-4 sm:px-8">
        <Block className="h-4 w-full max-w-2xl" />
        <Block className="h-4 w-full max-w-2xl" />
        <Block className="h-4 w-2/3 max-w-xl" />
      </div>
      <RowSkeleton shape={variant === "cinematic" ? "poster" : "square"} />
    </div>
  );
}

const NOUN: Record<string, string> = {
  movie: "movie",
  show: "series",
  episode: "episode",
  album: "album",
  artist: "artist",
  song: "song",
};

/** A missing title says so plainly and offers somewhere to go, instead of a dead end. */
export function DetailNotFound({ route }: { route: keyof typeof NOUN }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <SearchX size={36} strokeWidth={1.5} className="text-muted-foreground" aria-hidden />
      <div className="space-y-1">
        <h1 className="text-h5 font-semibold text-foreground">We couldn&apos;t find that {NOUN[route]}</h1>
        <p className="max-w-sm text-body-sm text-muted-foreground">
          It may have been removed from the catalogue, or the link is wrong.
        </p>
      </div>
      <div className="flex gap-3">
        <Link href="/search" className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-body-sm font-medium text-primary-foreground hover:bg-brand-hover">
          Search Aurora
        </Link>
        <Link href="/home" className="inline-flex h-10 items-center rounded-full border border-border px-5 text-body-sm font-medium text-foreground hover:bg-muted">
          Back to Home
        </Link>
      </div>
    </div>
  );
}
