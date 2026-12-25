// Claude (#185): first slice of missing verse and text validation, a pure coverage helper.
//
// Compares a *supplied* expected verse sequence with the verse ids that were actually saved.
// It never infers what the source should contain, reads no translations or imports, and
// changes nothing. Ids are opaque strings (the app uses OSIS ids such as "Gen.1.1"), so the
// same helper works for any book, language or script. Reuses the `omittedInBase` idea from
// `ReaderVerse`: the caller passes those ids as intentionally omitted.

export type VerseCoverage = {
  expectedCount: number;
  // Expected and saved (including saved verses that are also marked omitted).
  covered: number;
  // Expected, not saved, not intentionally omitted: the actual gaps. In expected order.
  missing: string[];
  // Expected, not saved, and intentionally omitted. In expected order.
  omitted: string[];
  // Saved more than once, with the count. In order of first appearance.
  duplicates: { id: string; count: number }[];
  // Saved ids not in the expected sequence. In order of first appearance.
  unexpected: string[];
  // Saved ids that break the expected order (all but a longest in-order run). In saved order.
  outOfOrder: string[];
  // Expected ids supplied more than once, counted once each. A caller bug worth surfacing.
  repeatedExpected: string[];
  // Ids ignored because they were not non-empty strings.
  invalid: number;
  // True when nothing is missing, duplicated, unexpected or out of order.
  ok: boolean;
};

const usable = (id: unknown): id is string => typeof id === "string" && id.length > 0;

export function verseCoverage(
  expected: readonly string[],
  saved: readonly string[],
  omitted: readonly string[] = [],
): VerseCoverage {
  let invalid = 0;
  const position = new Map<string, number>();
  const repeatedExpected: string[] = [];
  const repeatedSeen = new Set<string>();
  const order: string[] = [];
  for (const id of expected) {
    if (!usable(id)) { invalid++; continue; }
    if (position.has(id)) { if (!repeatedSeen.has(id)) { repeatedSeen.add(id); repeatedExpected.push(id); } continue; }
    position.set(id, order.length);
    order.push(id);
  }
  const intentionallyOmitted = new Set<string>();
  for (const id of omitted) { if (usable(id)) intentionallyOmitted.add(id); else invalid++; }

  const counts = new Map<string, number>();
  const firstSeen: string[] = [];
  for (const id of saved) {
    if (!usable(id)) { invalid++; continue; }
    if (!counts.has(id)) firstSeen.push(id);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const missing: string[] = [];
  const omittedGaps: string[] = [];
  for (const id of order) {
    if (counts.has(id)) continue;
    (intentionallyOmitted.has(id) ? omittedGaps : missing).push(id);
  }
  const duplicates = firstSeen.filter(id => counts.get(id)! > 1).map(id => ({ id, count: counts.get(id)! }));
  const unexpected = firstSeen.filter(id => !position.has(id));
  const known = firstSeen.filter(id => position.has(id));
  const inRun = longestIncreasingRun(known.map(id => position.get(id)!));
  const outOfOrder = known.filter((_, index) => !inRun.has(index));

  return {
    expectedCount: order.length,
    covered: order.length - missing.length - omittedGaps.length,
    missing, omitted: omittedGaps, duplicates, unexpected, outOfOrder, repeatedExpected, invalid,
    ok: !missing.length && !duplicates.length && !unexpected.length && !outOfOrder.length,
  };
}

// Indexes (into `values`) of one longest strictly increasing subsequence, O(n log n), deterministic.
function longestIncreasingRun(values: readonly number[]): Set<number> {
  const tails: number[] = [];
  const previous: number[] = new Array(values.length).fill(-1);
  values.forEach((value, index) => {
    let low = 0, high = tails.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (values[tails[mid]] < value) low = mid + 1; else high = mid;
    }
    if (low > 0) previous[index] = tails[low - 1];
    tails[low] = index;
  });
  const run = new Set<number>();
  for (let index = tails.at(-1) ?? -1; index !== -1; index = previous[index]) run.add(index);
  return run;
}
