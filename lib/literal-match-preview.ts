// Claude (#158): first slice of manuscript-wide find and replace, a read-only literal match
// preview over plain-text fragments the caller supplies. It returns ranges only. It never
// replaces anything, runs no regular expression, reads no editor state and does not touch
// global search.
//
// Matching is exact and literal: the query is compared code unit for code unit, with no case
// folding and no Unicode normalization (so an NFC "é" does not match an NFD "é"). Matches are
// non-overlapping, scanned left to right ("aa" in "aaaa" gives two). A match is reported only
// when both ends fall on a grapheme-cluster boundary, so a query of "ב" never claims the base
// letter of "בְּ" and leaves its points behind, and half of a surrogate pair or an emoji
// sequence is never selected. Hits that would cut a cluster are counted, not returned.
//
// Ranges are UTF-16 code unit offsets into the fragment text, end exclusive.

export type TextFragment = { id: string; text: string };
export type LiteralMatch = { fragmentId: string; start: number; end: number };

export type LiteralMatchPreview = {
  matches: LiteralMatch[];
  // Matches that were found and returned (equals matches.length unless truncated).
  total: number;
  fragmentsWithMatches: number;
  // Literal hits skipped because they would split a grapheme cluster.
  skippedSplitMatches: number;
  truncated: boolean;
  // Why nothing was searched, when that is the case.
  reason?: "empty-query" | "invalid-query" | "query-too-long";
};

export const MAX_QUERY_LENGTH = 500;
export const DEFAULT_MAX_MATCHES = 1000;
export const HARD_MAX_MATCHES = 10_000;

const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });

// Offsets where a grapheme cluster starts or the text ends.
function clusterBoundaries(text: string): Set<number> {
  const boundaries = new Set<number>([text.length]);
  for (const { index } of segmenter.segment(text)) boundaries.add(index);
  return boundaries;
}

const wellFormed = (text: string) => !/[\ud800-\udfff]/u.test(text);

export function previewLiteralMatches(
  fragments: readonly TextFragment[],
  query: string,
  options: { maxMatches?: number } = {},
): LiteralMatchPreview {
  const empty = (reason?: LiteralMatchPreview["reason"]): LiteralMatchPreview => ({ matches: [], total: 0, fragmentsWithMatches: 0, skippedSplitMatches: 0, truncated: false, ...(reason ? { reason } : {}) });
  if (typeof query !== "string" || query.length === 0) return empty("empty-query");
  if (query.length > MAX_QUERY_LENGTH) return empty("query-too-long");
  // A lone surrogate can never be a whole character, so it is not a searchable query.
  if (!wellFormed(query)) return empty("invalid-query");
  const requested = options.maxMatches;
  const limit = typeof requested === "number" && Number.isInteger(requested) && requested > 0 ? Math.min(requested, HARD_MAX_MATCHES) : DEFAULT_MAX_MATCHES;

  const matches: LiteralMatch[] = [];
  let skipped = 0;
  let withMatches = 0;
  let truncated = false;
  for (const fragment of Array.isArray(fragments) ? fragments : []) {
    if (!fragment || typeof fragment.id !== "string" || typeof fragment.text !== "string") continue;
    const text = fragment.text;
    let boundaries: Set<number> | null = null;
    let found = 0;
    let from = 0;
    while (from <= text.length - query.length) {
      const at = text.indexOf(query, from);
      if (at === -1) break;
      const end = at + query.length;
      boundaries ??= clusterBoundaries(text);
      if (!boundaries.has(at) || !boundaries.has(end)) { skipped++; from = at + 1; continue; }
      if (matches.length >= limit) { truncated = true; break; }
      matches.push({ fragmentId: fragment.id, start: at, end });
      found++;
      from = end;
    }
    if (found) withMatches++;
    if (truncated) break;
  }
  return { matches, total: matches.length, fragmentsWithMatches: withMatches, skippedSplitMatches: skipped, truncated };
}
