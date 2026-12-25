// Claude (#452): synthetic tests for the pure performance-baseline helpers.
import { TARGETS, bucketOf, markdownTable, median, rank, summarizeCell, transferByBucket, verdict } from "./perf-baseline-lib.mjs";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(median([]) === null && median([NaN]) === null, "empty median is null");
assert(median([3, 1, 2]) === 2 && median([4, 1, 3, 2]) === 2.5, "median of odd and even counts");
assert(median([5, NaN, 1, 3]) === 3, "non-finite values are ignored");
const input = [3, 1, 2]; median(input);
assert(input.join() === "3,1,2", "median does not reorder its input");

assert(bucketOf("Script") === "js" && bucketOf("Stylesheet") === "css" && bucketOf("Font") === "font" && bucketOf("Image") === "image" && bucketOf("Document") === "document" && bucketOf("XHR") === "other", "resource types map to buckets");
const { totals, counts } = transferByBucket([{ type: "Script", bytes: 100 }, { type: "Script", bytes: 50 }, { type: "Font", bytes: 7 }, { type: "Fetch", bytes: -5 }, { type: "Image" }]);
assert(totals.js === 150 && totals.font === 7 && totals.other === 0 && totals.image === 0, "bytes are summed per bucket and negatives ignored");
assert(counts.js === 2 && counts.other === 1 && counts.image === 1, "requests are counted per bucket");

assert(verdict(2499, TARGETS.lcpMs) === "PASS" && verdict(2500, TARGETS.lcpMs) === "FAIL", "the target is exclusive");
assert(verdict(null, 1) === "NOT MEASURED" && verdict(undefined, 1) === "NOT MEASURED" && verdict(NaN, 1) === "NOT MEASURED", "missing data is never a pass");
assert(verdict(0.09, TARGETS.cls) === "PASS" && verdict(0.1, TARGETS.cls) === "FAIL", "CLS target is 0.1");

const run = (lcp: number, js = 100) => ({ ttfbMs: 10, fcpMs: 5, lcpMs: lcp, cls: 0.02, longTaskMs: 4, longTasks: 1, requests: 9, domNodes: 50, heapMb: 3, overflow: false, errors: 0, bytes: { js, css: 1, font: 2, image: 3, document: 4 } });
const cell = summarizeCell([run(900), run(3000), run(1000)]);
assert(cell.lcpMs === 1000 && cell.lcp === "PASS" && cell.runs === 3, "cells use the median, not the worst run");
assert(cell.inp === "NOT MEASURED", "INP is never reported by the lab harness");
assert(summarizeCell([run(2600)]).lcp === "FAIL", "over-target LCP fails");
assert(summarizeCell([{ ...run(1), overflow: true }, run(1)]).overflow, "overflow in any run is reported");
assert(summarizeCell([{ ...run(1), errors: 2 }, { ...run(1), errors: 1 }]).errors === 3, "console errors add up");
assert(summarizeCell([{ ...run(1), lcpMs: 0 / 0 }]).lcp === "NOT MEASURED", "a missing LCP is not measured");

const cells = [
  { route: "/a", width: 390, lcpMs: 1000, cls: 0.01, overflow: false },
  { route: "/b", width: 390, lcpMs: 5000, cls: 0.01, overflow: false },
  { route: "/c", width: 320, lcpMs: 100, cls: 0.4, overflow: false },
  { route: "/d", width: 320, lcpMs: 10, cls: 0, overflow: true },
];
const ranked = rank(cells).map((c: { route: string }) => c.route).join("");
assert(ranked === "/d/c/b/a", "overflow first, then the biggest overshoot of a target");
assert(cells.map(c => c.route).join("") === "/a/b/c/d", "ranking does not reorder the input");
assert(rank([{ route: "/x", width: 2, lcpMs: null, cls: null }, { route: "/x", width: 1, lcpMs: null, cls: null }]).map((c: { width: number }) => c.width).join() === "1,2", "ties break deterministically");

const table = markdownTable([{ route: "/", width: 390, theme: "light", load: "cold", lcpMs: 1234.6, cls: 0.0123, ttfbMs: 12, jsBytes: 2048, fontBytes: null, requests: 22, longTaskMs: 300, lcp: "PASS", clsVerdict: "PASS", inp: "NOT MEASURED", overflow: false }]);
assert(table.split("\n").length === 3 && table.includes("| 1235 | 0.012 | 12 | 2 | n/a | 22 | 300 | PASS | PASS | NOT MEASURED | no |"), "table row formatting");
console.log("performance baseline helper checks passed");
