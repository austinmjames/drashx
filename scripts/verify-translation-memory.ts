import assert from "node:assert/strict";
import { rankTranslationMatches, type MemorySource } from "../lib/translation-memory";

const verse = (id: number, original: string, body: string): MemorySource => ({ id, slug: "x", title: "X", chapter: 1, number: id, suffix: "", osis: `X.1.${id}`, original, body });
const label = (row: MemorySource) => `X 1:${row.number}`;
const run = (text: string, verses: MemorySource[], language = "hbo") => rankTranslationMatches({ text, language }, verses, label);

// Points, accents, maqaf and sof pasuq do not count as differences; the words themselves are shown as printed.
const [same] = run("וַיֹּאמֶר אֱלֹהִים אֶל־מֹשֶׁה", [verse(2, "ויאמר אלהים אל משה׃", "God said to Moses{{fn:1}}, listen {{fn:12}}")]);
assert.deepEqual([same.differs, same.reference, same.body], [0, "X 1:2", "God said to Moses, listen"]);
assert.deepEqual(same.words, []);

// Close wording is offered with the words that differ, nearest first.
const near = run("a b c d e", [verse(1, "a b x d e", "one off"), verse(2, "a b c d e", "exact"), verse(3, "a b c d e f", "one more"), verse(4, "a q r s t", "unrelated")], "grc");
assert.deepEqual(near.map(match => [match.body, match.differs]), [["exact", 0], ["one more", 1], ["one off", 1]]);
assert.deepEqual(near[2].words, ["x"]);
// The same words in another order are not the same verse.
assert.equal(run("a b c d", [verse(1, "d c b a", "reversed")]).length, 0);
// The same English is listed once, blank wording never, and at most three in all.
assert.equal(run("a b", [verse(1, "a b", "Same  words"), verse(2, "a b", "Same words"), verse(3, "a b", " {{fn:1}} ")]).length, 1);
assert.equal(run("a b", [1, 2, 3, 4, 5].map(id => verse(id, "a b", "w" + id))).length, 3);
assert.deepEqual(run("׃", [verse(1, "׃", "nothing")]), []);
const input = [verse(1, "a b", "kept")], copy = structuredClone(input); run("a b", input); assert.deepEqual(input, copy);
console.log("Translation memory: exact and close wording, word order, notes, duplicates and limits PASS");
