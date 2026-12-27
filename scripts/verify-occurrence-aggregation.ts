import assert from "node:assert/strict";
import { aggregateOccurrences, occurrenceKey, type OccurrenceToken } from "../lib/occurrence-aggregation";

const t = (ref: string, position: number, lemma?: string | null, root?: string | null): OccurrenceToken => ({ ref, position, lemma, root });

// Keys: points, accents, case, final forms and invisible marks fold; real letters do not.
assert.equal(occurrenceKey("בָּרָא"), "ברא");
assert.equal(occurrenceKey("בְּרֵאשִׁ֖ית"), "בראשית");
assert.equal(occurrenceKey("מֶלֶךְ"), occurrenceKey("מלכ"));
assert.equal(occurrenceKey("שָׁלוֹם"), "שלומ");
assert.equal(occurrenceKey("\u200Fאב\u200E"), "אב");
assert.equal(occurrenceKey("λόγος"), "λογοσ");
assert.equal(occurrenceKey("Λόγος"), occurrenceKey("λογος"));
assert.equal(occurrenceKey("ΛΟΓΟΣ"), occurrenceKey("λογος"));
assert.equal(occurrenceKey("ἀρχή"), "αρχη");
assert.equal(occurrenceKey("λόγον,"), "λογον");
assert.equal(occurrenceKey("[[(αὐτοῦ)."), "αυτου");
assert.equal(occurrenceKey("εἴκοσι(ν)"), "εικοσι(ν)");
assert.equal(occurrenceKey(",."), null);
assert.equal(occurrenceKey("  a   b "), "a b");
assert.equal(occurrenceKey("a\u0300"), "a");
assert.equal(occurrenceKey("\u202Bאב\u202C"), "אב");
assert.equal(occurrenceKey("א\u202Aב\u202D\u202E"), "אב");
assert.equal(occurrenceKey("\u2066א\u2067ב\u2068\u2069"), "אב");
assert.equal(occurrenceKey("\uFEFFאב"), "אב");
assert.equal(occurrenceKey("עץ"), "עצ");
assert.equal(occurrenceKey("ףוס"), "פוס");
assert.notEqual(occurrenceKey("ברא"), occurrenceKey("בדא"));
assert.notEqual(occurrenceKey("λογος"), occurrenceKey("λογον"));
for (const v of ["", "   ", "\u05B8\u200F", null, undefined, 5]) assert.equal(occurrenceKey(v), null, String(v));

// Roots and lemmas are grouped separately; counts, forms, display and hits.
const tokens = [
  t("Gen.1.1", 2, "בָּרָא", "ברא"), t("Gen.1.21", 1, "בָּרָא", "בְּרָא"), t("Gen.1.2", 5, "ברא", "ברא"),
  t("John.1.1", 3, "λόγος", null), t("John.1.1", 7, "Λόγος", ""), t("John.1.14", 3, "λογος", "  "),
  t("Gen.1.3", 1, null, undefined), t("Gen.1.3", 2, "אֱלֹהִים"),
];
let out = aggregateOccurrences(tokens);
assert.deepEqual(out.issues, []);
assert.equal(out.tokenCount, 8);
assert.deepEqual(out.missing, { lemma: 1, root: 5 });
assert.deepEqual(out.lemmas.map(g => [g.key, g.count]), [["λογοσ", 3], ["ברא", 3], ["אלהימ", 1]]);
assert.deepEqual(out.roots.map(g => [g.key, g.count]), [["ברא", 3]]);
const bara = out.lemmas[1];
assert.equal(bara.display, "בָּרָא");
assert.deepEqual(bara.forms, [{ form: "בָּרָא", count: 2 }, { form: "ברא", count: 1 }]);
assert.deepEqual(bara.occurrences, [{ ref: "Gen.1.1", position: 2 }, { ref: "Gen.1.2", position: 5 }, { ref: "Gen.1.21", position: 1 }]);
// Display is the most frequent spelling; ties go to the lowest code point order, not input order.
assert.deepEqual(out.lemmas[0].forms.map(f => f.form), ["Λόγος", "λογος", "λόγος"]);
assert.equal(out.lemmas[0].display, "Λόγος");
assert.equal(out.roots[0].display, "ברא");
assert.deepEqual(out.roots[0].forms, [{ form: "ברא", count: 2 }, { form: "בְּרָא", count: 1 }]);

