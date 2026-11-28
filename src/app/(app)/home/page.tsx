import type { Metadata } from "next";
import { Suspense, ViewTransition } from "react";
import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { getOutsideUsualTaste } from "@/lib/recommendations";
import { getOnePerfectPick } from "@/lib/recommendations/one-pick";
import { getTrending, getTopRated, getRecentActivity, discoverContent } from "@/lib/content/queries";
import { getBeyondYourUsual } from "@/lib/crossmedia/discovery";
import { getTasteInsights } from "@/lib/taste/insights";
import { getRecentDiscoveries } from "@/lib/taste/discoveries";
import { getFriendsActivity } from "@/lib/taste/friends-activity";
import { isTakingShape } from "@/lib/taste/identity-types";
import { followsAnyone, getHomeBecause, getHomeForYou, getHomeFoundation, getHomeIdentity, getShownAbove, settle } from "@/lib/home/data";
import {
  continueGenre,
  excludeShown,
  forYouSubtitle,
  outsideFraming,
  slugify,
  socialDiscoveries,
  trendingInTaste,
  withoutSeen,
} from "@/lib/home/home-model";
import { HomeHeader } from "@/components/home/home-header";
import { TonightsPick } from "@/components/home/tonights-pick";
import { TasteSummaryCard, type TasteSummary } from "@/components/home/taste-summary-card";
import { MoodLauncher } from "@/components/home/mood-launcher";
import { ForYouRow } from "@/components/home/for-you-row";
import { BecauseYouLoved } from "@/components/home/because-you-loved";
import { StepOutside } from "@/components/home/step-outside";
import { SocialDiscovery } from "@/components/home/social-discovery";
import { StartBuildingTaste } from "@/components/home/new-user-home";
import { MediaRow } from "@/components/home/media-row";
import { SectionError } from "@/components/home/home-states";
import { IdentityLineSkeleton, PickSkeleton, RowSkeleton, SummarySkeleton } from "@/components/home/home-skeletons";
import { ContentCard } from "@/components/content/content-card";
import { RankedList } from "@/components/content/ranked-list";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = { title: "Home" };

/**
 * Home answers one question: what should I watch or listen to next?
 *
 * The order is the hierarchy: who this is for, one recommendation, what
 * Aurora has noticed about their taste, a way to ask for a mood, then
 * personal discovery, recent activity and finally the wider catalogue.
 *
 * Every section loads and fails on its own. Personal sections appear only when
 * the user's data supports them, and a user Aurora knows nothing about gets an
 * honest start instead of a pretend-personal page.
 */
export default async function HomePage() {
  const session = await requireSession();
  const userId = session.user.id;
  const firstName = session.user.name?.split(" ")[0];
  const foundation = await getHomeFoundation(userId);

  return (
    // Links tagged "home-leave" let Home settle back as the user moves on.
    <ViewTransition exit={{ "home-leave": "home-leave", default: "none" }} default="none">
      <div className="flex flex-col gap-10 pb-20 sm:gap-14">
        {foundation.stage === "new" ? (
          <NewUserHome firstName={firstName} />
        ) : (
          <PersonalHome userId={userId} firstName={firstName} />
        )}
      </div>
    </ViewTransition>
  );
}

async function PersonalHome({ userId, firstName }: { userId: string; firstName?: string }) {
  const foundation = await getHomeFoundation(userId);

  return (
    <>
      <HomeHeader
        firstName={firstName}
        identity={
          <Suspense fallback={<IdentityLineSkeleton />}>
            <IdentityLine userId={userId} />
          </Suspense>
        }
      />

      <div className="-mt-4 sm:-mt-6">
        <Suspense fallback={<PickSkeleton />}>
          <PickBlock userId={userId} early={foundation.stage === "early"} />
        </Suspense>
      </div>

      <div className="grid gap-10 px-4 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <Suspense fallback={<SummarySkeleton />}>
          <TasteSummaryBlock userId={userId} />
        </Suspense>
        <Reveal>
          <MoodLauncher />
        </Reveal>
      </div>

      <Suspense fallback={<RowSkeleton />}>
        <ForYouBlock userId={userId} />
      </Suspense>

      <Suspense fallback={<RowSkeleton />}>
        <BecauseBlock userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <DiscoveriesBlock userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <ContinueBlock userId={userId} />
      </Suspense>

      <Suspense fallback={<RowSkeleton />}>
        <TrendingBlock userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <OutsideBlock userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <SocialBlock userId={userId} />
      </Suspense>

      <Suspense fallback={null}>
        <TopRatedBlock />
      </Suspense>

      {!foundation.onboardingCompleted && (
        <p className="mx-4 rounded-xl border border-dashed border-border p-4 text-body-sm text-muted-foreground sm:mx-8">
          Finish{" "}
          <Link href="/onboarding" className="font-medium text-foreground hover:underline">
            setting up your taste profile
          </Link>{" "}
          to get sharper recommendations.
        </p>
      )}
    </>
  );
}

