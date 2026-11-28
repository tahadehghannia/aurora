"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { DURATION, EASE_OUT, STAGGER } from "@/components/motion/tokens";
import type { SpectrumExemplar } from "@/lib/taste/identity-types";

export type TasteSummary =
  | {
      kind: "identity";
      /** The user's strongest real mood signals, strongest first. */
      traits: string[];
      /** One grounded line about what's shifting, or null when nothing is. */
      insight: string | null;
      /** Real titles from the user's library behind their taste positions. */
      exemplars: SpectrumExemplar[];
    }
  | { kind: "learning"; signalsSoFar: number; nextStep: string | null };

/**
 * "Your taste lately": a summary and a doorway into Profile, never a second
 * copy of it. The traits reveal one after another, then the insight, so it
 * reads as something Aurora noticed rather than a label printed on the user.
 */
export function TasteSummaryCard({ summary }: { summary: TasteSummary }) {
  const reduced = useReducedMotion();

  if (summary.kind === "learning") {
    return (
      <section aria-labelledby="taste-lately" className="flex flex-col gap-3">
        <h2 id="taste-lately" className="text-body-md font-medium text-muted-foreground">
          Your taste lately
        </h2>
        <p className="text-h6 font-semibold tracking-tight text-foreground">Aurora is still learning your taste.</p>
        <p className="max-w-md text-body-sm text-muted-foreground">
          {summary.signalsSoFar > 0
            ? `${summary.signalsSoFar} ${summary.signalsSoFar === 1 ? "rating, save or watch" : "ratings, saves and watches"} so far. ${summary.nextStep ?? ""}`
            : (summary.nextStep ?? "Rate a few titles you already love to get started.")}
        </p>
        <Link
          href={summary.signalsSoFar > 0 ? "/profile" : "/discover"}
          transitionTypes={["home-leave"]}
          className="group inline-flex w-fit items-center gap-1.5 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {summary.signalsSoFar > 0 ? "See what Aurora has so far" : "Start rating"}
          <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </section>
    );
  }

  const { traits, insight, exemplars } = summary;
  const traitsDone = traits.length * STAGGER.identity;

  return (
    <section aria-labelledby="taste-lately" className="flex flex-col gap-4">
      <h2 id="taste-lately" className="text-body-md font-medium text-muted-foreground">
        Your taste lately
      </h2>

      {traits.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-h5 font-semibold tracking-tight sm:text-h4" aria-label={traits.join(", ")}>
          {traits.map((trait, index) => (
            // Each word rises out of its own mask, like a line being set.
            <span key={trait} aria-hidden className="inline-block overflow-hidden pb-1 leading-tight">
              <motion.span
                className={index === 0 ? "inline-block text-foreground" : "inline-block text-muted-foreground"}
                initial={reduced ? { opacity: 0 } : { y: "105%" }}
                whileInView={reduced ? { opacity: 1 } : { y: "0%" }}
                viewport={{ once: true }}
                transition={{ duration: DURATION.identity, delay: index * STAGGER.identity, ease: EASE_OUT }}
              >
                {trait}
              </motion.span>
            </span>
          ))}
        </p>
      )}

      {insight && (
        <motion.p
          className="max-w-md text-body-md text-muted-foreground"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: DURATION.reveal, delay: reduced ? 0 : traitsDone + 0.1, ease: EASE_OUT }}
        >
          {insight}
        </motion.p>
      )}

      <div className="flex items-center gap-5">
        {exemplars.length > 0 && (
          <ul className="flex -space-x-3" aria-label="Titles behind your taste">
            {exemplars.map((item, index) => (
              <motion.li
                key={item.id}
                className="relative"
                style={{ zIndex: exemplars.length - index }}
                initial={{ opacity: 0, x: reduced ? 0 : -8 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ duration: DURATION.content, delay: reduced ? 0 : traitsDone + index * STAGGER.tight, ease: EASE_OUT }}
              >
                <Link
                  href={item.href}
                  title={item.title}
                  className="relative block aspect-[2/3] w-11 overflow-hidden rounded-md bg-muted ring-2 ring-background transition-transform duration-300 ease-out focus-visible:outline-none focus-visible:ring-ring motion-safe:hover:-translate-y-1 sm:w-12"
                >
                  <Image src={item.imageUrl} alt={item.title} fill sizes="48px" className="object-cover" />
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
        <Link
          href="/profile"
          transitionTypes={["home-leave"]}
          className="group inline-flex items-center gap-1.5 rounded-sm text-body-sm font-medium text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Explore your DNA
          <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
        </Link>
      </div>
    </section>
  );
}
