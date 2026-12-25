import assert from "node:assert/strict";
import { checkTranslationConsistency as check, consistencyKey, MAX_OCCURRENCES } from "../lib/translation-consistency";

let n = 0;
const o = (term: string, rendering: string, ref: string, extra: Record<string, unknown> = {}) => ({ id: `o${n++}`, term, rendering, ref, ...extra });
const summary = (r: ReturnType<typeof check>) => r.findings.map(f => `${f.term}: ${f.renderings.map(x => `${x.form}×${x.count}`).join(" | ")}`);

// Key folding.
assert.equal(consistencyKey("God's  Love"), "gods love");
assert.equal(consistencyKey("God\u2019s love"), "gods love");
assert.equal(consistencyKey("love-kindness"), "love kindness");
assert.equal(consistencyKey("  “Love,” kindness! "), "love kindness");
assert.equal(consistencyKey("love\u2014kindness"), "love kindness");
assert.equal(consistencyKey("חֶסֶד"), consistencyKey("חסד"));
assert.equal(consistencyKey("\u200Fחסד\u200E"), "חסד");
assert.equal(consistencyKey("ἀγάπη"), consistencyKey("αγαπη"));
assert.equal(consistencyKey("λογοσ"), consistencyKey("λογος"));
assert.equal(consistencyKey("e\u0301"), consistencyKey("\u00E9"));
assert.equal(consistencyKey("א\u0591"), "א");
assert.equal(consistencyKey("מלך"), consistencyKey("מלכ"));
assert.equal(consistencyKey("a+b=c"), "a b c");
assert.notEqual(consistencyKey("love"), consistencyKey("loves"));
for (const v of ["", "  ", "...", "—", null, 5, "x".repeat(201)]) assert.equal(consistencyKey(v), null, String(v));
assert.equal(consistencyKey("x".repeat(200)), "x".repeat(200));

// Inconsistent renderings are reported; consistent ones are not.
let r = check([o("חסד", "mercy", "Ps.23.6"), o("חסד", "kindness", "Gen.24.12"), o("חסד", "mercy", "Ps.136.1"), o("שלום", "peace", "Gen.1.1"), o("שלום", "peace", "Gen.1.2")]);
assert.deepEqual(r.issues, []);
assert.equal(r.checked, 5);
assert.deepEqual(summary(r), ["חסד: mercy×2 | kindness×1"]);
assert.deepEqual(r.findings[0].renderings.map(x => x.refs), [["Ps.23.6", "Ps.136.1"], ["Gen.24.12"]]);
assert.deepEqual(check([]), { findings: [], checked: 0, issues: [] });
assert.deepEqual(check([o("a", "x", "r1")]).findings, []);

// Punctuation and case, spacing, points never create an inconsistency.
assert.deepEqual(check([o("love", "loving-kindness", "r1"), o("love", "Loving kindness", "r2"), o("love", "loving\u2014kindness.", "r3")]).findings, []);
assert.deepEqual(check([o("God", "God's", "r1"), o("God", "Gods", "r2"), o("God", "God\u2019s", "r3")]).findings, []);
assert.deepEqual(check([o("Love", "x", "r1"), o("love", "x", "r2"), o("LOVE.", "x", "r3")]).findings, []);
assert.equal(check([o("Love", "a", "r1"), o("love.", "b", "r2")]).findings.length, 1);
// But a real difference still shows: "loves" and a different word.
assert.equal(check([o("love", "love", "r1"), o("love", "loves", "r2")]).findings.length, 1);
assert.equal(check([{ id: "r", term: "t", rendering: "a", ref: "x".repeat(200) }]).issues.length, 0);
assert.equal(check([{ id: "r", term: "t", rendering: "a", ref: "x".repeat(201) }]).issues.length, 1);
assert.equal(check([o("t", "a", "r1"), o("t", "b", "r2")], [{ term: "t", context: "null" }]).findings.length, 1);
assert.deepEqual(check([o("t", "a", "Gen.1.2"), o("t", "a", "Gen.1"), o("t", "b", "z")]).findings[0].renderings[0].refs, ["Gen.1", "Gen.1.2"]);
r = check([o("  Love   x ", "two   words", "r1"), o("love x", "other", "r2")]);
assert.equal(r.findings[0].term, "Love x");
assert.deepEqual(r.findings[0].renderings.map(x => x.form), ["other", "two words"]);

