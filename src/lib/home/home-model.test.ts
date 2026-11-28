import { describe, expect, it } from "vitest";
import {
  applyFilter,
  availableFilters,
  continueGenre,
  forYouSubtitle,
  greetingFor,
  homeStage,
  outsideFraming,
  socialDiscoveries,
  trendingInTaste,
  withoutSeen,
  type SocialActivity,
} from "@/lib/home/home-model";
import type { ContentCard, ContentKind } from "@/types/content";

function card(id: string, kind: ContentKind = "movie", genres: string[] = []): ContentCard {
  return { id, kind, slug: id, title: id, imageUrl: `https://img/${id}`, genres };
}

describe("homeStage", () => {
  it("never personalizes for a user with no signal, whatever the maturity count says", () => {
    expect(homeStage({ hasSignal: false, maturityStage: 5 })).toBe("new");
  });

  it("maps maturity onto early, active and mature", () => {
    expect(homeStage({ hasSignal: true, maturityStage: 1 })).toBe("early");
    expect(homeStage({ hasSignal: true, maturityStage: 2 })).toBe("early");
    expect(homeStage({ hasSignal: true, maturityStage: 3 })).toBe("active");
    expect(homeStage({ hasSignal: true, maturityStage: 5 })).toBe("mature");
  });

  it("tells early users where their recommendations came from", () => {
    expect(forYouSubtitle("early", 1)).toMatch(/picked when you joined/);
    expect(forYouSubtitle("early", 2)).toMatch(/first few ratings/);
    expect(forYouSubtitle("mature", 5)).toMatch(/rate, save and watch/);
  });
});

describe("greetingFor", () => {
  it("follows the local hour", () => {
    expect(greetingFor(3)).toBe("Good night");
    expect(greetingFor(9)).toBe("Good morning");
    expect(greetingFor(14)).toBe("Good afternoon");
    expect(greetingFor(21)).toBe("Good evening");
  });
});

describe("trendingInTaste", () => {
  const trending = [
    card("a", "movie", ["Comedy"]),
    card("b", "movie", ["Sci-Fi", "Drama"]),
    card("c", "tv_show", ["Drama"]),
    card("d", "movie", ["Horror"]),
    card("e", "movie", ["Sci-Fi"]),
    card("f", "movie", ["Drama"]),
    card("g", "movie", ["Sci-Fi"]),
  ];

  it("keeps only titles that share a genre with the user's taste, strongest overlap first", () => {
    const result = trendingInTaste(trending, ["Sci-Fi", "Drama"], new Set());
    expect(result.map((c) => c.id)).toEqual(["b", "e", "g", "c", "f"]);
  });

  it("drops what the user has already seen", () => {
    const result = trendingInTaste(trending, ["Sci-Fi", "Drama"], new Set(["movie:b"]));
    expect(result.map((c) => c.id)).not.toContain("b");
  });

  it("returns nothing rather than a thin list passed off as personal", () => {
    expect(trendingInTaste(trending, ["Horror"], new Set())).toEqual([]);
    expect(trendingInTaste(trending, [], new Set())).toEqual([]);
  });
});

describe("media filters", () => {
  it("offers filters only when a list spans at least two media", () => {
    expect(availableFilters([card("a"), card("b")])).toEqual([]);
    expect(availableFilters([card("a"), card("b", "album"), card("c", "tv_show")])).toEqual([
      "all",
      "movie",
      "tv_show",
      "music",
    ]);
  });

  it("groups albums, songs and artists under music", () => {
    const items = [card("a"), card("b", "album"), card("c", "song"), card("d", "artist")];
    expect(applyFilter(items, "music").map((c) => c.id)).toEqual(["b", "c", "d"]);
    expect(applyFilter(items, "all")).toHaveLength(4);
  });
});

describe("socialDiscoveries", () => {
  const at = (minutes: number) => new Date(Date.UTC(2026, 8, 1, 12, minutes));
  const activity: SocialActivity[] = [
    { id: "1", userId: "sara", userName: "Sara Karimi", kind: "rated", score: 5, card: card("dune"), createdAt: at(9) },
    { id: "2", userId: "sara", userName: "Sara Karimi", kind: "rated", score: 2, card: card("flop"), createdAt: at(8) },
    { id: "3", userId: "ali", userName: "Ali", kind: "saved", card: card("severance", "tv_show"), createdAt: at(7) },
    { id: "4", userId: "ali", userName: "Ali", kind: "rated", score: 5, card: card("dune"), createdAt: at(6) },
    { id: "5", userId: "sara", userName: "Sara Karimi", kind: "collection", createdAt: at(5) },
    { id: "6", userId: "sara", userName: "Sara Karimi", kind: "rated", score: 4, card: card("seen"), createdAt: at(4) },
    { id: "7", userId: "sara", userName: "Sara Karimi", kind: "rated", score: 4, card: card("arrival"), createdAt: at(3) },
    { id: "8", userId: "sara", userName: "Sara Karimi", kind: "saved", card: card("her"), createdAt: at(2) },
  ];

  it("keeps only strong ratings and saves on titles the user hasn't touched", () => {
    const result = socialDiscoveries(activity, new Set(["movie:seen"]));
    const ids = result.map((r) => r.card.id);
    expect(ids).not.toContain("flop");
    expect(ids).not.toContain("seen");
    expect(result.every((r) => r.action === "rated" || r.action === "saved")).toBe(true);
  });

  it("shows each title once and at most two entries per person", () => {
    const result = socialDiscoveries(activity, new Set(), 10);
    expect(result.filter((r) => r.card.id === "dune")).toHaveLength(1);
    expect(result.filter((r) => r.userName === "Sara Karimi")).toHaveLength(2);
  });
});

describe("copy grounded in data", () => {
  it("names the user's real top genre and the lead item's real genre", () => {
    expect(outsideFraming("Sci-Fi", { genres: ["Sci-Fi", "Romance"] })).toBe(
      "You usually lean sci-fi. This one is romance, and well loved."
    );
  });

  it("falls back to a general line when it can't ground the comparison", () => {
    expect(outsideFraming(undefined, { genres: ["Romance"] })).toMatch(/outside the genres you usually choose/);
    expect(outsideFraming("Drama", { genres: ["Drama"] })).toMatch(/outside the genres you usually choose/);
  });

  it("prefers recent behaviour for 'Keep exploring'", () => {
    expect(continueGenre(["Thriller"], ["Drama"])).toEqual({ genre: "Thriller", recent: true });
    expect(continueGenre([], ["Drama"])).toEqual({ genre: "Drama", recent: false });
    expect(continueGenre([], [])).toBeNull();
  });

  it("withoutSeen removes items by kind and id", () => {
    expect(withoutSeen([card("a"), card("a", "tv_show")], new Set(["movie:a"])).map((c) => c.kind)).toEqual(["tv_show"]);
  });
});
