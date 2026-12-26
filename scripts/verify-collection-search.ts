import assert from "node:assert/strict";
import { LIBRARY_ROOTS } from "../data/library-catalog";
import { findCollections } from "../lib/collection-search";
import { parseReference } from "../lib/references";

const chapters: Record<string, number[]> = { genesis: [1, 2], joshua: [1], psalms: [1], matthew: [1], romans: [1], "1-nephi": [1], "al-fatiha": [1] };
const first = (text: string) => findCollections(text, chapters, "neutral").exact.map(hit => hit.href);
for (const [text, href] of Object.entries({
  "Tanakh": "genesis", "hebrew bible": "genesis", "Old Testament": "genesis", "OT": "genesis", "Bible": "genesis", "the Bible": "genesis", "תנ״ך": "genesis", "תַּנַ\"ךְ": "genesis",
  "torah": "genesis", "The Torah": "genesis", "Pentateuch": "genesis", "תורה": "genesis", "Nevi'im": "joshua", "prophets": "joshua", "Ketuvim": "psalms", "כתובים": "psalms",
  "New Testament": "matthew", "NT": "matthew", "gospels": "matthew", "the gospel": "matthew", "Epistles": "romans",
  "book of mormon": "1-nephi", "Book Of Mormon ": "1-nephi", "BoM": "1-nephi", "quran": "al-fatiha", "Qur’an": "al-fatiha", "Koran": "al-fatiha", "القرآن": "al-fatiha", "ٱلْقُرْآن": "al-fatiha",
})) assert.deepEqual(first(text), [`/read/${href}/1`], text);
// Not loaded yet, so nothing is promised.
for (const text of ["Doctrine and Covenants", "D&C", "Pearl of Great Price", "Didache", "Pirkei Avot", "Deuterocanon", "", "  ", "the"]) assert.deepEqual(findCollections(text, chapters, "neutral"), { exact: [], suggested: [] }, text);
assert.deepEqual(first("Mormon"), []);
assert.deepEqual(findCollections("book of m", chapters, "neutral").suggested.map(hit => [hit.title, hit.detail]), [["Book of Mormon", "1 Nephi 1"]]);
assert.deepEqual(findCollections("bo", chapters, "neutral").suggested, []);
assert.equal(findCollections("tanakh", chapters, "christian").exact[0]?.title, "Old Testament");
assert.deepEqual(findCollections("torah", chapters, "jewish").exact.map(hit => [hit.title, hit.detail]), [["Torah", "Bereishit 1"]]);
assert.match(findCollections("torah", chapters, "neutral", "my-project").exact[0]!.href, /^\/projects\/my-project\/commentary\/genesis\/1/);
// No collection name may hide a book: every one of them must be free in the shared reference parser.
for (const row of LIBRARY_ROOTS.flatMap(root => [root, ...root.children])) if (findCollections(row.name, chapters, "neutral").exact.length) assert.equal(parseReference(row.name), null, row.name);
console.log("Collection search: names, aliases, availability and books-first passed.");
