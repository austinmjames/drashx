import assert from "node:assert/strict";
import { compareRevisions, MAX_REVISION_GRAPHEMES, type RevisionComparison } from "../lib/revision-comparison";

const seg = (r: RevisionComparison) => r.segments.map(s => `${s.op}:${s.text}`);
const rebuildBefore = (r: RevisionComparison) => r.segments.filter(s => s.op !== "insert").map(s => s.text).join("");
const rebuildAfter = (r: RevisionComparison) => r.segments.filter(s => s.op !== "delete").map(s => s.text).join("");
const graphemeCount = (s: string) => Array.from(new Intl.Segmenter("und", { granularity: "grapheme" }).segment(s)).length;

// Empty and identical versions.
assert.deepEqual(compareRevisions("", ""), { identical: true, segments: [], stats: { equal: 0, deleted: 0, inserted: 0 }, issues: [] });
let r = compareRevisions("In the beginning", "In the beginning");
assert.deepEqual([r.identical, seg(r), r.stats], [true, ["equal:In the beginning"], { equal: 16, deleted: 0, inserted: 0 }]);
r = compareRevisions("", "new verse");
assert.deepEqual([r.identical, seg(r), r.stats], [false, ["insert:new verse"], { equal: 0, deleted: 0, inserted: 9 }]);
r = compareRevisions("old verse", "");
assert.deepEqual([r.identical, seg(r), r.stats], [false, ["delete:old verse"], { equal: 0, deleted: 9, inserted: 0 }]);
assert.deepEqual(seg(compareRevisions(" ", "")), ["delete: "]);

// Segment ordering: left to right, a replaced span reads old then new, equal runs merge.
assert.deepEqual(seg(compareRevisions("In the beginning God created", "In the start God made")).slice(0, 4), ["equal:In the ", "delete:beginning", "insert:start", "equal: God "]);
assert.deepEqual(seg(compareRevisions("abc", "axc")), ["equal:a", "delete:b", "insert:x", "equal:c"]);
assert.deepEqual(seg(compareRevisions("abc", "abXc")), ["equal:ab", "insert:X", "equal:c"]);
assert.deepEqual(seg(compareRevisions("abXc", "abc")), ["equal:ab", "delete:X", "equal:c"]);
assert.deepEqual(seg(compareRevisions("Xabc", "abcY")), ["delete:X", "equal:abc", "insert:Y"]);
assert.deepEqual(seg(compareRevisions("aXbXc", "abc")), ["equal:a", "delete:X", "equal:b", "delete:X", "equal:c"]);
assert.deepEqual(seg(compareRevisions("ab", "ba")), ["delete:a", "equal:b", "insert:a"]);
assert.deepEqual(seg(compareRevisions("aaa", "aa")), ["equal:aa", "delete:a"]);
assert.deepEqual(seg(compareRevisions("aa", "aaa")), ["equal:aa", "insert:a"]);
// No two neighbouring segments share an op, and none is empty.
for (const [a, b] of [["abcabba", "cbabac"], ["kitten", "sitting"], ["אבגדה", "אגדהו"]]) {
  const x = compareRevisions(a, b);
  assert.ok(x.segments.every((s, i) => s.text !== "" && (i === 0 || x.segments[i - 1].op !== s.op)));
}

// Hebrew: a letter with its points is one unit, so a changed point replaces the whole letter cluster.
const bereshit = "בְּרֵאשִׁית";
r = compareRevisions(bereshit, "בָּרֵאשִׁית");
assert.deepEqual(seg(r), ["delete:בְּ", "insert:בָּ", "equal:רֵאשִׁית"]);
assert.deepEqual(r.stats, { equal: 5, deleted: 1, inserted: 1 });
// Pointed vs unpointed text differ in every pointed letter, never in a detached mark.
r = compareRevisions("שָׁלוֹם", "שלום");
for (const s of r.segments) assert.equal(Array.from(new Intl.Segmenter("und", { granularity: "grapheme" }).segment(s.text)).map(g => g.segment).join(""), s.text);
assert.ok(r.segments.every(s => !/^[\u0591-\u05C7]/u.test(s.text)));
assert.equal(rebuildBefore(r), "שָׁלוֹם");
assert.equal(rebuildAfter(r), "שלום");
// Cantillation and maqaf survive in equal runs and in changes.
const verse = "וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י אֽוֹר";
r = compareRevisions(verse, verse.replace("יְהִ֣י", "יְהִי"));
assert.deepEqual(r.segments.map(s => s.op), ["equal", "delete", "insert", "equal"]);
assert.equal(r.segments[0].text.includes("אֱלֹהִ֖ים ") && r.segments[0].text.endsWith("יְ"), true);
assert.equal(r.segments[1].text, "הִ֣");
assert.equal(r.segments[2].text, "הִ");
assert.equal(rebuildBefore(r), verse);
assert.equal(compareRevisions("אל־נא", "אל־נא").identical, true);
// Mark order is exact: canonically equivalent but differently ordered marks are a difference.
const pointsA = "שׁ\u05B8", pointsB = "ש\u05B8\u05C1";
assert.equal(pointsA.normalize("NFC") === pointsB.normalize("NFC"), true);
assert.equal(compareRevisions(pointsA, pointsB).identical, false);

