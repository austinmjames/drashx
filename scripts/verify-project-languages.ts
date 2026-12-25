import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { languageDirection, languageName } from "../lib/language-availability";
import { offeredLanguages, projectLanguageTag } from "../lib/project-languages";

const shape = new RegExp(/check\(tag~'([^']+)'/u.exec(readFileSync("supabase/migrations/20261225120000_project_languages.sql", "utf8"))![1], "u");
const offered = offeredLanguages([]);
assert.ok(offered.length > 80 && new Set(offered.map(item => item.label)).size === offered.length);
for (const { value, label } of offered) {
  assert.equal(projectLanguageTag(value), value); assert.match(value, shape);
  assert.ok(label !== value && label !== "Unknown language", value);
}
assert.ok(!offeredLanguages(["es"]).some(item => item.value === "es"));
for (const [typed, tag] of [["ES", "es"], ["pt-br", "pt-BR"], ["zh-hans", "zh-Hans"], ["en", null], ["en-GB", null], ["MX", null], ["../x", null], ["es-x-secret", null], [null, null]] as const) assert.equal(projectLanguageTag(typed), tag);
for (const tag of ["ar", "he", "fa", "ur", "yi", "ps"]) assert.equal(languageDirection(tag), "rtl", languageName(tag));
for (const tag of ["es", "ru", "hi", "zh-Hans"]) assert.equal(languageDirection(tag), "ltr");
console.log(`Project languages: ${offered.length} offered, tags match the database, directions PASS`);
