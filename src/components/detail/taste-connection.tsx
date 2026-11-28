import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { connectionSummary, type TasteMatchResult } from "@/lib/detail/detail-model";
import { slugify } from "@/lib/home/home-model";

interface TasteConnectionProps {
  match: TasteMatchResult;
  /** Countable sentences from the user's own history. */
  facts: string[];
}

/**
 * "Your connection": which of the user's strongest preferences this title
 * touches, and what they've actually done that relates to it. A contextual
 * slice of their Entertainment DNA, never a copy of it. Renders nothing when
 * there's no real connection to describe.
 */
export function TasteConnection({ match, facts }: TasteConnectionProps) {
  const summary = connectionSummary(match);
  if (!summary && facts.length === 0) return null;

  const traits = [
    ...match.moods.map((mood) => ({ label: mood, href: `/discover?mood=${encodeURIComponent(mood)}` })),
    ...match.genres.map((genre) => ({ label: genre, href: `/discover?genre=${slugify(genre)}` })),
  ];

  return (
    <Reveal as="section" aria-labelledby="connection-heading" className="px-4 sm:px-8">
      <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card/50 p-5 sm:p-6">
        <div className="space-y-1">
          <h2 id="connection-heading" className="text-h6 font-semibold tracking-tight text-foreground">
            Your connection
          </h2>
          {summary && <p className="text-body-md text-muted-foreground">{summary}</p>}
        </div>

        {traits.length > 0 && (
          <ul aria-label="Preferences this matches" className="flex flex-wrap gap-2">
            {traits.map((trait) => (
              <li key={trait.label}>
                <Link
                  href={trait.href}
                  className="inline-flex h-8 items-center rounded-full bg-brand-subtle px-3.5 text-body-sm font-medium text-foreground transition-colors duration-300 hover:bg-brand hover:text-brand-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {trait.label}
                </Link>
              </li>
            ))}
          </ul>
        )}

        {facts.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {facts.map((fact) => (
              <li key={fact} className="flex items-start gap-2 text-body-sm text-foreground/85">
                <Check size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
                {fact}
              </li>
            ))}
          </ul>
        )}

        <Link
          href="/profile"
          className="group inline-flex w-fit items-center gap-1.5 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Explore your DNA
          <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </div>
    </Reveal>
  );
}