// Greek: accents and breathing stay with their letters; a changed accent replaces the cluster.
r = compareRevisions("ἐν ἀρχῇ ἦν ὁ λόγος", "ἐν ἀρχῇ ἦν ὁ λογος");
assert.deepEqual(r.segments.map(s => s.op), ["equal", "delete", "insert", "equal"]);
assert.deepEqual([r.segments[1].text, r.segments[2].text], ["ό", "ο"]);
// Decomposed accents form one cluster just like precomposed ones.
r = compareRevisions("e\u0301x", "ex");
assert.deepEqual(seg(r), ["delete:e\u0301", "insert:e", "equal:x"]);
assert.deepEqual(r.stats, { equal: 1, deleted: 1, inserted: 1 });
// Precomposed and decomposed spellings are different strings (no normalization), but each is intact.
r = compareRevisions("\u00E9", "e\u0301");
assert.deepEqual(seg(r), ["delete:\u00E9", "insert:e\u0301"]);
// Emoji sequences, ZWJ joins and combining enclosing marks stay whole; RTL marks are ordinary characters.
for (const unit of ["👨\u200D👩\u200D👧", "🇮🇱", "1\uFE0F\u20E3", "\u200Fא\u200E"]) {
  const x = compareRevisions(`a${unit}b`, "ab");
  assert.deepEqual(seg(x), ["equal:a", `delete:${unit}`, "equal:b"], unit);
  assert.equal(x.stats.deleted, graphemeCount(unit));
}
assert.deepEqual(seg(compareRevisions("a\u200Fb", "ab")), ["equal:a", "delete:\u200F", "equal:b"]);

// Surrogate pairs are never split.
r = compareRevisions("a𐤀b", "a𐤁b");
assert.deepEqual(seg(r), ["equal:a", "delete:𐤀", "insert:𐤁", "equal:b"]);

// Invariants over many deterministic pseudo-random pairs: segments rebuild both versions, counts add up.
let seed = 12345;
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
const alphabet = ["a", "b", "c", " ", "א", "ב", "בְּ", "ὁ", "e\u0301", "👨\u200D👩", "\u200F"];
for (let k = 0; k < 300; k++) {
  const make = () => Array.from({ length: rnd(14) }, () => alphabet[rnd(alphabet.length)]).join("");
  const a = make(), b = rnd(3) === 0 ? a : make();
  const x = compareRevisions(a, b);
  assert.equal(rebuildBefore(x), a);
  assert.equal(rebuildAfter(x), b);
  assert.equal(x.identical, a === b);
  assert.equal(x.stats.equal + x.stats.deleted, graphemeCount(a));
  assert.equal(x.stats.equal + x.stats.inserted, graphemeCount(b));
  assert.ok(x.segments.every((s, i) => s.text !== "" && (i === 0 || x.segments[i - 1].op !== s.op)));
  assert.deepEqual(compareRevisions(a, b), x);
}
// Minimal: edit never larger than the naive replace.
assert.deepEqual(compareRevisions("kitten", "sitting").stats, { equal: 4, deleted: 2, inserted: 3 });

// Size limit: big differing inputs come back as one delete and one insert, with an issue; shared ends are still kept.
assert.equal(MAX_REVISION_GRAPHEMES, 3000);
const big = "a".repeat(3000), bigB = "b".repeat(3000);
r = compareRevisions(big, bigB);
assert.deepEqual(r.issues, []);
assert.deepEqual(r.stats, { equal: 0, deleted: 3000, inserted: 3000 });
r = compareRevisions("a".repeat(3001), "b".repeat(3000));
assert.deepEqual(r.issues, [{ code: "too-large" }]);
assert.deepEqual(r.segments.map(s => s.op), ["delete", "insert"]);
assert.equal(rebuildBefore(r), "a".repeat(3001));
r = compareRevisions("a".repeat(3000), "b".repeat(3001));
assert.deepEqual(r.issues, [{ code: "too-large" }]);
r = compareRevisions("HEAD " + "a".repeat(3001) + " TAIL", "HEAD " + "b".repeat(3001) + " TAIL");
assert.deepEqual(r.segments.map(s => s.op), ["equal", "delete", "insert", "equal"]);
assert.deepEqual([r.segments[0].text, r.segments[3].text], ["HEAD ", " TAIL"]);
assert.equal(compareRevisions("x".repeat(5000), "x".repeat(5000)).identical, true);
assert.deepEqual(compareRevisions("x".repeat(5000), "x".repeat(5000)).issues, []);
r = compareRevisions("x".repeat(5000) + "1", "x".repeat(5000) + "2");
assert.deepEqual([r.issues, seg(r).map(s => s.slice(0, 7))], [[], ["equal:x", "delete:", "insert:"]]);

// Invalid input never throws.
for (const bad of [null, undefined, 5, {}, []]) {
  assert.deepEqual(compareRevisions(bad, "x"), { identical: false, segments: [], stats: { equal: 0, deleted: 0, inserted: 0 }, issues: [{ code: "invalid-input" }] });
  assert.deepEqual(compareRevisions("x", bad).issues, [{ code: "invalid-input" }]);
}

console.log("revision comparison verified");
