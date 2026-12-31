import assert from "node:assert/strict";
import { asvMatchingVerses, asvSource, withAsvBody } from "../lib/asv-replace-source";
import { DEFAULT_REPLACE_OPTIONS as options } from "../lib/find-replace";
import coverage from "../data/translation-editions/asv/coverage.json";
import catalog from "../data/texts/catalog.json";

// #677: the real pinned ASV files, counted against the checked coverage record.
const total = (work: string) => catalog.books.filter(book => book.work === work).reduce((sum, book) => sum + book.verses, 0);
const nt = asvSource("nt", null)!, tanakh = asvSource("tanakh", null)!;
assert.equal(nt.bodies.size + tanakh.bodies.size, coverage.mappedRows);
assert.equal(nt.missing, total("nt") - nt.bodies.size);
assert.equal(nt.missing + tanakh.missing, coverage.catalogRows - coverage.mappedRows);
for (const book of catalog.books.filter(book => book.work === "nt" || book.work === "tanakh")) {
  const one = asvSource(book.work, book.slug)!;
  assert.equal(one.bodies.size, (coverage.books as Record<string, number>)[book.slug], book.slug);
  assert.equal(one.missing, book.verses - one.bodies.size);
  assert([...one.bodies.keys()].every(osis => osis.startsWith(book.osis + ".")));
}
// A missing file stops the search; a book of another work, or another work, has no ASV.
assert.equal(asvSource("nt", null, book => book.slug === "jude" ? null : { bodies: new Map() }), null);
assert.equal(asvSource("nt", "genesis"), null);
assert.equal(asvSource("quran", null), null);

// "Jehovah" is the ASV's own wording: JPS 1917 prints "the LORD".
const genesis = asvSource("tanakh", "genesis")!;
const found = asvMatchingVerses(genesis.bodies, "Jehovah", "the LORD", options);
assert(found.includes("Gen.2.4") && found.length > 100);
assert(found.every(osis => /Jehovah/i.test(genesis.bodies.get(osis)!)));
assert.deepEqual(asvMatchingVerses(genesis.bodies, "no such wording", "x", options), []);
assert(asvMatchingVerses(genesis.bodies, "jehovah", "x", { ...options, matchCase: true }).length === 0);

const stored = { kind: "translation", id: 7, book_id: 1, place: "Genesis 2:4", book_slug: "genesis", chapter: 2, verse: 4, osis: "Gen.2.4", record: { body: null, base_edition: "asv-1901", _stored: null } };
assert.equal(withAsvBody(stored, genesis.bodies)!.record.body, genesis.bodies.get("Gen.2.4"));
assert.equal(stored.record.body, null, "the database's answer is not changed");
// Never put the ASV over other wording, another base, or a verse the ASV lacks.
for (const bad of [null, { ...stored, record: { ...stored.record, body: "Saved" } }, { ...stored, record: { ...stored.record, base_edition: "standard" } }, { ...stored, osis: "Gen.99.1" }, { ...stored, id: 0 }, { ...stored, kind: "commentary" }])
  assert.equal(withAsvBody(bad, genesis.bodies), null);
console.log("Find & Replace ASV source: exact coverage, matches and no substitution PASS");
