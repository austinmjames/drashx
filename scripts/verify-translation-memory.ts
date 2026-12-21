import assert from "node:assert/strict";
import { normalizeMemorySource, translationMemoryMatches, type TranslationMemoryCandidate } from "../lib/translation-memory";

const hebrew = "בְּרֵאשִׁית בָּרָא";
const rows: TranslationMemoryCandidate[] = [
  { verseId: 2, osisId: "Gen.1.2", source: "  בְּרֵאשִׁית   בָּרָא ", language: "he", translation: "In the beginning God created." },
  { verseId: 1, osisId: "Gen.1.1", source: hebrew, language: "he", translation: "Current verse" },
  { verseId: 3, osisId: "Gen.1.3", source: hebrew, language: "he", translation: "In the beginning God created." },
  { verseId: 4, osisId: "Gen.1.4", source: "בראשית ברא", language: "he", translation: "Unpointed source stays separate." },
  { verseId: 5, osisId: "Matt.1.1", source: hebrew, language: "grc", translation: "Same letters, other language." },
  { verseId: 6, osisId: "Gen.1.6", source: hebrew, language: "he", translation: "   " },
  { verseId: 7, osisId: "Gen.1.7", source: hebrew, language: "he", translation: "A second rendering." },
];

assert.equal(normalizeMemorySource("  a   b "), "a b");
assert.deepEqual(translationMemoryMatches(hebrew, "he", 1, rows).map((row) => row.verseId), [2, 7]);
assert.deepEqual(translationMemoryMatches(hebrew, "he", 1, rows, 1).map((row) => row.translation), ["In the beginning God created."]);
assert.equal(translationMemoryMatches("", "he", 1, rows).length, 0);
assert.equal(translationMemoryMatches(hebrew, "grc", 5, rows).length, 0);
console.log("Translation memory matches exact same-language sources and skips the open verse.");
