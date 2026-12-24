import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { scriptureCollection } from "../data/scripture-collections";
import { parseCatalogWorkRights, editableCatalogRights } from "../lib/catalog-rights";
import { parseReference } from "../lib/references";
import { browsePath,libraryBookSlugs,readPath,resolveBrowsePath } from "../lib/library";
import { findCatalogBook, pickerDivisions, publicBooks, searchPublicVerseText } from "../lib/scripture";
import type { BookFile, Manifest, TextCatalog } from "./text-types";

const TEXTS = path.join(process.cwd(), "data", "texts");
const BOOKS = [
  ["1Ne", "1-nephi", 22, 618],
  ["2Ne", "2-nephi", 33, 779],
  ["Jacob", "jacob", 7, 203],
  ["Enos", "enos", 1, 27],
  ["Jarom", "jarom", 1, 15],
  ["Omni", "omni", 1, 30],
  ["WofM", "words-of-mormon", 1, 18],
  ["Mosiah", "mosiah", 29, 785],
  ["Alma", "alma", 63, 1975],
  ["Hel", "helaman", 16, 497],
  ["3Ne", "3-nephi", 30, 785],
  ["4Ne", "4-nephi", 1, 49],
  ["Morm", "mormon", 9, 227],
  ["Ether", "ether", 15, 433],
  ["Moro", "moroni", 10, 163],
] as const;

const catalog = JSON.parse(readFileSync(path.join(TEXTS, "catalog.json"), "utf8")) as TextCatalog;
const manifest = JSON.parse(readFileSync(path.join(TEXTS, "manifest.json"), "utf8")) as Manifest;
const notice = readFileSync(path.join(TEXTS, "NOTICE.md"), "utf8");
const collection = scriptureCollection("book-of-mormon");
assert(collection);
assert.equal(collection.books.length, 15);
assert.equal(collection.original.license, "cc-by-4.0");
assert.equal(collection.translation.license, "cc-by-4.0");
assert.equal(collection.original.editable, true);
assert.equal(collection.translation.editable, true);
assert.match(collection.original.attribution, /1830/);
assert.match(collection.translation.attribution, /1920/);
assert.match(collection.original.sourceUrl, /^https:\/\/github.com\/BYU-ODH\/OpenScripture/);
assert.doesNotMatch(collection.original.attribution, /Import pending/);
assert.match(collection.translation.attribution, /1981\/2013 Church headings and footnotes excluded/);

const work = manifest.works.find((item) => item.slug === "book-of-mormon");
assert(work);
assert.equal(work.license, "cc-by-4.0");
assert.equal(work.baseTranslation.slug, "bom-1920");
assert.equal(work.baseTranslation.license, "cc-by-4.0");
assert.match(work.attribution, /CC BY 4.0/);
assert.match(work.baseTranslation.attribution, /CC BY 4.0/);
assert.match(notice, /1830 Palmyra/);
assert.match(notice, /1920 Salt Lake City/);
assert.match(notice, /CC BY 4.0/);

const rights = parseCatalogWorkRights(catalog.works?.find((item) => item.slug === "book-of-mormon"));
assert(rights);
assert.equal(editableCatalogRights(rights.original), true);
assert.equal(editableCatalogRights(rights.translation), true);
assert.equal(rights.original.license, "cc-by-4.0");
assert.equal(rights.translation.license, "cc-by-4.0");

