import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canonicalVerseAddresses, displayedVerseAddresses, parseVerseNumbering, projectVerseLabel } from "../lib/verse-numbering";
import { TANAKH_BOOKS } from "./catalog";

const at = (chapter: number, verse: number) => ({ chapter, verse });
const hebrew = (osis: string, chapter: number, verse: number) =>
  canonicalVerseAddresses("english", osis, at(chapter, verse));
assert.deepEqual(hebrew("Gen", 31, 55), [at(32, 1)]);
assert.deepEqual(hebrew("Exod", 8, 1), [at(7, 26)]);
assert.deepEqual(hebrew("Joel", 2, 28), [at(3, 1)]);
assert.deepEqual(hebrew("Joel", 3, 1), [at(4, 1)]);
assert.deepEqual(hebrew("Mal", 4, 1), [at(3, 19)]);
assert.deepEqual(hebrew("Ps", 51, 0), [at(51, 1), at(51, 2)]);
assert.deepEqual(hebrew("Ps", 51, 1), [at(51, 3)]);
assert.deepEqual(hebrew("Num", 26, 1), []);
assert.deepEqual(hebrew("Joel", 4, 1), []);
assert.deepEqual(hebrew("Matt", 23, 13), [at(23, 13)]);
assert.equal(projectVerseLabel("english", "Ps", at(51, 2)), "51 heading");
assert.equal(projectVerseLabel("english", "Num", at(26, 1)), "Hebrew 26:1");
assert.equal(projectVerseLabel("hebrew", "Joel", at(3, 1)), "3:1");
assert.equal(parseVerseNumbering("not-an-edition"), undefined);
assert.deepEqual(hebrew("constructor", 1, 1), [at(1, 1)]);

let checked = 0;
let withheld = 0;
for (const book of TANAKH_BOOKS) {
  const content = JSON.parse(readFileSync(`data/texts/tanakh/${book.slug}.json`, "utf8"));
  const ids = new Set<string>(content.verses.map((v: { osisId: string }) => v.osisId));
  for (const row of content.verses) {
    const canonical = at(row.chapter, row.number);
    const labels = displayedVerseAddresses("english", book.osis, canonical);
    if (!labels.length) withheld++;
    for (const alias of labels) {
      const inverse = hebrew(book.osis, alias.chapter, alias.verse);
      assert.ok(inverse.some(target => target.chapter === row.chapter && target.verse === row.number), row.osisId);
      for (const {chapter, verse} of inverse) assert.ok(ids.has(`${book.osis}.${chapter}.${verse}`));
    }
    checked++;
  }
}
assert.equal(checked, 23213);
assert.equal(withheld, 9);
console.log(`Verified ${checked} canonical anchors and ${withheld} explicitly withheld labels across ${TANAKH_BOOKS.length} books.`);