async function NewUserHome({ firstName }: { firstName?: string }) {
  const trending = await settle("trending", () => getTrending(16));
  const popular = trending.ok ? trending.value : [];

  return (
    <>
      <HomeHeader
        firstName={firstName}
        identity={<p className="text-body-lg text-muted-foreground">Welcome to Aurora. Let&apos;s find out what you love.</p>}
      />
      <StartBuildingTaste artwork={popular} />
      <Reveal className="px-4 sm:px-8 lg:max-w-3xl">
        <MoodLauncher />
      </Reveal>
      {popular.length > 0 && (
        <MediaRow id="popular" title="Popular right now" subtitle="What people on Aurora are watching and playing. Not personalized yet.">
          {popular.map((item) => (
            <ContentCard key={`${item.kind}-${item.id}`} card={item} />
          ))}
        </MediaRow>
      )}
      <Suspense fallback={null}>
        <TopRatedBlock />
      </Suspense>
    </>
  );
}

/* --- Streamed sections ---------------------------------------------------- */

async function IdentityLine({ userId }: { userId: string }) {
  const result = await settle("identity", () => getHomeIdentity(userId));
  if (!result.ok || isTakingShape(result.value)) {
    return <p className="text-body-lg text-muted-foreground">Aurora is still getting to know your taste.</p>;
  }
  return (
    <p className="text-body-lg text-muted-foreground">
      Your taste reads as{" "}
      <Link
        href="/profile"
        transitionTypes={["home-leave"]}
        className="font-medium text-foreground underline decoration-border decoration-1 underline-offset-4 transition-colors hover:decoration-foreground"
      >
        {result.value.archetype.name}
      </Link>
      .
    </p>
  );
}

async function PickBlock({ userId, early }: { userId: string; early: boolean }) {
  const result = await settle("tonight's pick", () => getOnePerfectPick(userId));
  if (!result.ok) return <SectionError title="Tonight's pick" />;
  if (!result.value) return null;
  return (
    <div className="px-4 sm:px-8">
      <TonightsPick initialPick={result.value} label={early ? "A good place to start" : "Tonight's pick"} />
    </div>
  );
}

async function TasteSummaryBlock({ userId }: { userId: string }) {
  const [identity, insights] = await Promise.all([
    settle("identity", () => getHomeIdentity(userId)),
    settle("insights", () => getTasteInsights(userId)),
  ]);
  if (!identity.ok) return <SectionError title="Your taste lately" className="mx-0 sm:mx-0" />;

  let summary: TasteSummary;
  if (isTakingShape(identity.value)) {
    summary = { kind: "learning", signalsSoFar: identity.value.signalsSoFar, nextStep: identity.value.nextSteps[0] ?? null };
  } else {
    const { narrative, traits, spectrums } = identity.value;
    const emerging = narrative.emergingTraits;
    const insight =
      emerging.length > 0
        ? `Lately you've been leaning ${emerging.map((t) => t.toLowerCase()).join(" and ")}.`
        : insights.ok
          ? (insights.value[0] ?? null)
          : null;

    const seen = new Set<string>();
    const exemplars = spectrums
      .flatMap((spectrum) => spectrum.exemplars)
      .filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)))
      .slice(0, 5);

    summary = { kind: "identity", traits: traits.slice(0, 3), insight, exemplars };
  }
  return <TasteSummaryCard summary={summary} />;
}

async function ForYouBlock({ userId }: { userId: string }) {
  const [foundation, result] = await Promise.all([
    getHomeFoundation(userId),
    settle("for you", () => getHomeForYou(userId)),
  ]);
  if (!result.ok) return <SectionError title="Recommended for you" />;
  if (result.value.length === 0) return null;
  return (
    <ForYouRow
      title="Recommended for you"
      subtitle={forYouSubtitle(foundation.stage, foundation.maturityStage)}
      items={result.value}
    />
  );
}

async function BecauseBlock({ userId }: { userId: string }) {
  const [similar, cross, shown] = await Promise.all([
    settle("because you liked", () => getHomeBecause(userId)),
    settle("cross media", () => getBeyondYourUsual(userId)),
    getShownAbove(userId, false),
  ]);
  if (!similar.ok && !cross.ok) return <SectionError title="Because you loved" />;
  const because = similar.ok && similar.value ? { ...similar.value, items: excludeShown(similar.value.items, shown) } : null;
  return <BecauseYouLoved similar={because} crossMedia={cross.ok ? cross.value : null} />;
}

