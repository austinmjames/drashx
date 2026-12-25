// Claude (#186): pure revision comparison over two supplied verse strings. The strings are split
// into grapheme clusters (Intl.Segmenter), so a Hebrew letter with its points and cantillation, or
// a Greek letter with its accents, is never torn apart, and clusters are compared exactly (no
// normalization: a changed vowel point is a change). The result is an ordered list of equal /
// delete / insert segments where the equal and delete segments rebuild `before` and the equal and
// insert segments rebuild `after`. No history queries, storage, permissions or restore actions.

export type RevisionOp = "equal" | "delete" | "insert";
export type RevisionSegment = { op: RevisionOp; text: string };
export type RevisionIssueCode = "invalid-input" | "too-large";
export type RevisionComparison = {
  identical: boolean;
  segments: RevisionSegment[];
  // Grapheme counts.
  stats: { equal: number; deleted: number; inserted: number };
  issues: { code: RevisionIssueCode }[];
};

// Larger inputs are not diffed cell by cell; they come back as one delete and one insert.
export const MAX_REVISION_GRAPHEMES = 3000;
const segmenter = new Intl.Segmenter("und", { granularity: "grapheme" });
const graphemes = (text: string): string[] => Array.from(segmenter.segment(text), s => s.segment);

// Whole words, each with the space after it, for people reading prose.
const words = (text: string): string[] => text.match(/\S+\s*|\s+/gu) ?? [];

// With unit "word", stats and the size limit count words instead of graphemes.
export function compareRevisions(before: unknown, after: unknown, unit: "grapheme" | "word" = "grapheme"): RevisionComparison {
  if (typeof before !== "string" || typeof after !== "string") return { identical: false, segments: [], stats: { equal: 0, deleted: 0, inserted: 0 }, issues: [{ code: "invalid-input" }] };
  const cut = unit === "word" ? words : graphemes, a = cut(before), b = cut(after);
  const stats = { equal: 0, deleted: 0, inserted: 0 };
  const segments: RevisionSegment[] = [];
  const issues: { code: RevisionIssueCode }[] = [];
  // The shared start and end are maximal, so the middle never begins or ends with an equal run and
  // neighbouring segments always differ in op.
  const emit = (op: RevisionOp, parts: string[]) => { if (parts.length === 0) return; segments.push({ op, text: parts.join("") }); stats[op === "equal" ? "equal" : op === "delete" ? "deleted" : "inserted"] += parts.length; };

  // Shared start and end need no table.
  let start = 0;
  while (start < a.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  emit("equal", a.slice(0, start));

  const x = a.slice(start, endA), y = b.slice(start, endB);
  if (x.length > MAX_REVISION_GRAPHEMES || y.length > MAX_REVISION_GRAPHEMES) {
    issues.push({ code: "too-large" });
    emit("delete", x); emit("insert", y);
  } else {
    // Longest common subsequence of the differing middle, built from the end so the walk below goes forward.
    const w = y.length + 1;
    const lcs = new Uint16Array((x.length + 1) * w);
    for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) {
      lcs[i * w + j] = x[i] === y[j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
    }
    let i = 0, j = 0;
    const run = { op: "equal" as RevisionOp, parts: [] as string[] };
    const flush = () => { emit(run.op, run.parts); run.parts = []; };
    const add = (op: RevisionOp, part: string) => { if (run.op !== op) { flush(); run.op = op; } run.parts.push(part); };
    while (i < x.length || j < y.length) {
      if (x[i] === y[j]) { add("equal", x[i]); i++; j++; }
      // On a tie, deletions come before insertions, so a replaced word reads old then new.
      else if (j >= y.length || (i < x.length && lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) { add("delete", x[i]); i++; }
      else { add("insert", y[j]); j++; }
    }
    flush();
  }
  emit("equal", a.slice(endA));
  return { identical: before === after, segments, stats, issues };
}
