import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import type { ContentCard } from "@/types/content";

const STEPS = [
  { title: "Pick a few movies you love", body: "Titles you already know are the clearest signal." },
  { title: "Pick some artists", body: "Music shapes the moods Aurora looks for on screen too." },
  { title: "Choose a few moods", body: "How you like to feel, not just what you like to watch." },
] as const;

/**
 * Home for someone Aurora knows nothing about yet. It doesn't pretend: no
 * "picked for you", no identity, no taste summary. It explains how Home will
 * change, and gives one clear way to start. The artwork is real catalogue art
 * from what's popular, and is labelled as such.
 */
export function StartBuildingTaste({ artwork }: { artwork: ContentCard[] }) {
  return (
    <Reveal as="section" aria-labelledby="start-building" className="mx-4 overflow-hidden rounded-2xl bg-neutral-950 text-neutral-50 ring-1 ring-white/[0.06] sm:mx-8">
      <div className="grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-12 lg:p-10">
        <div className="flex flex-col gap-6">
          <div className="space-y-2">
            <h2 id="start-building" className="text-h4 font-semibold tracking-tight sm:text-h3">
              Start building your taste
            </h2>
            <p className="max-w-lg text-body-md text-neutral-300">
              Aurora doesn&apos;t know you yet, so nothing here is personal. Two minutes of picks and Home becomes yours.
            </p>
          </div>

          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex flex-col gap-1 border-t border-white/10 pt-3">
                <span className="text-caption tabular-nums text-cinematic-300">{index + 1}</span>
                <span className="text-body-sm font-medium text-neutral-50">{step.title}</span>
                <span className="text-caption text-neutral-400">{step.body}</span>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link
              href="/onboarding"
              className="group inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-body-sm font-medium text-primary-foreground transition-[background-color,transform] duration-200 hover:bg-brand-hover active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cinematic-400"
            >
              Start building
              <ArrowRight size={16} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
            </Link>
            <Link href="/discover" className="text-body-sm text-neutral-300 underline-offset-4 hover:text-neutral-50 hover:underline">
              Or rate anything you already know
            </Link>
          </div>
        </div>

        {artwork.length >= 3 && (
          <div aria-hidden className="relative hidden h-full min-h-56 lg:block">
            {artwork.slice(0, 3).map((card, index) => (
              <div
                key={card.id}
                className="absolute aspect-[2/3] w-36 overflow-hidden rounded-xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
                style={{
                  left: `${8 + index * 28}%`,
                  top: `${index === 1 ? 0 : 14}%`,
                  transform: `rotate(${(index - 1) * 5}deg)`,
                  zIndex: index === 1 ? 3 : 1,
                }}
              >
                <Image src={card.imageUrl} alt="" fill sizes="144px" className="object-cover" />
              </div>
            ))}
          </div>
        )}
      </div>
    </Reveal>
  );
}
