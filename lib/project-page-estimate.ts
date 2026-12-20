export const estimateWordsPerPage = 300;

/** The RPC may predate these fields. Absence or malformed values aren't zero. */
export function originalProgressTotals(input: {
  articleCount?: unknown;
  originalWordCount?: unknown;
} | null) {
  const count = (value: unknown): number | null =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
  const articles = count(input?.articleCount);
  const words = count(input?.originalWordCount);
  return { articles, pages: words === null ? null : Math.ceil(words / estimateWordsPerPage) };
}
