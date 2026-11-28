import "server-only";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { buildTasteSignal } from "@/lib/recommendations/signals";
import { getMaturityStage } from "@/lib/recommendations/maturity";
import { getEntertainmentIdentity } from "@/lib/taste/identity";
import { getRecommendationsForUser, getBecauseYouLiked } from "@/lib/recommendations";
import { homeStage, topEntries, type HomeStage } from "@/lib/home/home-model";

export interface HomeFoundation {
  stage: HomeStage;
  maturityStage: number;
  onboardingCompleted: boolean;
  /** `${kind}:${id}` for everything already in the user's orbit. */
  seenKeys: ReadonlySet<string>;
  topGenres: string[];
  recentGenres: string[];
  topMoods: string[];
}

/**
 * The few facts every Home section needs, computed once per request.
 * buildTasteSignal and the identity are both React-cached, so sections that
 * stream independently still share a single computation.
 */
export const getHomeFoundation = cache(async (userId: string): Promise<HomeFoundation> => {
  const [signal, maturity, profile] = await Promise.all([
    buildTasteSignal(userId),
    getMaturityStage(userId),
    prisma.profile.findUnique({ where: { userId }, select: { onboardingCompleted: true } }),
  ]);

  const seenKeys = new Set<string>([
    ...[...signal.seen.movieIds].map((id) => `movie:${id}`),
    ...[...signal.seen.showIds].map((id) => `tv_show:${id}`),
    ...[...signal.seen.albumIds].map((id) => `album:${id}`),
    ...[...signal.seen.artistIds].map((id) => `artist:${id}`),
  ]);

  return {
    stage: homeStage({ hasSignal: signal.hasSignal, maturityStage: maturity.stage }),
    maturityStage: maturity.stage,
    onboardingCompleted: profile?.onboardingCompleted ?? false,
    seenKeys,
    topGenres: topEntries(signal.genreWeights, 5),
    recentGenres: topEntries(signal.recentGenreWeights, 3),
    topMoods: topEntries(signal.moodWeights, 3),
  };
});

export const getHomeIdentity = cache((userId: string) => getEntertainmentIdentity(userId));

/** Shared by the "For you" row and every row below it that avoids repeating it. */
export const getHomeForYou = cache((userId: string) => getRecommendationsForUser(userId, { limit: 16 }));

export const getHomeBecause = cache((userId: string) => getBecauseYouLiked(userId, 10));

/** `${kind}:${id}` of what the rows near the top of Home already show. */
export const getShownAbove = cache(async (userId: string, includeBecause: boolean): Promise<Set<string>> => {
  const [forYou, because] = await Promise.all([
    getHomeForYou(userId).catch(() => []),
    includeBecause ? getHomeBecause(userId).catch(() => null) : Promise.resolve(null),
  ]);
  return new Set([...forYou, ...(because?.items ?? [])].map((card) => `${card.kind}:${card.id}`));
});

/** Whether the user follows anyone, so social copy can say whose activity it is. */
export const followsAnyone = cache(async (userId: string) => (await prisma.follow.count({ where: { followerId: userId } })) > 0);

export type Settled<T> = { ok: true; value: T } | { ok: false };

/**
 * Runs one section's data load without letting it take the page down.
 * A failing section renders its own error state; the rest of Home stands.
 */
export async function settle<T>(label: string, load: () => Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await load() };
  } catch (error) {
    console.error(`[home] ${label} failed:`, error instanceof Error ? error.message : error);
    return { ok: false };
  }
}
