import Link from "next/link";
import { Star, Users } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { YourRating } from "@/components/detail/your-rating";
import type { CommunitySignal as Signal } from "@/lib/detail/detail-data";

interface RatingsAndCommunityProps {
  community: { value: number; count: number };
  contentId: string;
  userScore: number;
  signal: Signal | null;
  noun: string;
}

/**
 * Ratings, kept secondary: Aurora's community score, the user's own rating,
 * and what people they follow or share taste with thought. No review wall.
 */
export function RatingsAndCommunity({ community, contentId, userScore, signal, noun }: RatingsAndCommunityProps) {
  const friends = signal?.friends ?? [];
  const similar = signal?.similarTasteLiked ?? 0;

  return (
    <Reveal as="section" aria-labelledby="ratings-heading" className="px-4 sm:px-8">
      <h2 id="ratings-heading" className="text-h6 font-semibold tracking-tight text-foreground sm:text-h5">
        Ratings
      </h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-3">
        <div>
          <p className="text-caption text-muted-foreground">Aurora community</p>
          {community.value > 0 ? (
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-h4 font-semibold tabular-nums text-foreground">{community.value.toFixed(1)}</span>
              <span className="text-body-sm text-muted-foreground">
                from {community.count.toLocaleString()} {community.count === 1 ? "rating" : "ratings"}
              </span>
            </p>
          ) : (
            <p className="mt-1 text-body-sm text-muted-foreground">No one on Aurora has rated this {noun} yet.</p>
          )}
        </div>

        <div>
          <p className="text-caption text-muted-foreground">You</p>
          <YourRating contentId={contentId} initial={userScore} />
        </div>

        <div>
          <p className="text-caption text-muted-foreground">People you know</p>
          {friends.length === 0 && similar === 0 ? (
            <p className="mt-1 text-body-sm text-muted-foreground">
              Nobody you follow has rated this yet.{" "}
              <Link href="/profile?tab=community" className="text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
                Find people
              </Link>
            </p>
          ) : (
            <ul className="mt-1 flex flex-col gap-1.5">
              {friends.map((friend) => (
                <li key={friend.username ?? friend.name} className="flex flex-wrap items-center gap-2 text-body-sm">
                  {friend.username ? (
                    <Link href={`/u/${friend.username}`} className="font-medium text-foreground hover:underline">
                      {friend.name.split(" ")[0]}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">{friend.name.split(" ")[0]}</span>
                  )}
                  <span className="text-muted-foreground">rated it</span>
                  <Stars score={friend.score} />
                </li>
              ))}
              {similar > 0 && (
                <li className="flex items-center gap-2 text-body-sm text-muted-foreground">
                  <Users size={14} aria-hidden />
                  {similar === 1
                    ? "One person with taste like yours rated it 4 stars or more."
                    : `${similar} people with taste like yours rated it 4 stars or more.`}
                </li>
              )}
            </ul>
          )}
        </div>
      </div>
    </Reveal>
  );
}

function Stars({ score }: { score: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${score} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={13} aria-hidden className={score >= n - 0.25 ? "fill-rating text-rating" : "fill-transparent text-muted-foreground/40"} />
      ))}
    </span>
  );
}
