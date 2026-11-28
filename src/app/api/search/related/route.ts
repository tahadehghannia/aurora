import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth/session";
import { getCrossMediaConnections } from "@/lib/crossmedia/discovery";
import { getRecommendationsForUser } from "@/lib/recommendations";
import { ok, unauthorized, handleApi } from "@/lib/api/response";

const schema = z.object({
  kind: z.enum(["movie", "tv_show", "artist", "album", "song"]).optional(),
  id: z.string().min(1).max(60).optional(),
  genre: z.string().max(60).optional(),
});

/**
 * GET /api/search/related
 *
 * What sits beside search results, loaded after them so it never slows them:
 * the best match's cross-media connections ("Explore beyond"), and, when the
 * query named a genre, recommendations in that genre from the user's taste.
 * Both are returned separately so the page can label them as suggestions,
 * never mixed into the results themselves.
 */
export async function GET(request: Request) {
  return handleApi(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return unauthorized();
    const { kind, id, genre } = schema.parse(Object.fromEntries(new URL(request.url).searchParams));

    const [beyond, forYou] = await Promise.all([
      kind && id ? getCrossMediaConnections(kind, id, userId) : Promise.resolve(null),
      genre
        ? getRecommendationsForUser(userId, { limit: 48, persist: false }).then((items) =>
            items.filter((item) => item.genres?.includes(genre)).slice(0, 12)
          )
        : Promise.resolve([]),
    ]);

    return ok({ beyond, forYou });
  });
}
