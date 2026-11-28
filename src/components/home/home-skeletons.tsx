import { cn } from "@/lib/utils";

/**
 * Skeletons shaped like what replaces them, so nothing jumps when data lands.
 * They breathe slowly (home-skeleton in globals.css) instead of flashing.
 */

function Block({ className }: { className?: string }) {
  return <div className={cn("home-skeleton rounded-md bg-muted", className)} />;
}

export function IdentityLineSkeleton() {
  return <Block className="mt-2 h-5 w-64 max-w-full" />;
}

export function PickSkeleton() {
  return (
    <div aria-hidden className="mx-4 overflow-hidden rounded-2xl bg-neutral-950 ring-1 ring-white/[0.06] sm:mx-8">
      <div className="grid grid-cols-[6.5rem_1fr] gap-x-4 gap-y-5 p-4 sm:grid-cols-[9.5rem_1fr] sm:gap-x-6 sm:p-6 lg:grid-cols-[13rem_1fr] lg:gap-x-10 lg:p-8">
        <div className="home-skeleton aspect-[2/3] rounded-xl bg-neutral-800" />
        <div className="flex flex-col justify-end gap-3 lg:justify-start lg:pt-2">
          <div className="home-skeleton h-3 w-24 rounded bg-neutral-800" />
          <div className="home-skeleton h-8 w-3/4 rounded bg-neutral-800 lg:h-12" />
          <div className="home-skeleton h-4 w-1/2 rounded bg-neutral-800" />
          <div className="home-skeleton hidden h-5 w-2/3 rounded bg-neutral-800 sm:block" />
          <div className="mt-2 hidden gap-2 lg:flex">
            <div className="home-skeleton h-10 w-36 rounded-full bg-neutral-800" />
            <div className="home-skeleton h-10 w-24 rounded-full bg-neutral-800" />
            <div className="home-skeleton h-10 w-32 rounded-full bg-neutral-800" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SummarySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Block className="h-4 w-32" />
      <Block className="h-8 w-4/5" />
      <Block className="h-4 w-2/3" />
      <div className="flex gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Block key={i} className="aspect-[2/3] w-14 rounded-md" />
        ))}
      </div>
    </div>
  );
}

export function RowSkeleton({ shape = "poster", count = 7 }: { shape?: "poster" | "square"; count?: number }) {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <div className="space-y-2 px-4 sm:px-8">
        <Block className="h-6 w-48" />
        <Block className="h-4 w-72 max-w-full" />
      </div>
      <div className="flex gap-4 overflow-hidden px-4 sm:px-8">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className={cn("flex shrink-0 flex-col gap-2", shape === "poster" ? "w-40 sm:w-44" : "w-32 sm:w-36")}>
            <Block className={cn("w-full rounded-lg", shape === "poster" ? "aspect-[2/3]" : "aspect-square")} />
            <Block className="h-3.5 w-4/5" />
            <Block className="h-3 w-2/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
