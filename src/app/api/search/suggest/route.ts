import { prisma } from "@/lib/db/prisma";
import { getCurrentUserId } from "@/lib/auth/session";
import { suggest } from "@/lib/search/service";
import { normalize } from "@/lib/search/query";
import { KIND_LABEL, type SuggestionItem } from "@/lib/search/types";
import { CONTENT_ROUTE } from "@/types/content";
import { ok, apiError, handleApi } from "@/lib/api/response";

/**
 * GET /api/search/suggest?q=
 *
 * The short list under the search field while typing: the strongest title
 * matches, a person, a genre or mood, and any of the user's own recent
 * searches that start the same way. Recents come first only when they match.
 */
export async function GET(request: Request) {
  return handleApi(async () => {
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim();
    if (q.length > 200) return apiError("Query too long.", 400, "QUERY_TOO_LONG");
    if (normalize(q).length === 0) return ok({ items: [] as SuggestionItem[], didYouMean: null });

    const userId = await getCurrentUserId();
    const [result, history] = await Promise.all([
      suggest(q, userId),
      userId
        ? prisma.searchHistory.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 40, select: { query: true } })
        : Promise.resolve([]),
    ]);

    const needle = normalize(q);
    const recents = [...new Set(history.map((h) => h.query))]
      .filter((query) => normalize(query).startsWith(needle) && normalize(query) !== needle)
      .slice(0, 2)
      .map((query): SuggestionItem => ({ type: "recent", id: `recent:${query}`, label: query, query }));

    const items: SuggestionItem[] = [
      ...recents,
      ...result.hits.map((hit): SuggestionItem => ({
        type: "result",
        id: `${hit.kind}:${hit.card.id}`,
        label: hit.card.title,
        sublabel: [KIND_LABEL[hit.kind].one, hit.matchedVia ?? hit.detail].filter(Boolean).join(" · "),
        href: `/${CONTENT_ROUTE[hit.kind]}/${hit.card.slug}`,
        imageUrl: hit.card.imageUrl,
        kind: hit.kind,
      })),
      ...result.people.map((person): SuggestionItem => ({
        type: "person",
        id: `person:${person.name}`,
        label: person.name,
        sublabel: `${person.role} · ${person.titleCount} title${person.titleCount === 1 ? "" : "s"}`,
        query: person.name,
        creator: person.name,
      })),
      ...result.categories.map((category): SuggestionItem => ({
        type: "category",
        id: `${category.type}:${category.label}`,
        label: category.label,
        sublabel: category.type === "genre" ? "Genre" : "Mood",
        href: category.href,
      })),
    ];

    return ok({ items: items.slice(0, 10), didYouMean: result.didYouMean });
  });
}
