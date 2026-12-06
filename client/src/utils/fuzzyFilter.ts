import { defaultFilter } from "cmdk";

/**
 * Fuzzy filter for the cmdk Command component.
 *
 * cmdk's own `defaultFilter` (the `command-score` algorithm) already handles
 * exact, prefix, word-boundary and in-order subsequence ("abbreviation")
 * matches, and ranks them with useful, nuanced scores. We keep all of that and
 * only add what it lacks: tolerance for typos that break its in-order matching,
 * such as substitutions ("Runninh" → "Running") where the default returns 0.
 *
 * Strategy:
 *   1. Defer to `defaultFilter`. If it matches (> 0), return its score so the
 *      built-in ranking is preserved.
 *   2. Otherwise fall back to a bounded edit-distance check and return a graded
 *      score (kept below cmdk's contiguous-match scores) for typo matches, so a
 *      typo never outranks a real substring match and the closest typo ranks
 *      first.
 *
 * Edit-distance thresholds scale with query length so short queries stay
 * precise (a 1-edit window on a 2-char query would match almost anything):
 *   length < 3  → 0 errors allowed (typo fallback disabled)
 *   length 3–5  → 1 error allowed
 *   length ≥ 6  → 2 errors allowed
 *
 * Compatible with cmdk's `filter` prop: `(value, search, keywords?) => number`.
 */
export function fuzzyFilter(
  value: string,
  search: string,
  keywords?: string[]
): number {
  const query = search.trim();
  if (query.length === 0) return 1;

  const baseScore = defaultFilter(value, query, keywords);
  if (baseScore > 0) return baseScore;

  return typoToleranceScore(value, query, keywords);
}

/**
 * Graded score for queries within the allowed edit distance against `value` or
 * any entry in `keywords`, else 0.
 *
 * The score sits in a low band (below ~0.15). cmdk's `defaultFilter` scores
 * contiguous substring matches at roughly 0.17 or higher, so keeping typo
 * matches beneath that band guarantees a real substring match always ranks
 * above a typo. Within the band the score scales with match quality (fewer
 * edits → higher score), so the closest typo appears first.
 */
function typoToleranceScore(
  value: string,
  query: string,
  keywords?: string[]
): number {
  const maxErrors = query.length < 3 ? 0 : query.length < 6 ? 1 : 2;
  if (maxErrors === 0) return 0;

  const srch = query.toLowerCase();
  let distance = minEditDistanceInSubstring(value.toLowerCase(), srch);
  for (const keyword of keywords ?? []) {
    const candidate = minEditDistanceInSubstring(keyword.toLowerCase(), srch);
    if (candidate < distance) distance = candidate;
  }
  if (distance > maxErrors) return 0;

  // distance is always >= 1 here: a distance of 0 is an exact substring, which
  // `defaultFilter` would already have scored above 0 before we got here.
  const TYPO_BAND_CEILING = 0.15;
  return TYPO_BAND_CEILING * (1 - distance / (srch.length + 1));
}

/**
 * Returns the minimum edit distance between `pattern` and any substring of
 * `text` (insertions, deletions, substitutions each cost 1).
 *
 * Setting `dp[0][j] = 0` gives "free" alignment to any starting position in
 * `text`, making this a fuzzy substring search rather than a full-string
 * comparison.
 */
function minEditDistanceInSubstring(text: string, pattern: string): number {
  const m = pattern.length;
  const n = text.length;

  // prev[i] = edit distance for pattern[0..i-1] aligned up to previous text col
  const prev = Array.from({ length: m + 1 }, (_, i) => i);
  const curr = Array.from({ length: m + 1 }, () => 0);
  let minDist = m;

  for (let j = 1; j <= n; j++) {
    curr[0] = 0; // free to start the pattern anywhere in text
    for (let i = 1; i <= m; i++) {
      curr[i] =
        pattern[i - 1] === text[j - 1]
          ? prev[i - 1]
          : 1 + Math.min(prev[i - 1], prev[i], curr[i - 1]);
    }
    if (curr[m] < minDist) minDist = curr[m];
    for (let i = 0; i <= m; i++) prev[i] = curr[i];
  }

  return minDist;
}
