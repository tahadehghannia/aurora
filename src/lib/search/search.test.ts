import { describe, expect, it } from "vitest";
import { editDistance, normalize, parseQuery } from "@/lib/search/query";
import { MAX_POPULARITY_BONUS, MAX_TASTE_BONUS, didYouMean, matchTier, pickBestMatch, rankHit } from "@/lib/search/rank";

describe("normalize", () => {
  it("folds case, accents and punctuation like the database does", () => {
    expect(normalize("  Björk ")).toBe("bjork");
    expect(normalize("Spider-Man: Brand New Day")).toBe("spider man brand new day");
    expect(normalize("AC/DC")).toBe("ac dc");
  });
});

describe("parseQuery", () => {
  it("treats a single word as a name, even when it's also a mood", () => {
    expect(parseQuery("dark").discovery).toBe(false);
    expect(parseQuery("Interstellar").discovery).toBe(false);
    expect(parseQuery("nolan").discovery).toBe(false);
  });

  it("recognises descriptions of what the user wants", () => {
    expect(parseQuery("something calm").discovery).toBe(true);
    expect(parseQuery("music for studying").discovery).toBe(true);
    expect(parseQuery("I want something atmospheric for tonight").discovery).toBe(true);
    expect(parseQuery("emotional but not depressing").discovery).toBe(true);
  });

  it("keeps multi-word titles as titles", () => {
    expect(parseQuery("the dark knight").discovery).toBe(false);
    expect(parseQuery("breaking bad").discovery).toBe(false);
  });

  it("pulls the target out of 'something like X'", () => {
    expect(parseQuery("something like Interstellar")).toMatchObject({ likeTarget: "interstellar", discovery: false });
    expect(parseQuery("movies similar to Arrival").likeTarget).toBe("arrival");
    expect(parseQuery("like").likeTarget).toBeNull();
  });
});

describe("matchTier", () => {
  it("orders exact, prefix, word, contains and fuzzy", () => {
    expect(matchTier("interstellar", "Interstellar")).toBe("exact");
    expect(matchTier("inter", "Interstellar")).toBe("prefix");
    expect(matchTier("dark knight", "The Dark Knight")).toBe("prefix");
    expect(matchTier("knight", "The Dark Knight")).toBe("word");
    expect(matchTier("stell", "Interstellar")).toBe("contains");
    expect(matchTier("interstelar", "Interstellar")).toBe("fuzzy");
  });
});

describe("rankHit", () => {
  it("never lets taste or popularity lift a weaker match over a stronger one", () => {
    const exact = rankHit({ query: "dark", matchedText: "Dark", similarity: 1, popularity: 0, tasteAffinity: 0 });
    const loved = rankHit({ query: "dark", matchedText: "The Dark Knight", similarity: 0.3, popularity: 100, tasteAffinity: 1 });
    expect(exact.score).toBeGreaterThan(loved.score);
    // The bonuses stay smaller than the gap between adjacent tiers.
    expect(MAX_POPULARITY_BONUS + MAX_TASTE_BONUS).toBeLessThan(10);
  });

  it("uses taste to order equally relevant results", () => {
    const a = rankHit({ query: "radio", matchedText: "Radiohead", similarity: 0.5, tasteAffinity: 1 });
    const b = rankHit({ query: "radio", matchedText: "Radio Moscow", similarity: 0.5, tasteAffinity: 0 });
    expect(a.score).toBeGreaterThan(b.score);
  });

  it("scores fuzzy matches by closeness, below every literal match", () => {
    const close = rankHit({ query: "interstelar", matchedText: "Interstellar", similarity: 0.79 });
    const far = rankHit({ query: "interstelar", matchedText: "Interstate 60", similarity: 0.4 });
    const literal = rankHit({ query: "stell", matchedText: "Interstellar", similarity: 0.2 });
    expect(close.score).toBeGreaterThan(far.score);
    expect(literal.score).toBeGreaterThan(close.score);
  });
});

describe("pickBestMatch", () => {
  it("leads with an exact match", () => {
    const hits = [
      { id: "a", score: 100, tier: "exact" as const },
      { id: "b", score: 90, tier: "prefix" as const },
    ];
    expect(pickBestMatch(hits)?.id).toBe("a");
  });

  it("declines when several results are equally plausible", () => {
    const hits = [
      { id: "a", score: 89, tier: "prefix" as const },
      { id: "b", score: 88.5, tier: "prefix" as const },
    ];
    expect(pickBestMatch(hits)).toBeNull();
    expect(pickBestMatch([{ id: "c", score: 40, tier: "fuzzy" as const }])).toBeNull();
  });
});

describe("didYouMean", () => {
  it("offers the corrected title when nothing matched literally", () => {
    expect(didYouMean("interstelar", [{ text: "Interstellar", similarity: 0.79, tier: "fuzzy" }])).toBe("Interstellar");
  });

  it("stays quiet when a literal match exists or the guess is too far", () => {
    expect(didYouMean("inter", [{ text: "Interstellar", similarity: 0.4, tier: "prefix" }])).toBeNull();
    expect(didYouMean("xyz", [{ text: "Interstellar", similarity: 0.36, tier: "fuzzy" }])).toBeNull();
  });

  it("measures transpositions as one edit", () => {
    expect(editDistance("teh", "the")).toBe(1);
    expect(editDistance("kitten", "sitting")).toBe(3);
  });
});