// Differently spelled renderings in one group display the most frequent original spelling (ties: lowest code point order).
r = check([o("t", "Loving-kindness", "r1"), o("t", "loving kindness", "r2"), o("t", "loving kindness", "r3"), o("t", "grace", "r4")]);
assert.equal(r.findings[0].renderings[0].form, "loving kindness");
assert.equal(r.findings[0].renderings[0].count, 3);
r = check([o("t", "B b", "r1"), o("t", "b-b", "r2"), o("t", "x", "r3")]);
assert.equal(r.findings[0].renderings.find(x => x.key === "b b")!.form, "B b");

// Contextual exceptions: excused occurrences are not compared, but are counted.
const idiom = [o("חסד", "mercy", "r1"), o("חסד", "mercy", "r2"), o("חסד", "loyalty", "r3", { context: "idiom" }), o("חסד", "disgrace", "r4", { context: "Name" })];
r = check(idiom, []);
assert.deepEqual([r.findings.length, r.findings[0].renderings.length], [1, 3]);
r = check(idiom, [{ term: "חֶסֶד", context: "IDIOM" }]);
assert.deepEqual(summary(r), ["חסד: mercy×2 | disgrace×1"]);
assert.equal(r.findings[0].excused, 1);
r = check(idiom, [{ term: "חסד", context: "idiom" }, { term: "חסד", context: "name" }]);
assert.deepEqual(r.findings, []);
// Exception limited to particular renderings: others in that context are still checked.
r = check([o("t", "a", "r1"), o("t", "b", "r2", { context: "c" }), o("t", "z", "r3", { context: "c" })], [{ term: "t", context: "c", renderings: ["B"] }]);
assert.deepEqual(summary(r), ["t: a×1 | z×1"]);
assert.equal(r.findings[0].excused, 1);
// Exception for another term or another context does nothing; no context never matches.
assert.equal(check(idiom, [{ term: "other", context: "idiom" }]).findings[0].renderings.length, 3);
assert.equal(check(idiom, [{ term: "חסד", context: "other" }]).findings[0].renderings.length, 3);
assert.equal(check([o("t", "a", "r1"), o("t", "b", "r2")], [{ term: "t", context: "c" }]).findings.length, 1);
// Several exceptions for the same term and context merge their renderings.
r = check([o("t", "a", "r1"), o("t", "b", "r2", { context: "c" }), o("t", "d", "r3", { context: "c" }), o("t", "e", "r4", { context: "c" })], [{ term: "t", context: "c", renderings: ["b"] }, { term: "t", context: "c", renderings: ["d"] }]);
assert.deepEqual(summary(r), ["t: a×1 | e×1"]);
// An excused-only group leaves nothing to compare.
assert.deepEqual(check([o("t", "a", "r1", { context: "c" }), o("t", "b", "r2", { context: "c" })], [{ term: "t", context: "c" }]).findings, []);

// Stable grouping and order: independent of input order; counts desc then key; findings by term key.
const set = [o("b-term", "x", "Gen.1.10"), o("b-term", "y", "Gen.1.2"), o("b-term", "y", "Gen.1.9"), o("a-term", "p", "r1"), o("a-term", "q", "r2"), o("a-term", "q", "r3")];
const base = check(set);
assert.deepEqual(base.findings.map(f => f.term), ["a-term", "b-term"]);
assert.deepEqual(base.findings[1].renderings.map(x => x.form), ["y", "x"]);
assert.deepEqual(check([...set].reverse()), base);
assert.deepEqual(check([...set.slice(3), ...set.slice(0, 3)]), base);
assert.deepEqual(base.findings[1].renderings[0].refs, ["Gen.1.2", "Gen.1.9"]);
assert.deepEqual(check([o("t", "a", "Gen.1.10"), o("t", "a", "Gen.1.2"), o("t", "b", "x")]).findings[0].renderings[0].refs, ["Gen.1.2", "Gen.1.10"]);
assert.deepEqual(check([o("t", "b", "r1"), o("t", "a", "r2")]).findings[0].renderings.map(x => x.form), ["a", "b"]);
assert.equal(check([o("Zed", "a", "r1"), o("zed", "b", "r2"), o("ZED", "c", "r3")]).findings[0].term, "ZED");