async function DiscoveriesBlock({ userId }: { userId: string }) {
  const result = await settle("recent discoveries", () => getRecentDiscoveries(userId));
  if (!result.ok || result.value.length < 2) return null;
  return (
    <MediaRow id="discoveries" title="Your recent discoveries" subtitle="Titles outside your usual genres that you found in the last three weeks.">
      {result.value.map((item) => (
        <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" />
      ))}
    </MediaRow>
  );
}

async function ContinueBlock({ userId }: { userId: string }) {
  const foundation = await getHomeFoundation(userId);
  const next = continueGenre(foundation.recentGenres, foundation.topGenres);

  const [recent, genreItems, shown] = await Promise.all([
    settle("recent activity", () => getRecentActivity(userId, 12)),
    next
      ? settle("keep exploring", () => discoverContent({ genre: slugify(next.genre), limit: 24 }))
      : Promise.resolve({ ok: true as const, value: [] }),
    getShownAbove(userId, true),
  ]);

  const exploring = genreItems.ok
    ? excludeShown(withoutSeen(genreItems.value, foundation.seenKeys), shown).slice(0, 14)
    : [];

  return (
    <>
      {recent.ok && recent.value.length > 0 && (
        <MediaRow id="continue" title="Pick up where you left off" subtitle="What you've watched and played most recently.">
          {recent.value.map((item) => (
            <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" />
          ))}
        </MediaRow>
      )}
      {next && exploring.length >= 4 && (
        <MediaRow
          id="keep-exploring"
          title={`Keep exploring ${next.genre}`}
          subtitle={
            next.recent
              ? `You've been watching more ${next.genre.toLowerCase()} over the last two weeks.`
              : `${next.genre} is one of your strongest genres. These are ones you haven't seen.`
          }
          href={`/discover?genre=${slugify(next.genre)}`}
          hrefLabel="Explore"
        >
          {exploring.map((item) => (
            <ContentCard key={`${item.kind}-${item.id}`} card={item} />
          ))}
        </MediaRow>
      )}
    </>
  );
}

async function TrendingBlock({ userId }: { userId: string }) {
  const [foundation, result, shown] = await Promise.all([
    getHomeFoundation(userId),
    settle("trending", () => getTrending(40)),
    getShownAbove(userId, true),
  ]);
  if (!result.ok) return <SectionError title="Trending" />;

  const inTaste = excludeShown(trendingInTaste(result.value, foundation.topGenres, foundation.seenKeys), shown);
  if (inTaste.length > 0) {
    return (
      <MediaRow
        id="trending"
        title="Trending in your taste"
        subtitle={`Popular on Aurora right now, filtered to ${foundation.topGenres.slice(0, 2).join(" and ").toLowerCase()} and the genres around them.`}
      >
        {inTaste.map((item) => (
          <ContentCard key={`${item.kind}-${item.id}`} card={item} />
        ))}
      </MediaRow>
    );
  }

  // Not enough overlap to call it personal, so it isn't labelled as personal.
  const popular = withoutSeen(result.value, foundation.seenKeys).slice(0, 12);
  if (popular.length === 0) return null;
  return (
    <MediaRow id="trending" title="Popular right now" subtitle="What people on Aurora are watching and playing.">
      {popular.map((item) => (
        <ContentCard key={`${item.kind}-${item.id}`} card={item} variant="compact" />
      ))}
    </MediaRow>
  );
}

async function OutsideBlock({ userId }: { userId: string }) {
  const [foundation, result] = await Promise.all([
    getHomeFoundation(userId),
    settle("outside usual", () => getOutsideUsualTaste(userId, 8)),
  ]);
  if (!result.ok || result.value.length === 0) return null;
  return <StepOutside framing={outsideFraming(foundation.topGenres[0], result.value[0])} items={result.value} />;
}

async function SocialBlock({ userId }: { userId: string }) {
  const [foundation, activity, follows] = await Promise.all([
    getHomeFoundation(userId),
    settle("friends activity", () => getFriendsActivity(userId, 30)),
    settle("follows", () => followsAnyone(userId)),
  ]);
  if (!activity.ok) return null;
  const items = socialDiscoveries(activity.value, foundation.seenKeys);
  // A single line of activity is noise, not discovery.
  if (items.length < 2) return null;
  return <SocialDiscovery items={items} fromFollows={follows.ok && follows.value} />;
}

async function TopRatedBlock() {
  const result = await settle("top rated", () => getTopRated(10));
  if (!result.ok || result.value.length === 0) return null;
  return (
    <Reveal className="sm:px-8">
      <RankedList title="Highest rated on Aurora" subtitle="The community's best-rated movies and series." items={result.value} />
    </Reveal>
  );
}
