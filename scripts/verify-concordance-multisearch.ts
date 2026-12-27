import assert from "node:assert/strict";
import { prepareConcordanceSearch, searchPreparedConcordance, type ConcordanceLexeme } from "../lib/strong-concordance-search";
import { normalizeStrongId } from "../lib/strongs-lookup";

// Synthetic entries only; this unit test does not create or label a real source dictionary.
const entries: ConcordanceLexeme[] = [
  { id: "H7225", language: "he", lemma: "רֵאשִׁית", transliteration: "rêʼshîyth", transliterationAliases: ["reshit"], gloss: "beginning, first part", definition: "A first or initial part; origin.", forms: ["בְּרֵאשִׁית"] },
  { id: "H1", language: "he", lemma: "אָב", transliteration: "av", gloss: "father", forms: [] },
  { id: "G746", language: "grc", lemma: "ἀρχή", transliteration: "arche", gloss: "beginning", forms: ["ἀρχῆς"] },
  { id: "G2424", language: "grc", lemma: "Ἰησοῦς", transliteration: "iesous", gloss: "Jesus", forms: ["Ἰησοῦ"] },
  { id: "G2", language: "grc", lemma: "ἀρχή", transliteration: "arche", gloss: "chief part", forms: [] },
];
const index = prepareConcordanceSearch(entries);
const search = (q: unknown) => searchPreparedConcordance(index, q);
assert.equal(normalizeStrongId(" h 007225 "), "H7225");
assert.equal(normalizeStrongId("G 0002424"), "G2424");
assert.equal(normalizeStrongId("H 0 1"), null);
assert.equal(search("h 007225")[0].reason, "number");
assert.equal(search("G2424")[0].entry.id, "G2424");
assert.equal(search("ראשית")[0].entry.id, "H7225");
assert.equal(search("בְּרֵאשִׁית")[0].reason, "form");
assert.equal(search("ἀρχῆς")[0].reason, "form");
assert.deepEqual(search("αρχη").map(x => x.entry.id), ["G2", "G746"]);
assert.equal(search("arché")[0].reason, "transliteration");
assert.equal(search("reshit")[0].entry.id, "H7225");
assert.equal(search("initial part")[0].entry.id, "H7225");
assert.equal(search("iesous")[0].entry.id, "G2424");
assert.equal(search("beginning")[0].entry.id, "G746");
assert.equal(search("beginning")[1].entry.id, "H7225");
assert.equal(search("first part")[0].reason, "phrase");
assert.equal(search("part first")[0].reason, "words");
assert.equal(search("begi")[0].reason, "prefix");
assert.equal(search("beginnng")[0].reason, "similar meaning");
assert.deepEqual(search("H99999"), []);
assert.deepEqual(search(""), []);
assert.deepEqual(search("αב"), []);
assert.deepEqual(search("x".repeat(101)), []);
assert.equal(searchPreparedConcordance(index, "beginning", "he")[0].entry.id, "H7225");
assert.equal(search("ראשית")[0].entry.lemma, "רֵאשִׁית");
assert.equal(searchPreparedConcordance(index, "arche", undefined, 1).length, 1);
console.log("Concordance ranking: exact number, original lemma/forms, transliteration, phrase/word/prefix/fuzzy, language scope and Unicode PASS");
