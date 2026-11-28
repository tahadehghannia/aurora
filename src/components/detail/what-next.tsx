import Link from "next/link";
import { ArrowRight, Compass, Sparkles, Tag } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { slugify } from "@/lib/home/home-model";

interface WhatNextProps {
  title: string;
  mood?: string | null;
  genre?: string | null;
  /** "watchlist" for screen, "playlist" for music: what the mood creator will build. */
  medium: "watchlist" | "playlist";
}

/**
 * The page never just ends. Three ways onward, each a real destination: ask
 * Aurora for more in this feeling, browse the mood, or browse the genre.
 */
export function WhatNext({ title, mood, genre, medium }: WhatNextProps) {
  const paths = [
    mood && {
      icon: Sparkles,
      label: `Build a ${medium} that feels like this`,
      detail: `Aurora starts from ${title} and the ${mood.toLowerCase()} mood.`,
      href: `/mood?q=${encodeURIComponent(`Something ${mood.toLowerCase()} like ${title}`)}&go=1`,
    },
    mood && {
      icon: Compass,
      label: `Explore ${mood.toLowerCase()}`,
      detail: "Everything on Aurora in this mood, ranked for you.",
      href: `/discover?mood=${encodeURIComponent(mood)}`,
    },
    genre && {
      icon: Tag,
      label: `More ${genre}`,
      detail: `Browse ${genre.toLowerCase()} across movies, series and music.`,
      href: `/discover?genre=${slugify(genre)}`,
    },
  ].filter(Boolean) as { icon: typeof Sparkles; label: string; detail: string; href: string }[];

  if (paths.length === 0) return null;

  return (
    <Reveal as="section" aria-labelledby="next-heading" className="px-4 sm:px-8">
      <h2 id="next-heading" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
        What next
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {paths.map(({ icon: Icon, label, detail, href }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex h-full items-start gap-3 rounded-xl border border-border p-4 transition-colors duration-300 hover:border-foreground/20 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 text-body-sm font-medium text-foreground">
                  {label}
                  <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-caption text-muted-foreground">{detail}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Reveal>
  );
}
