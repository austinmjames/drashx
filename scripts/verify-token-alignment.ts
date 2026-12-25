import assert from "node:assert/strict";
import { MAX_ALIGNMENT_LINKS, MAX_ALIGNMENT_TOKENS, validateAlignmentFixture } from "../lib/token-alignment";

const r = (start: number, end = start) => ({ start, end });
const link = (id: unknown, source: unknown, target: unknown) => ({ id, source, target });
const fx = (links: unknown, extra: Record<string, unknown> = {}) => ({ sourceTokens: ["בְּרֵאשִׁית", "בָּרָא", "אֱלֹהִים"], targetTokens: ["In", "the", "beginning", "God", "created"], links, ...extra });
const codes = (input: unknown) => validateAlignmentFixture(input).issues.map(i => `${i.code}${i.link === undefined ? "" : `:${i.link}`}${i.side ? `:${i.side}` : ""}`);

// Valid fixture: kinds, sorting and unaligned tokens.
let out = validateAlignmentFixture(fx([link("b", [r(1)], [r(4)]), link("a", [r(0)], [r(0, 2)]), link("c", [r(2)], [r(3)])]));
assert.deepEqual(out.issues, []);
assert.deepEqual(out.links.map(l => [l.id, l.kind]), [["a", "one-to-many"], ["b", "one-to-one"], ["c", "one-to-one"]]);
assert.deepEqual(out.unaligned, { source: [], target: [] });
out = validateAlignmentFixture(fx([link("a", [r(0)], [r(0)])]));
assert.deepEqual(out.unaligned, { source: [1, 2], target: [1, 2, 3, 4] });
assert.deepEqual(validateAlignmentFixture(fx([])).unaligned, { source: [0, 1, 2], target: [0, 1, 2, 3, 4] });

// Many-to-one and many-to-many, by tokens covered (one range of two tokens, or two separate ranges).
assert.equal(validateAlignmentFixture(fx([link("a", [r(0, 1)], [r(0)])])).links[0].kind, "many-to-one");
assert.equal(validateAlignmentFixture(fx([link("a", [r(0), r(2)], [r(3)])])).links[0].kind, "many-to-one");
assert.equal(validateAlignmentFixture(fx([link("a", [r(0)], [r(0), r(2)])])).links[0].kind, "one-to-many");
assert.equal(validateAlignmentFixture(fx([link("a", [r(0, 1)], [r(3, 4)])])).links[0].kind, "many-to-many");
assert.equal(validateAlignmentFixture(fx([link("a", [r(0)], [r(0)])])).links[0].kind, "one-to-one");
// Ranges within a link are sorted; separate source words aligned to one target word is accepted.
out = validateAlignmentFixture(fx([link("a", [r(2), r(0)], [r(3)])]));
assert.deepEqual(out.links[0].source, [r(0), r(2)]);
// Ranges are copied, not shared.
const input = fx([link("a", [r(0)], [r(0)])]); out = validateAlignmentFixture(input);
out.links[0].source[0].start = 9; assert.equal(((input.links as { source: { start: number }[] }[])[0].source)[0].start, 0);

