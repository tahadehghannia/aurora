import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Star } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { ContentCard } from "@/components/content/content-card";
import { ScrollTrack } from "@/components/home/media-row";
import { CONTENT_ROUTE, type RecommendedCard } from "@/types/content";

/**
 * "Step outside your usual": deliberately composed differently from the rows
 * above. One title is given the room to make its case, with the line that
 * explains why it's here; the rest sit beside it, smaller.
 */
export function StepOutside({ framing, items }: { framing: string; items: RecommendedCard[] }) {
  const [lead, ...rest] = items;
  if (!lead) return null;
  const href = `/${CONTENT_ROUTE[lead.kind]}/${lead.slug}?from=outside`;

  return (
    <Reveal as="section" className="flex flex-col gap-5" aria-labelledby="step-outside-heading">
      <div className="px-4 sm:px-8">
        <h2 id="step-outside-heading" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
          Step outside your usual
        </h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
        <Link
          href={href}
          className="group mx-4 flex gap-5 rounded-2xl border border-border bg-card p-4 transition-colors duration-300 hover:border-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:mx-8 lg:mr-0"
        >
          <div className="relative aspect-[2/3] w-28 shrink-0 overflow-hidden rounded-lg bg-muted sm:w-32">
            <Image
              src={lead.imageUrl}
              alt=""
              fill
              sizes="128px"
              className="object-cover transition-transform duration-700 ease-out motion-safe:group-hover:scale-[1.04]"
            />
          </div>
          <div className="flex min-w-0 flex-col justify-between gap-3 py-1">
            <div className="space-y-1.5">
              <p className="text-body-lg font-semibold leading-snug text-foreground">{lead.title}</p>
              <p className="flex flex-wrap items-center gap-x-2 text-caption text-muted-foreground">
                {[lead.year, (lead.genres ?? []).slice(0, 2).join(", ")].filter(Boolean).join(" · ")}
                {typeof lead.rating === "number" && lead.rating > 0 && (
                  <span className="inline-flex items-center gap-1">
                    <Star size={11} className="fill-rating text-rating" aria-hidden />
                    {lead.rating.toFixed(1)}
                  </span>
                )}
              </p>
              <p className="text-body-sm text-muted-foreground">{framing}</p>
            </div>
            <span className="inline-flex items-center gap-1 text-body-sm font-medium text-brand">
              Take a look
              <ArrowRight size={14} aria-hidden className="transition-transform duration-300 motion-safe:group-hover:translate-x-0.5" />
            </span>
          </div>
        </Link>

        {rest.length > 0 && (
          <ScrollTrack className="lg:pl-0">
            {rest.map((item) => (
              <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" from="outside" />
            ))}
          </ScrollTrack>
        )}
      </div>
    </Reveal>
  );
}
