import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/session";
import { normalize } from "@/lib/search/query";
import { getRecentSearches } from "@/lib/search/trending";
import { ok, created, noContent, unauthorized, handleApi } from "@/lib/api/response";

/** GET: the user's recent searches, newest first, one per distinct query. */
export async function GET() {
  return handleApi(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return unauthorized();
    return ok(await getRecentSearches(userId));
  });
}

const bodySchema = z.object({ query: z.string().trim().min(2).max(200) });

/** POST: record a query the user committed to (pressed Enter, or opened a result). */
export async function POST(request: Request) {
  return handleApi(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return unauthorized();
    const { query } = bodySchema.parse(await request.json());
    await prisma.searchHistory.create({ data: { userId, query } });
    return created({ query });
  });
}

/** DELETE ?q=: forget one query (every time it was searched). No q: clear all. */
export async function DELETE(request: Request) {
  return handleApi(async () => {
    const userId = await getCurrentUserId();
    if (!userId) return unauthorized();

    const q = new URL(request.url).searchParams.get("q");
    if (q) {
      const target = normalize(q);
      const rows = await prisma.searchHistory.findMany({ where: { userId }, select: { id: true, query: true } });
      const ids = rows.filter((row) => normalize(row.query) === target).map((row) => row.id);
      if (ids.length > 0) await prisma.searchHistory.deleteMany({ where: { id: { in: ids }, userId } });
    } else {
      await prisma.searchHistory.deleteMany({ where: { userId } });
    }
    return noContent();
  });
}