let chapters = 0;
let verses = 0;
for (const [osis, slug, nChapters, nVerses] of BOOKS) {
  const entry = catalog.books.find((book) => book.slug === slug);
  assert(entry, slug);
  assert.equal(entry.work, "book-of-mormon");
  assert.equal(entry.osis, osis);
  assert.equal(entry.languageCode, "en");
  assert.equal(entry.direction, "ltr");
  assert.equal(entry.chapters.length, nChapters);
  assert.equal(entry.verses, nVerses);
  const file = JSON.parse(readFileSync(path.join(TEXTS, "book-of-mormon", `${slug}.json`), "utf8")) as BookFile;
  assert.equal(file.verses.length, nVerses);
  const seen = new Set<string>();
  for (const verse of file.verses) {
    assert.equal(verse.osisId, `${osis}.${verse.chapter}.${verse.number}`);
    assert.equal(verse.omittedInBase, false);
    assert.match(verse.original, /\p{L}/u, `${verse.osisId} original is blank`);
    assert.match(verse.translation, /\p{L}/u, `${verse.osisId} translation is blank`);
    assert.doesNotMatch(verse.original, /CHAPTER\s+\d+/i);
    assert.doesNotMatch(verse.translation, /CHAPTER\s+\d+/i);
    seen.add(verse.osisId);
  }
  assert.equal(seen.size, nVerses);
  chapters += nChapters;
  verses += nVerses;
  assert(findCatalogBook(slug));
}

assert.equal(BOOKS.length, 15);
assert.equal(chapters, 239);
assert.equal(verses, 6604);
assert.equal(publicBooks().filter((book) => book.work === "book-of-mormon").length, 15);
assert.equal(pickerDivisions().find((group) => group.id === "book-of-mormon")?.books.length, 15);

const alma = JSON.parse(readFileSync(path.join(TEXTS, "book-of-mormon", "alma.json"), "utf8")) as BookFile;
const alma933 = alma.verses.find((verse) => verse.osisId === "Alma.9.33");
const alma4617 = alma.verses.find((verse) => verse.osisId === "Alma.46.17");
assert(alma933?.original.includes("Lord did not suffer them"));
assert(alma933?.translation.includes("Lord did not suffer them"));
assert(alma4617?.original.includes("poured out his soul to God"));
assert(alma4617?.translation.includes("poured out his soul to God"));
assert.notEqual(alma4617?.original, "--");
assert.notEqual(alma933?.original.trim(), "");

assert.equal(parseReference("1 Nephi 1:1")?.slug, "1-nephi");
assert.equal(parseReference("Alma 9:33")?.verseStart, 33);
assert.equal(searchPublicVerseText("goodly parents")[0]?.book, "1-nephi");
assert.equal(searchPublicVerseText("Lord did not suffer them").some((hit) => hit.book === "alma" && hit.chapter === 9), true);

console.log("Verified Book of Mormon: 15 books, 239 chapters, 6604 verses, Alma gaps, rights, picker, and search.");

// Canonical scripture browsing, rather than a legacy section-only resource.
const rootBrowse = resolveBrowsePath(["book-of-mormon"]);
assert.equal(rootBrowse.kind,"category");
const bookBrowse = resolveBrowsePath(["book-of-mormon","1-nephi"]);
assert.equal(bookBrowse.kind,"book");
assert.equal(browsePath(["book-of-mormon"]),"\/browse\/book-of-mormon");
assert.equal(readPath("1-nephi",1),"\/read\/1-nephi\/1");
assert(libraryBookSlugs("Latter-day Saint",[]).includes("1-nephi"));
const browsePage = readFileSync("app/browse/[[...path]]/page.tsx","utf8");
assert(browsePage.includes('findCatalogBook("1-nephi")?.chapters.length'),"Use a populated canonical scripture, not merely declared catalog metadata");
assert(browsePage.includes('{name:"Book of Mormon",href:browsePath(["book-of-mormon"])}'),"LDS collection opens canonical books");
assert(browsePage.includes(': mormon ? {name:mormon.title,href:sectionReaderHref(mormon.slug)} : null'),"Legacy resource only as fallback; no empty collection");
assert(browsePage.includes('if(mormonScripture)browseReligions.push'),"No dead LDS link when both sources absent");
assert(browsePage.includes('target.category.slug==="book-of-mormon"&&!findCatalogBook("1-nephi")?.chapters.length'),"Hide legacy section shortcut for populated canonical collection");
console.log("Verified canonical LDS browse/category/book paths, default library, and safe legacy-only fallback.");
