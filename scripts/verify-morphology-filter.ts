import assert from "node:assert/strict";
import type { LexiconToken } from "../lib/lexicon-types";
import { filterMorphologyTokens } from "../lib/morphology-filter";

const tok = (position: number, extra: Partial<LexiconToken>): LexiconToken => ({ position, surface: "", lemma: null, root: null, prefixes: null, suffixes: null, partOfSpeech: null, gender: null, number: null, person: null, tenseOrStem: null, gloss: null, lexiconId: null, morphCode: null, ...extra });
const tokens: LexiconToken[] = [
  tok(1, { surface: "בָּרָא", lemma: "בָּרָא", root: "ברא", partOfSpeech: "Verb", person: "3rd", gender: "Masculine", number: "Singular", tenseOrStem: "Qal" }),
  tok(2, { surface: "אֱלֹהִים", lemma: "אֱלֹהִים", partOfSpeech: "Noun", gender: "Masculine", number: "Plural" }),
  tok(3, { surface: "הָאָרֶץ", lemma: "אֶרֶץ", partOfSpeech: "Noun", gender: "Feminine", number: "Singular" }),
  tok(4, { surface: "λόγος", lemma: "λόγος", partOfSpeech: "Noun", gender: "Masculine", number: "Singular" }),
  tok(5, { surface: "ἐν", lemma: "ἐν", partOfSpeech: "Preposition" }),
  tok(6, { surface: "Λόγος", lemma: "Λόγος", partOfSpeech: "Proper noun" }),
];
const pos = (filter: unknown) => filterMorphologyTokens(tokens, filter).tokens.map(t => t.position);

// Part of speech, exact and case-sensitive; "Noun" is not "Proper noun" and not a substring match.
assert.deepEqual(pos({ partOfSpeech: "Noun" }), [2, 3, 4]);
assert.deepEqual(pos({ partOfSpeech: "noun" }), []);
assert.deepEqual(pos({ partOfSpeech: "Nou" }), []);
assert.deepEqual(pos({ partOfSpeech: "Verb" }), [1]);
assert.deepEqual(pos({ partOfSpeech: ["Verb", "Preposition"] }), [1, 5]);
// Intersecting filters narrow; alternatives inside one field widen only that field.
assert.deepEqual(pos({ partOfSpeech: "Noun", gender: "Masculine" }), [2, 4]);
assert.deepEqual(pos({ partOfSpeech: "Noun", gender: "Masculine", number: "Singular" }), [4]);
assert.deepEqual(pos({ partOfSpeech: ["Noun", "Verb"], gender: ["Masculine"], number: ["Singular"] }), [1, 4]);
assert.deepEqual(pos({ partOfSpeech: "Verb", gender: "Feminine" }), []);
assert.deepEqual(pos({ person: "3rd", tenseOrStem: "Qal" }), [1]);
assert.deepEqual(pos({ tenseOrStem: "Piel" }), []);
// null means "no value"; it does not match tagged tokens, and untagged tokens never match a string.
assert.deepEqual(pos({ gender: null }), [5, 6]);
assert.deepEqual(pos({ gender: [null, "Feminine"] }), [3, 5, 6]);
assert.deepEqual(pos({ partOfSpeech: "Noun", root: null }), [2, 3, 4]);
assert.deepEqual(pos({ gender: "" }), []);
// Empty filter returns everything in the original order, and results are the same objects.
const all = filterMorphologyTokens(tokens, {});
assert.deepEqual(all.tokens.map(t => t.position), [1, 2, 3, 4, 5, 6]);
assert.ok(all.tokens.every((t, i) => t === tokens[i]));
assert.deepEqual(filterMorphologyTokens(tokens, { gender: undefined }).tokens.length, 6);
assert.deepEqual(filterMorphologyTokens([], { gender: "Feminine" }), { tokens: [], issues: [] });

// Unicode: exact words with points differ from the bare word; no folding of points or accents or case.
assert.deepEqual(pos({ lemma: "בָּרָא" }), [1]);
assert.deepEqual(pos({ lemma: "ברא" }), []);
assert.deepEqual(pos({ root: "ברא" }), [1]);
assert.deepEqual(pos({ surface: "ארץ" }), []);
assert.deepEqual(pos({ lemma: "λογος" }), []);
assert.deepEqual(pos({ lemma: "λόγος" }), [4]);
assert.deepEqual(pos({ lemma: "Λόγος" }), [6]);
assert.deepEqual(pos({ lemma: "אֶרֶץ" }), [3]);
// Substring or prefix of a word is not a match (that is text search, not this filter).
assert.deepEqual(pos({ surface: "הָאָ" }), []);
assert.deepEqual(pos({ surface: "בָּרָ" }), []);
// Canonically equivalent spellings match: vowel point and accent in different order, composed vs decomposed Greek.
assert.deepEqual(pos({ lemma: "בָּרָא".normalize("NFD") }), [1]);
assert.deepEqual(pos({ lemma: "בּ\u05B8רָא" }), [1]);
assert.deepEqual(pos({ lemma: "λο\u0301γος" }), [4]);
assert.deepEqual(filterMorphologyTokens([tok(9, { surface: "λο\u0301γος" })], { surface: "λόγος" }).tokens.length, 1);
assert.equal(filterMorphologyTokens([tok(8, { surface: "\uFB01" })], { surface: "fi" }).tokens.length, 0);
const sparse = { ...tok(7, {}) } as Partial<LexiconToken>; delete sparse.gender;
assert.equal(filterMorphologyTokens([sparse as LexiconToken], { gender: null }).tokens.length, 1);
// Different vowelling is a different word.
assert.deepEqual(pos({ lemma: "בְּרָא" }), []);

// Bad filters return no tokens (never everything) and never echo values.
for (const bad of [null, undefined, "x", 5, []]) assert.deepEqual(filterMorphologyTokens(tokens, bad), { tokens: [], issues: [{ code: "invalid-filter" }] }, String(bad));
assert.deepEqual(filterMorphologyTokens(tokens, { gendr: "Feminine" }), { tokens: [], issues: [{ code: "unknown-field", field: "gendr" }] });
assert.deepEqual(filterMorphologyTokens(tokens, { gender: [] }), { tokens: [], issues: [{ code: "empty-alternatives", field: "gender" }] });
assert.deepEqual(filterMorphologyTokens(tokens, { gender: 5 }).issues, [{ code: "invalid-criterion", field: "gender" }]);
assert.deepEqual(filterMorphologyTokens(tokens, { gender: ["Feminine", 5] }).issues, [{ code: "invalid-criterion", field: "gender" }]);
assert.deepEqual(filterMorphologyTokens(tokens, { gloss: "x", gender: "Feminine" }).tokens, []);
assert.deepEqual(filterMorphologyTokens(tokens, { gender: "Feminine", number: [] }).issues, [{ code: "empty-alternatives", field: "number" }]);
assert.deepEqual(filterMorphologyTokens(tokens, Object.create({ gender: "Feminine" })).tokens.length, 6);
// Fields other than morphology tags and words (gloss, ids, codes) are not filterable here.
assert.equal(filterMorphologyTokens(tokens, { morphCode: "x" }).issues[0].code, "unknown-field");

// Inputs are not mutated.
const snap = JSON.stringify(tokens); pos({ partOfSpeech: "Noun" }); assert.equal(JSON.stringify(tokens), snap);

console.log("morphology filter verified");
