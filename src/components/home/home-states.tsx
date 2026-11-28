"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A section that failed to load says so in place, and offers a retry that
 * re-renders the page's server data. The rest of Home is unaffected.
 */
export function SectionError({ title, className }: { title: string; className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <section className={cn("mx-4 flex items-center justify-between gap-4 rounded-xl border border-border px-4 py-3.5 sm:mx-8", className)}>
      <div className="min-w-0">
        <h2 className="text-body-md font-medium text-foreground">{title}</h2>
        <p className="text-body-sm text-muted-foreground">This section couldn&apos;t load. The rest of Home is fine.</p>
      </div>
      <button
        type="button"
        onClick={() => startTransition(() => router.refresh())}
        disabled={pending}
        className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-border px-4 text-body-sm font-medium text-foreground transition-[background-color,transform] duration-200 hover:bg-muted active:scale-[0.97] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <RotateCw size={14} aria-hidden className={cn(pending && "motion-safe:animate-spin")} />
        Try again
      </button>
    </section>
  );
}
