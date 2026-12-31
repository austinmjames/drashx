import assert from "node:assert/strict";
import { checkTranslationText, type TextCheckVerse } from "../lib/translation-text-check";

const verse = (number: number, extra: Partial<TextCheckVerse> = {}): TextCheckVerse => ({ chapter: 1, number, label: String(number), omitted: false, base: "Base", fromSelected: true, ...extra });
const kinds = (...verses: TextCheckVerse[]) => checkTranslationText(verses).issues.map(({ kind, places }) => `${kind} ${places.map(place => `${place.chapter}:${place.label}`).join(" ")}`);

// Text is text in any script; spaces and invisible marks are not.
assert.deepEqual(kinds(verse(1), verse(2, { own: "בְּרֵאשִׁית" }), verse(3, { own: "Ἐν ἀρχῇ" }), verse(4, { own: "0" })), []);
for (const own of ["", " \n\t", "\u200f\u200e", "\u00a0\u2003"]) assert.deepEqual(kinds(verse(1, { own })), ["empty 1:1"], JSON.stringify(own));
// A verse nobody edited needs base text, unless the source leaves it out.
assert.deepEqual(kinds(verse(1, { base: " " }), verse(2, { base: "", omitted: true })), ["missing 1:1"]);
// Another edition standing in is a mismatch until the writer makes the verse their own.
assert.deepEqual(kinds(verse(1, { fromSelected: false }), verse(2, { fromSelected: false, own: "Mine" })), ["other-edition 1:1"]);
assert.deepEqual(kinds(verse(1, { base: "", own: "Mine" })), ["not-in-base 1:1"]);
// Worst first, one entry for each verse, suffixed verses kept apart, chapters kept apart.
assert.deepEqual(kinds(verse(1, { fromSelected: false }), verse(2, { base: "" }), verse(3, { base: "", own: " " }), verse(4, { own: "", label: "4a" }), verse(4, { own: "", label: "4b" }), verse(1, { chapter: 2, own: "" })),
  ["empty 1:3 1:4a 1:4b 2:1", "missing 1:2", "other-edition 1:1"]);
// Numbering gaps are reported without asserting an intentional omission.
const gap = checkTranslationText([verse(1), verse(2), verse(4), verse(4, { label: "4b" }), verse(1, { chapter: 3 }), verse(3, { chapter: 3 })]);
assert.deepEqual(gap, { verses: 6, issues: [], skipped: [{ chapter: 1, number: 3 }, { chapter: 3, number: 2 }] });
assert.deepEqual(checkTranslationText([]), { verses: 0, issues: [], skipped: [] });
const frozen = Object.freeze([Object.freeze(verse(1, { own: "" }))]);
assert.deepEqual(kinds(...frozen), ["empty 1:1"]);
assert.doesNotMatch(JSON.stringify(checkTranslationText([verse(1, { base: "", own: "Private words" })])), /Private/, "places only, never the words");
console.log("Missing, empty and mismatched verses are found in order, without changing or repeating the text.");
