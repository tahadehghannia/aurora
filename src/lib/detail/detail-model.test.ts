import { describe, expect, it } from "vitest";
import {
  connectionSummary,
  episodeNeighbours,
  formatAirDate,
  formatRuntime,
  formatTotalDuration,
  formatTrackTime,
  matchTaste,
  nextEpisode,
  parseArrival,
  ratedEvidence,
  type RatedTitle,
} from "@/lib/detail/detail-model";

describe("formatting", () => {
  it("formats runtimes the way people say them", () => {
    expect(formatRuntime(139)).toBe("2h 19m");
    expect(formatRuntime(120)).toBe("2h");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(null)).toBeNull();
    expect(formatRuntime(0)).toBeNull();
  });

  it("formats track and album durations", () => {
    expect(formatTrackTime(222)).toBe("3:42");
    expect(formatTrackTime(61)).toBe("1:01");
    expect(formatTotalDuration(2710)).toBe("45 min");
    expect(formatTotalDuration(4020)).toBe("1 hr 7 min");
    expect(formatTotalDuration(0)).toBeNull();
  });

  it("formats air dates without a timezone shift", () => {
    expect(formatAirDate(new Date("2024-03-12T00:00:00Z"))).toBe("12 March 2024");
    expect(formatAirDate(null)).toBeNull();
  });
});

describe("parseArrival", () => {
  it("recognises only known sources", () => {
    expect(parseArrival("pick")).toEqual({ key: "pick", label: "Tonight's pick for you", recommended: true });
    expect(parseArrival("friends")?.recommended).toBe(false);
    expect(parseArrival("totally-real-recommendation")).toBeNull();
    expect(parseArrival(undefined)).toBeNull();
    expect(parseArrival(["for-you", "x"])?.key).toBe("for-you");
  });
});

describe("matchTaste", () => {
  it("returns the viewer's preferences the title shares, in the viewer's order", () => {
    const result = matchTaste({
      moods: ["Tense", "Atmospheric"],
      genres: ["Sci-Fi", "Drama"],
      topMoods: ["Atmospheric", "Uplifting", "Tense"],
      topGenres: ["Drama", "Comedy"],
    });
    expect(result.moods).toEqual(["Atmospheric", "Tense"]);
    expect(result.genres).toEqual(["Drama"]);
    expect(result.matchedCount).toBe(3);
    expect(connectionSummary(result)).toBe("This matches 3 of your strongest preferences.");
  });

  it("says nothing when nothing matches", () => {
    const result = matchTaste({ moods: ["Calm"], genres: ["Horror"], topMoods: ["Dark"], topGenres: ["Comedy"] });
    expect(connectionSummary(result)).toBeNull();
  });
});

describe("ratedEvidence", () => {
  const base: Omit<RatedTitle, "id" | "title" | "score"> = {
    href: "/movie/x",
    kind: "movie",
    genres: [],
    moods: [],
  };
  const rated: RatedTitle[] = [
    { ...base, id: "a", title: "Interstellar", score: 5, genres: ["Sci-Fi", "Drama"], moods: ["Atmospheric"] },
    { ...base, id: "b", title: "Sicario", score: 4.5, genres: ["Thriller"], moods: [], creator: "Denis Villeneuve" },
    { ...base, id: "c", title: "Paddington", score: 5, genres: ["Comedy"], moods: ["Uplifting"] },
    { ...base, id: "d", title: "Solaris", score: 3, genres: ["Sci-Fi"], moods: ["Atmospheric"] },
    { ...base, id: "self", title: "Arrival", score: 5, genres: ["Sci-Fi"], moods: ["Atmospheric"] },
  ];
  const target = { id: "self", genres: ["Sci-Fi", "Drama"], moods: ["Atmospheric"], creator: "Denis Villeneuve" };

  it("puts the same creator first, then the strongest overlap", () => {
    const evidence = ratedEvidence(target, rated);
    expect(evidence.map((e) => e.title)).toEqual(["Sicario", "Interstellar"]);
    expect(evidence[0].shared).toBe("Also by Denis Villeneuve");
    expect(evidence[1].shared).toBe("Sci-Fi, atmospheric");
  });

  it("never cites unrelated, low-rated, or the title itself", () => {
    const titles = ratedEvidence(target, rated).map((e) => e.title);
    expect(titles).not.toContain("Paddington");
    expect(titles).not.toContain("Solaris");
    expect(titles).not.toContain("Arrival");
  });
});

describe("series progress", () => {
  const episodes = [1, 2, 3].map((n) => ({ id: `e${n}`, slug: `e${n}`, title: `Ep ${n}`, season: 1, episodeNumber: n }));

  it("starts, continues after the furthest watched, and offers a rewatch at the end", () => {
    expect(nextEpisode(episodes, new Set())).toMatchObject({ mode: "start", episode: { id: "e1" } });
    expect(nextEpisode(episodes, new Set(["e1"]))).toMatchObject({ mode: "continue", episode: { id: "e2" } });
    // Skipping around still continues from the furthest point.
    expect(nextEpisode(episodes, new Set(["e2"]))).toMatchObject({ mode: "continue", episode: { id: "e3" } });
    expect(nextEpisode(episodes, new Set(["e1", "e2", "e3"]))).toMatchObject({ mode: "rewatch" });
    expect(nextEpisode([], new Set())).toBeNull();
  });

  it("finds neighbours and handles the ends", () => {
    expect(episodeNeighbours(episodes, "e2")).toMatchObject({ previous: { id: "e1" }, next: { id: "e3" } });
    expect(episodeNeighbours(episodes, "e1").previous).toBeNull();
    expect(episodeNeighbours(episodes, "e3").next).toBeNull();
  });
});
