import { resolveConcepts } from "@/lib/mood/vocabulary";

/**
 * Reading a search query: normalising it the same way the database index
 * does, and deciding whether the user is looking for a specific thing or
 * describing a feeling.
 *
 * Pure functions only; everything here is unit-tested.
 */

/**
 * Lowercase, accents folded, punctuation turned into spaces. Mirrors the SQL
 * `aurora_search_norm` so client-side ranking and the index agree on what
 * "the same text" means.
 */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export interface ParsedQuery {
  raw: string;
  /** Normalised text used for matching. */
  text: string;
  /**
   * The user is describing what they want ("something calm tonight") rather
   * than naming it. Search still runs; discovery is offered alongside.
   */
  discovery: boolean;
  /** "something like Interstellar" -> "interstellar". */
  likeTarget: string | null;
  /** Mood concepts the phrase mentions, for the "Read as" line. */
  moods: string[];
}

/** Openings that mark a description, not a title. */
const DESCRIPTION_OPENERS = [
  /^(i want|i'd like|i would like|give me|show me|find me|recommend|suggest)\b/,
  /^(something|anything)\b/,
  /^(i'?m in the mood|in the mood)\b/,
  /^(music|songs|playlist|a playlist|albums?) (for|to)\b/,
  /^(movies?|films?|shows?|series|tv) (for|to|about|that|with)\b/,
  /^(what should i|what to) (watch|listen)\b/,
];

const LIKE_PATTERN = /^(?:something|anything|movies?|films?|shows?|series|music|songs|stuff)?\s*(?:like|similar to)\s+(.+)$/;

export function parseQuery(raw: string): ParsedQuery {
  const trimmed = raw.trim();
  const lower = trimmed.toLowerCase();
  const text = normalize(trimmed);

  const like = LIKE_PATTERN.exec(lower);
  const likeTarget = like ? normalize(like[1]) || null : null;

  const words = text.split(" ").filter(Boolean);
  const moods = resolveConcepts(lower).map((concept) => concept.label);

  // A single word is always treated as a name first: "Dark" is a series as
  // well as a mood, and "Heat" is a film. Discovery needs a phrase.
  const opener = DESCRIPTION_OPENERS.some((pattern) => pattern.test(lower));
  const moodPhrase = words.length >= 3 && moods.length > 0 && /\b(but|not|and|for|tonight|today)\b/.test(lower);
  const discovery = !likeTarget && words.length >= 2 && (opener || moodPhrase);

  return { raw: trimmed, text, discovery, likeTarget, moods };
}

/** Damerau-Levenshtein distance (optimal string alignment), for "Did you mean". */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d: number[][] = Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[rows - 1][cols - 1];
}
