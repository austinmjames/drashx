import assert from "node:assert/strict";
import {
  isAdditionalProjectLanguage,
  normalizeProjectLocale,
  projectLanguageDirection,
  projectLanguageLabel,
} from "../lib/project-languages";

assert.equal(normalizeProjectLocale(" ES_419 "), "es-419");
assert.equal(normalizeProjectLocale("he"), "he");
assert.equal(normalizeProjectLocale("english"), null);
assert.equal(projectLanguageDirection("he"), "rtl");
assert.equal(projectLanguageDirection("es-419"), "ltr");
assert.equal(projectLanguageLabel("es", "  Spanish  "), "Spanish");
assert.equal(projectLanguageLabel("es", " "), null);
assert.equal(isAdditionalProjectLanguage("en"), false);
assert.equal(isAdditionalProjectLanguage("en-US"), false);
assert.equal(isAdditionalProjectLanguage("es"), true);
console.log("Project language tags keep script direction and leave English on the existing translation rows.");