// Missing endpoints.
assert.deepEqual(codes(fx([link("a", [r(0)], undefined)])), ["missing-endpoint:0:target"]);
assert.deepEqual(codes(fx([link("a", [], [r(0)])])), ["missing-endpoint:0:source"]);
assert.deepEqual(codes(fx([link("a", null, [])])), ["missing-endpoint:0:source", "missing-endpoint:0:target"]);
assert.deepEqual(codes(fx([{ id: "a" }])), ["missing-endpoint:0:source", "missing-endpoint:0:target"]);
// Out of range: past the last token, both sides.
assert.deepEqual(codes(fx([link("a", [r(0, 2)], [r(0, 4)])])), []);
assert.deepEqual(codes(fx([link("a", [r(0, 3)], [r(0)])])), ["out-of-range:0:source"]);
assert.deepEqual(codes(fx([link("a", [r(0)], [r(5)])])), ["out-of-range:0:target"]);
assert.deepEqual(codes(fx([link("a", [r(3)], [r(5)])])), ["out-of-range:0:source", "out-of-range:0:target"]);
// Malformed ranges.
for (const bad of [{ start: -1, end: 0 }, { start: 2, end: 1 }, { start: 0.5, end: 1 }, { start: 0, end: 1.5 }, { start: 0, end: Number.NaN }, { start: Number.NaN, end: 1 }, { start: "0", end: 1 }, { start: 0 }, null, 5, "0-1", [0, 1]]) assert.deepEqual(codes(fx([link("a", [bad], [r(0)])])), ["invalid-range:0:source"], JSON.stringify(bad));
assert.deepEqual(codes(fx([link("a", "x", [r(0)])])), ["invalid-range:0:source"]);
assert.deepEqual(codes(fx([link("a", [r(0)], Array(51).fill(r(0)))])), ["invalid-range:0:target"]);
assert.deepEqual(codes(fx([link("a", [r(0)], Array.from({ length: 50 }, () => r(0)))])).includes("invalid-range:0:target"), false);

// Overlap inside a link, touching ranges included; adjacent but not touching is fine.
assert.deepEqual(codes(fx([link("a", [r(0, 1), r(1, 2)], [r(0)])])), ["overlapping-ranges:0:source"]);
assert.deepEqual(codes(fx([link("a", [r(0, 2), r(1)], [r(0)])])), ["overlapping-ranges:0:source"]);
assert.deepEqual(codes(fx([link("a", [r(0), r(0)], [r(0)])])), ["overlapping-ranges:0:source"]);
assert.deepEqual(codes(fx([link("a", [r(0), r(1)], [r(0)])])), []);
// Overlap between links: any shared token on either side; the first link wins.
out = validateAlignmentFixture(fx([link("a", [r(0, 1)], [r(0)]), link("b", [r(1, 2)], [r(1)]), link("c", [r(2)], [r(0, 1)]), link("d", [r(2)], [r(2)])]));
assert.deepEqual(out.issues.map(i => `${i.code}:${i.link}:${i.side}`), ["overlaps-other-link:1:source", "overlaps-other-link:2:target"]);
assert.deepEqual(out.links.map(l => l.id), ["a", "d"]);
assert.deepEqual(validateAlignmentFixture(fx([link("a", [r(0)], [r(0)]), link("b", [r(0)], [r(0)])])).issues.map(i => `${i.side}`), ["source", "target"]);
// Rejected links reserve nothing.
out = validateAlignmentFixture(fx([link("a", [r(0)], [r(9)]), link("b", [r(0)], [r(0)])]));
assert.deepEqual(out.issues.map(i => i.code), ["out-of-range"]);
assert.deepEqual(out.links.map(l => l.id), ["b"]);

// Ids.
for (const id of ["", "A", "a b", "-a", 5, null, undefined, "x".repeat(65)]) assert.deepEqual(codes(fx([link(id, [r(0)], [r(0)])])), ["invalid-id:0"], String(id));
assert.deepEqual(codes(fx([link("x".repeat(64), [r(0)], [r(0)])])), []);
assert.deepEqual(codes(fx([link("a", [r(0)], [r(0)]), link("a", [r(1)], [r(1)])])), ["duplicate-id:1"]);