// Advisory only: findings carry exactly these fields, no replacement or suggestion, input untouched.
const f = check([o("t", "a", "r1"), o("t", "b", "r2")]).findings[0];
assert.deepEqual(Object.keys(f).sort(), ["advisory", "excused", "key", "renderings", "term"]);
assert.equal(f.advisory, true);
assert.deepEqual(Object.keys(f.renderings[0]).sort(), ["count", "form", "key", "refs"]);
const input = [o("t", "a", "r1"), o("t", "b", "r2", { context: "c" })]; const ex = [{ term: "t", context: "c", renderings: ["b"] }];
const snap = JSON.stringify([input, ex]); check(input, ex); assert.equal(JSON.stringify([input, ex]), snap);
const out1 = check(input); out1.findings.forEach(x => x.renderings.forEach(y => y.refs.push("mutated"))); assert.equal(check(input).findings[0]?.renderings[0].refs.includes("mutated") ?? false, false);

// Invalid input is reported, never thrown, and does not shift or echo.
assert.deepEqual(check("x").issues, [{ index: -1, code: "invalid-occurrence", kind: "occurrence" }]);
r = check([null, 5, [], { id: "", term: "t", rendering: "a", ref: "r" }, { id: "i", term: "", rendering: "a", ref: "r" }, { id: "i", term: "t", rendering: "...", ref: "r" }, { id: "i", term: "t", rendering: "a", ref: "" }, { id: "i", term: "t", rendering: "a", ref: "r", context: "" }, { id: "x".repeat(65), term: "t", rendering: "a", ref: "r" }, o("t", "a", "r1"), o("t", "b", "r2")]);
assert.deepEqual(r.issues.map(i => i.index), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
assert.ok(r.issues.every(i => i.code === "invalid-occurrence"));
assert.deepEqual([r.checked, r.findings.length], [2, 1]);
const dupId = check([{ id: "same", term: "t", rendering: "a", ref: "r1" }, { id: "same", term: "t", rendering: "b", ref: "r2" }]);
assert.deepEqual(dupId.issues, [{ index: 1, code: "duplicate-id", kind: "occurrence" }]);
assert.deepEqual([dupId.checked, dupId.findings], [1, []]);
assert.equal(check([{ id: "x".repeat(64), term: "t", rendering: "a", ref: "r" }]).issues.length, 0);
assert.deepEqual(check([o("t", "a", "r1"), o("t", "b", "r2")], "bad").issues, [{ index: -1, code: "invalid-exception", kind: "exception" }]);
const badEx = check([o("t", "a", "r1"), o("t", "b", "r2")], [null, { term: "t" }, { context: "c" }, { term: "t", context: "c", renderings: [] }, { term: "t", context: "c", renderings: [""] }, { term: "t", context: "c", renderings: "x" }, { term: "t", context: "c", renderings: ["b"] }]);
assert.deepEqual(badEx.issues.map(i => i.index), [0, 1, 2, 3, 4, 5]);
assert.ok(badEx.issues.every(i => i.code === "invalid-exception" && i.kind === "exception"));
assert.ok(!JSON.stringify(check([{ id: "SECRET", term: "", rendering: "SECRET", ref: "SECRET" }]).issues).includes("SECRET"));
const many = check(Array.from({ length: MAX_OCCURRENCES + 3 }, (_, i) => ({ id: `m${i}`, term: "t", rendering: "a", ref: `r${i}` })));
assert.equal(MAX_OCCURRENCES, 5000);
assert.equal(many.checked, 5000);
assert.equal(many.issues.filter(i => i.code === "too-many-occurrences").length, 1);

console.log("translation consistency verified");