// Stable order: independent of input order; counts descending, then key.
const shuffled = aggregateOccurrences([...tokens].reverse());
assert.deepEqual(shuffled, out);
assert.deepEqual(aggregateOccurrences([...tokens.slice(4), ...tokens.slice(0, 4)]), out);
out = aggregateOccurrences([t("a.1", 1, "b"), t("a.1", 2, "a"), t("a.1", 3, "c"), t("a.1", 4, "c")]);
assert.deepEqual(out.lemmas.map(g => g.key), ["c", "a", "b"]);
// References sort naturally (verse 2 before verse 10), then by position.
out = aggregateOccurrences([t("Gen.1.10", 1, "x"), t("Gen.1.2", 9, "x"), t("Gen.1.2", 3, "x"), t("Exod.1.1", 1, "x"), t("Gen.01.2", 1, "x")]);
assert.deepEqual(out.lemmas[0].occurrences.map(o => `${o.ref}#${o.position}`), ["Exod.1.1#1", "Gen.1.2#3", "Gen.1.2#9", "Gen.1.10#1", "Gen.01.2#1"]);

out = aggregateOccurrences([t("Gen.1.2", 1, "x"), t("Gen.1", 1, "x")]);
assert.deepEqual(out.lemmas[0].occurrences.map(o => o.ref), ["Gen.1", "Gen.1.2"]);

// Duplicates: the same ref and position supplied twice counts once, and is reported.
out = aggregateOccurrences([t("Gen.1.1", 1, "א", "א"), t("Gen.1.1", 1, "א", "א"), t("Gen.1.1", 2, "א", "א"), t("Gen.1.2", 1, "א", "א")]);
assert.deepEqual(out.issues, [{ index: 1, code: "duplicate-token" }]);
assert.equal(out.tokenCount, 3);
assert.equal(out.lemmas[0].count, 3);
assert.equal(out.roots[0].count, 3);
// A duplicate with different data is still the first one's occurrence.
out = aggregateOccurrences([t("r", 1, "x"), t("r", 1, "y")]);
assert.deepEqual(out.lemmas.map(g => g.key), ["x"]);
// Same lemma at the same position in different refs is not a duplicate.
assert.equal(aggregateOccurrences([t("r1", 1, "x"), t("r2", 1, "x")]).lemmas[0].count, 2);

// Missing: tokens with neither are counted, grouped nowhere.
out = aggregateOccurrences([t("r", 1), t("r", 2, null, null)]);
assert.deepEqual([out.lemmas, out.roots, out.tokenCount, out.missing], [[], [], 2, { lemma: 2, root: 2 }]);
assert.deepEqual(aggregateOccurrences([]), { lemmas: [], roots: [], tokenCount: 0, missing: { lemma: 0, root: 0 }, issues: [] });
// A token with only a root still counts as a token and a missing lemma.
out = aggregateOccurrences([t("r", 1, undefined, "ברא")]);
assert.deepEqual([out.missing, out.roots.length, out.lemmas.length], [{ lemma: 1, root: 0 }, 1, 0]);

// Invalid input never throws or echoes content.
assert.deepEqual(aggregateOccurrences("x").issues, [{ index: -1, code: "invalid-token" }]);
out = aggregateOccurrences([null, 5, { ref: "", position: 1 }, { ref: "r", position: -1 }, { ref: "r", position: 1.5 }, { ref: "r", position: "1" }, { position: 1 }, t("ok", 0, "x")]);
assert.deepEqual(out.issues.map(i => i.code), Array(7).fill("invalid-token"));
assert.equal(out.tokenCount, 1);
assert.equal(out.lemmas[0].occurrences[0].position, 0);
assert.ok(!JSON.stringify(aggregateOccurrences([{ ref: "SECRET", position: -1 }]).issues).includes("SECRET"));
assert.equal(aggregateOccurrences([{ ref: "r", position: 1, lemma: 5 as never, root: {} as never }]).missing.lemma, 1);

// Display keeps the original spelling (NFC), never the folded key; direction marks in keys only.
out = aggregateOccurrences([t("r", 1, "בְּרֵאשִׁית"), t("r", 2, "e\u0301")]);
assert.equal(out.lemmas.find(g => g.key === "בראשית")!.display, "בְּרֵאשִׁית");
assert.equal(out.lemmas.find(g => g.key === "e")!.display, "\u00E9");
// Result hits are copies; input is not mutated.
const input = [t("Gen.1.1", 1, "א")]; const snap = JSON.stringify(input);
const res = aggregateOccurrences([t("Gen.1.1", 1, "א", "א")]); res.lemmas[0].occurrences[0].position = 99;
assert.equal(res.roots[0].occurrences[0].position, 1);
assert.equal(JSON.stringify(input), snap);

console.log("occurrence aggregation verified");
