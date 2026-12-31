import assert from "node:assert/strict";
import { checkPunctuation } from "../lib/translation-punctuation";
import type { TextCheckVerse } from "../lib/translation-text-check";

const verse = (number: number, own?: string, base = "Base", chapter = 1): TextCheckVerse => ({ chapter, number, label: String(number), omitted: false, base, fromSelected: true, ...(own === undefined ? {} : { own }) });
const kinds = (...verses: TextCheckVerse[]) => checkPunctuation(verses).map(({ kind, places }) => `${kind} ${places.map(place => `${place.chapter}:${place.label}`).join(" ")}`);
const only = (text: string) => checkPunctuation([verse(1, text)]).map(item => item.kind);

for (const text of ["In the beginning, God created.", "בְּרֵאשִׁית בָּרָא אֱלֹהִים׃", "אִישׁ אִישׁ מִבֵּית יִשְׂרָאֵל", "Ἐν ἀρχῇ ἦν ὁ λόγος·", "قال الله", "Truly, truly, I say to you", "He knew that that day had had its end", "Wait . . . and see", "Wait… and see", "And … so", "At 10:30, 1,000 men", "Il dit\u00a0: viens\u00a0!", "Line one\nline two", "“‘Go,’ he said.”", "the (great) sea", "Light{{fn:1}}.", "LORD God", "His is history", "Oh so so-called"]) assert.deepEqual(only(text), [], text);
for (const [text, kind] of [
  ["Two  spaces", "spacing"], [" Start", "spacing"], ["End ", "spacing"], ["The sea , and", "before-mark"], ["The sea .", "before-mark"], ["Light {{fn:1}}.", "before-mark"], ["sea,and", "after-mark"], ["ἀρχῇ,καὶ", "after-mark"],
  ["sea,, and", "repeated-mark"], ["The end..", "repeated-mark"], ["in the the sea", "repeated-word"], ["The the sea", "repeated-word"], ["καὶ καὶ", "repeated-word"], ["the (great sea", "bracket"], ["the great) sea", "bracket"], ["the (great] sea", "bracket"], ["“Go,\" he said", "quotes"],
] as const) assert(only(text).includes(kind), `${text}: ${only(text)}`);
// The base edition's own wording is left alone, and an empty verse belongs to the missing text check.
assert.deepEqual(kinds(verse(1, undefined, "Two  spaces ,, here")), []);
assert.deepEqual(kinds(verse(1, " ")), []);
// A bracket may close in a later verse, but not in a later chapter.
assert.deepEqual(kinds(verse(1, "He said (and"), verse(2, undefined, "so it was) again")), []);
assert.deepEqual(kinds(verse(1, "He said (and"), verse(1, "so it was)", "", 2)), ["bracket 1:1 2:1"]);
// Losing a closing bracket points to the verse left open, even if that verse was not edited.
assert.deepEqual(kinds(verse(1, undefined, "He said (and"), verse(2, "so it was again")), ["bracket 1:1"]);
// Quotation marks follow the rest of the chapter, whichever style that is.
assert.deepEqual(kinds(verse(1, undefined, "“Go”"), verse(2, undefined, "“Stay”"), verse(3, "\"Come\"")), ["quotes 1:3"]);
assert.deepEqual(kinds(verse(1, undefined, "\"Go\""), verse(2, "“Come”")), []);
assert.deepEqual(kinds(verse(1, undefined, "\"Go\""), verse(2, undefined, "\"Stay\""), verse(3, "“Come”")), ["quotes 1:3"]);
const input = Object.freeze([Object.freeze(verse(1, "Private  words"))]);
assert.doesNotMatch(JSON.stringify(checkPunctuation(input)), /Private/, "places only, never the words");
assert.deepEqual(checkPunctuation([]), []);
console.log("Spacing, punctuation, repeated words, brackets and quotation marks are checked in the project's own wording only.");