// Bidirectional content is preserved exactly: no trimming, normalization or reordering.
const tokens = ["\u200Fבְּרֵאשִׁ֖ית\u200E", "e\u0301", "\u00E9", " spaced ", "\u202Bx\u202C", "ὁ\u0301", "👨\u200D👩"];
out = validateAlignmentFixture({ sourceTokens: tokens, targetTokens: [...tokens].reverse(), links: [link("a", [r(0)], [r(6)])], sourceDirection: "rtl", targetDirection: "ltr" });
assert.deepEqual(out.issues, []);
assert.deepEqual(out.sourceTokens, tokens);
assert.deepEqual(out.targetTokens, [...tokens].reverse());
tokens.forEach((t, i) => assert.ok(Object.is(out.sourceTokens[i], t)));
assert.deepEqual([out.sourceDirection, out.targetDirection], ["rtl", "ltr"]);
assert.deepEqual([validateAlignmentFixture(fx([])).sourceDirection, validateAlignmentFixture(fx([])).targetDirection], ["auto", "auto"]);
for (const d of ["left", "RTL", "", 1, null]) assert.deepEqual(codes(fx([], { sourceDirection: d })), ["invalid-direction:source"], String(d));
assert.deepEqual(codes(fx([], { targetDirection: "x" })), ["invalid-direction:target"]);
// The returned tokens are copies.
const src = ["a", "b"]; const o2 = validateAlignmentFixture({ sourceTokens: src, targetTokens: ["x"], links: [] }); o2.sourceTokens.push("z"); assert.deepEqual(src, ["a", "b"]);

// Tokens: strings only, non-empty, bounded. Bad token lists stop validation of links.
for (const bad of [[""], [1], [null], "abc", undefined, [["a"]]]) {
  const x = validateAlignmentFixture({ sourceTokens: bad, targetTokens: ["x"], links: [link("a", [r(0)], [r(0)])] });
  assert.deepEqual(x.issues, [{ code: "invalid-tokens", side: "source" }], JSON.stringify(bad));
  assert.deepEqual([x.links, x.sourceTokens, x.targetTokens], [[], [], []]);
}
assert.deepEqual(validateAlignmentFixture({ sourceTokens: [], targetTokens: [""], links: [] }).issues, [{ code: "invalid-tokens", side: "target" }]);
assert.deepEqual(validateAlignmentFixture({ sourceTokens: [], targetTokens: [], links: [] }).issues, []);
assert.deepEqual(validateAlignmentFixture({ sourceTokens: [1], targetTokens: [2], links: [] }).issues.map(i => i.side), ["source", "target"]);
const big = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);
assert.equal(MAX_ALIGNMENT_TOKENS, 5000);
assert.deepEqual(validateAlignmentFixture({ sourceTokens: big(5000), targetTokens: ["x"], links: [] }).issues, []);
assert.deepEqual(validateAlignmentFixture({ sourceTokens: big(5001), targetTokens: ["x"], links: [] }).issues, [{ code: "invalid-tokens", side: "source" }]);

// Containers and limits.
for (const bad of [null, undefined, 5, "x", []]) assert.deepEqual(validateAlignmentFixture(bad).issues, [{ code: "invalid-fixture" }]);
assert.deepEqual(validateAlignmentFixture({ sourceTokens: ["a"], targetTokens: ["b"] }).issues, [{ code: "invalid-link" }]);
assert.deepEqual(codes(fx([null, 5, [], "s"])), ["invalid-link:0", "invalid-link:1", "invalid-link:2", "invalid-link:3"]);
const manyLinks = validateAlignmentFixture({ sourceTokens: big(5000), targetTokens: big(5000), links: Array.from({ length: MAX_ALIGNMENT_LINKS + 3 }, (_, i) => link(`l${i}`, [r(i % 5000)], [r(i % 5000)])) });
assert.equal(MAX_ALIGNMENT_LINKS, 5000);
assert.equal(manyLinks.issues.filter(i => i.code === "too-many-links").length, 1);
assert.equal(manyLinks.links.length, 5000);
assert.ok(!JSON.stringify(validateAlignmentFixture({ sourceTokens: ["SECRET"], targetTokens: [5], links: [] }).issues).includes("SECRET"));
const snap = JSON.stringify(input); validateAlignmentFixture(input); assert.equal(JSON.stringify(input), snap);

console.log("token alignment verified");
