import { z } from "zod";
import { getCurrentUserId } from "@/lib/auth/session";
import { searchCatalog } from "@/lib/search/service";
import { SEARCH_KINDS, SORTS } from "@/lib/search/types";
import { ok, apiError, handleApi } from "@/lib/api/response";

const MAX_QUERY_LENGTH = 200;
const THIS_YEAR = new Date().getUTCFullYear() + 1;

const paramsSchema = z.object({
  q: z.string().max(MAX_QUERY_LENGTH).default(""),
  type: z.enum(SEARCH_KINDS).optional(),
  genre: z.string().regex(/^[a-z0-9-]{1,60}$/).optional(),
  yearFrom: z.coerce.number().int().min(1870).max(THIS_YEAR).optional(),
  yearTo: z.coerce.number().int().min(1870).max(THIS_YEAR).optional(),
  minStars: z.coerce.number().min(0.5).max(5).optional(),
  creator: z.string().max(120).optional(),
  sort: z.enum(SORTS).default("relevance"),
  page: z.coerce.number().int().min(1).max(50).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
});

/**
 * GET /api/search
 *
 * query, type, genre, yearFrom, yearTo, minStars, creator, sort, page, limit.
 * Filtering and sorting happen in the search service against the database;
 * paging applies once a single type is selected. Searching no longer writes
 * history: a query is recorded only when the user commits to it (POST
 * /api/search/history), so "inte", "inter", "interst" never become recents.
 */
export async function GET(request: Request) {
  return handleApi(async () => {
    const { searchParams } = new URL(request.url);
    if ((searchParams.get("q")?.length ?? 0) > MAX_QUERY_LENGTH) {
      return apiError(`Search queries are limited to ${MAX_QUERY_LENGTH} characters.`, 400, "QUERY_TOO_LONG");
    }
    const raw = Object.fromEntries([...searchParams.entries()].filter(([, value]) => value !== ""));
    const params = paramsSchema.parse(raw);
    if (params.yearFrom && params.yearTo && params.yearFrom > params.yearTo) {
      return apiError("yearFrom must not be after yearTo.", 400, "INVALID_RANGE");
    }

    const userId = await getCurrentUserId();
    const { q, ...rest } = params;
    return ok(await searchCatalog({ query: q, ...rest }, userId));
  });
}
