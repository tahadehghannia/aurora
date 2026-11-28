import Image from "next/image";
import Link from "next/link";
import { Star, Bookmark } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { CONTENT_ROUTE } from "@/types/content";
import type { SocialDiscovery as Discovery } from "@/lib/home/home-model";

/**
 * Friends activity, only as a route to something new: every entry is a title
 * the user hasn't touched, and the whole block is a handful of lines, not a
 * feed.
 */
export function SocialDiscovery({ items, fromFollows }: { items: Discovery[]; fromFollows: boolean }) {
  if (items.length === 0) return null;

  return (
    <Reveal as="section" className="flex flex-col gap-4 px-4 sm:px-8" aria-labelledby="social-heading">
      <div>
        <h2 id="social-heading" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
          {fromFollows ? "From people you follow" : "From people with similar taste"}
        </h2>
        <p className="text-body-sm text-muted-foreground">Things they loved that you haven&apos;t seen yet.</p>
      </div>

      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => {
          const href = `/${CONTENT_ROUTE[item.card.kind]}/${item.card.slug}?from=friends`;
          return (
            <li key={item.id}>
              <Link
                href={href}
                className="group flex items-center gap-4 rounded-xl p-2 transition-colors duration-300 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-md bg-muted">
                  <Image
                    src={item.card.imageUrl}
                    alt=""
                    fill
                    sizes="48px"
                    className="object-cover transition-transform duration-700 motion-safe:group-hover:scale-105"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{item.userName.split(" ")[0]}</span>{" "}
                    {item.action === "rated" ? "rated" : "saved"}{" "}
                    <span className="font-medium text-foreground">{item.card.title}</span>
                  </p>
                  {item.action === "rated" && item.score ? (
                    <p className="mt-0.5 flex items-center gap-0.5" aria-label={`${item.score} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={12}
                          aria-hidden
                          className={i < item.score! ? "fill-rating text-rating" : "text-muted-foreground/40"}
                        />
                      ))}
                    </p>
                  ) : (
                    <p className="mt-0.5 flex items-center gap-1 text-caption text-muted-foreground">
                      <Bookmark size={12} aria-hidden /> Added to their library
                    </p>
                  )}
                </div>
                <span className="shrink-0 rounded-full border border-border px-3 py-1 text-caption font-medium text-foreground transition-colors duration-300 group-hover:bg-foreground group-hover:text-background">
                  Open
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
}
