import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { bundledEdition, bundledEditions } from "../lib/bundled-translation-editions";
import type { BookFile, CatalogBook, TextCatalog } from "./text-types";

const books = (JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as TextCatalog).books, book = (slug: string) => books.find(item => item.slug === slug) as CatalogBook;
const text = (slug: string, edition: string, osis: string) => bundledEditions(book(slug)).find(item => item.edition.slug === edition)?.bodies.get(osis);
const slugs = ["van-dyck", "luther-1912", "reina-valera-1909", "segond-1910"];

assert.deepEqual(bundledEditions(book("genesis")).map(item => [item.edition.slug, item.edition.language]), [["asv", undefined], ["van-dyck", "ar"], ["luther-1912", "de"], ["reina-valera-1909", "es"], ["segond-1910", "fr"]]);
assert.equal(bundledEdition(book("genesis"))!.edition.slug, "asv"); // A project's base text never changes language.
assert.deepEqual(bundledEditions(book("1-nephi")), []);

// Hebrew numbering: the same sentence in every language.
for (const [slug, osis, words] of [
  ["genesis", "Gen.32.1", { "van-dyck": "لَابَانُ", "luther-1912": "Laban", "reina-valera-1909": "Labán", "segond-1910": "Laban" }],
  ["joel", "Joel.3.1", { "luther-1912": "Geist", "reina-valera-1909": "Espíritu", "segond-1910": "esprit" }],
  ["malachi", "Mal.3.19", { "luther-1912": "Ofen", "reina-valera-1909": "horno", "segond-1910": "fournaise" }],
  ["psalms", "Ps.51.4", { "luther-1912": "Wasche", "reina-valera-1909": "Lávame", "segond-1910": "Lave-moi" }],
  ["micah", "Mic.5.1", { "luther-1912": "Bethlehem", "reina-valera-1909": "Beth-lehem", "segond-1910": "Bethléhem" }],
  ["matthew", "Matt.5.3", { "luther-1912": "Himmelreich", "reina-valera-1909": "reino", "segond-1910": "royaume" }],
  ["revelation", "Rev.22.21", { "luther-1912": "Gnade", "reina-valera-1909": "gracia", "segond-1910": "grâce" }],
] as const) for (const [edition, word] of Object.entries(words)) assert.ok(text(slug, edition, osis)?.includes(word), `${edition} ${osis}: ${text(slug, edition, osis)}`);
// A title fused to the verse is left out rather than shown in the wrong place.
assert.equal(text("psalms", "luther-1912", "Ps.51.3"), undefined);

for (const slug of slugs) {
  let total = 0;
  for (const item of books.filter(entry => entry.work === "tanakh" || entry.work === "nt")) {
    assert.ok(existsSync(`data/translation-editions/${slug}/${item.slug}.json.gz`));
    const verses = new Map((JSON.parse(readFileSync(`data/texts/${item.work}/${item.slug}.json`, "utf8")) as BookFile).verses.map(verse => [verse.osisId, verse.omittedInBase]));
    for (const [osis, body] of bundledEditions(item).find(entry => entry.edition.slug === slug)!.bodies) {
      assert.equal(verses.get(osis), false, `${slug} ${osis}`); total++;
      assert.ok(!/[\\|<>{}]|\s{2}/.test(body), `${slug} ${osis}: ${body}`);
      if (slug === "van-dyck") assert.match(body, /\p{Script=Arabic}/u);
    }
  }
  const coverage = JSON.parse(readFileSync(`data/translation-editions/${slug}/coverage.json`, "utf8"));
  assert.equal(total, coverage.verses); assert.ok(total > 30_000); assert.match(coverage.usfmSha256, /^[0-9a-f]{64}$/);
}
console.log("Arabic, French, German and Spanish editions passed.");
