// #136: each English verse stands beside the Greek it translates where WEB follows another order than SBLGNT.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { workingTranslation } from "../lib/project-translation-base";

type Verse = { osisId: string; original: string; omittedInBase: boolean; translation: string };
const book = (slug: string) => new Map((JSON.parse(readFileSync(`data/texts/nt/${slug}.json`, "utf8")).verses as Verse[]).map(v => [v.osisId, v]));
const matthew = book("matthew"), philippians = book("philippians");
const at = (id: string) => (id.startsWith("Matt") ? matthew : philippians).get(id)!;

// [verse, a Greek phrase, the English for it]
for (const [id, greek, english] of [
  ["Matt.23.12", "ὑψώσει ἑαυτὸν", "exalts himself"], ["Matt.23.13", "κλείετε τὴν βασιλείαν", "shut up the Kingdom of Heaven"],
  ["Matt.23.15", "περιάγετε τὴν θάλασσαν", "travel around by sea"], ["Phil.1.15", "φθόνον καὶ ἔριν", "envy and strife"],
  ["Phil.1.16", "ἐξ ἀγάπης", "out of love"], ["Phil.1.17", "ἐξ ἐριθείας", "selfish ambition"], ["Phil.1.18", "χαίρω", "rejoice"],
]) { assert(at(id).original.includes(greek), id); assert(at(id).translation.includes(english), id); }
// SBLGNT leaves verse 14 out. Its English still shows, beside an empty Greek cell.
assert.deepEqual([at("Matt.23.14").omittedInBase, at("Matt.23.14").original], [true, ""]);
assert(at("Matt.23.14").translation.includes("devour widows’ houses"));

// The other bundled editions, where they have both verses.
for (const [edition, love, rivalry] of [["luther-1912", "aus Liebe", "aus Zank"], ["reina-valera-1909", "por amor", "por contención"], ["van-dyck", "عَنْ مَحَبَّةٍ", "عَنْ تَحَزُّبٍ"]]) {
  const text = JSON.parse(gunzipSync(readFileSync(`data/translation-editions/${edition}/philippians.json.gz`)).toString()) as Record<string, string>;
  assert(text["Phil.1.16"].includes(love), edition); assert(text["Phil.1.17"].includes(rivalry), edition);
}
// Segond already follows the base order; never reverse it, even if a future reviewed import fills both gaps.
const segond = JSON.parse(gunzipSync(readFileSync("data/translation-editions/segond-1910/philippians.json.gz")).toString()) as Record<string, string>;
assert.equal(segond["Phil.1.16"], undefined);
assert.equal(segond["Phil.1.17"], undefined);
const importer = readFileSync("scripts/import-ebible-editions.py", "utf8");
assert(importer.includes('slug in {"luther-1912", "reina-valera-1909", "van-dyck"}'));
const asv = JSON.parse(readFileSync("data/translation-editions/asv/philippians.json", "utf8")) as Record<string, string>;
assert(asv["Phil.1.16"].includes("of love") && asv["Phil.1.17"].includes("of faction"));

// The database change carries exactly the wording of the bundled text.
const sql = readFileSync("supabase/migrations/20270101031800_web_verses_beside_their_greek.sql", "utf8");
for (const id of ["Matt.23.13", "Matt.23.14", "Phil.1.16", "Phil.1.17"]) assert.equal(sql.split(`'${at(id).translation}'`).length, 3, id);

// A project's own wording stays on its verse.
assert.equal(workingTranslation("standard", at("Phil.1.16").translation, undefined, "My wording"), "My wording");
console.log("WEB verses beside their Greek PASS");
