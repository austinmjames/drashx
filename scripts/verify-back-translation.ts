import assert from "node:assert/strict";
import { backTranslationStatus, normalizeBackTranslation } from "../lib/back-translation";

assert.equal(normalizeBackTranslation("  In the beginning  "), "In the beginning");
assert.equal(normalizeBackTranslation("   "), null);
assert.equal(normalizeBackTranslation("x".repeat(8001)), null);
assert.equal(backTranslationStatus({ original: "בראשית", translation: "", backTranslation: "In the beginning" }), "missing-translation");
assert.equal(backTranslationStatus({ original: "בראשית", translation: "In the beginning", backTranslation: null }), "missing-back-translation");
assert.equal(backTranslationStatus({ original: "בראשית", translation: "In the beginning", backTranslation: "In the beginning God created" }), "ready");
console.log("Back-translation review keeps missing stages separate from saved review text.");
