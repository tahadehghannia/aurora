import { getCurrentUserId } from "@/lib/auth/session";
import { getTrendingSearches } from "@/lib/search/trending";
import { ok, unauthorized, handleApi } from "@/lib/api/response";

/** GET: what Aurora members have been searching for lately. */
export async function GET() {
  return handleApi(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return unauthorized();
    return ok(await getTrendingSearches());
  });
}
