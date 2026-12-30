import assert from "node:assert/strict";
import { parseReference } from "../lib/references";
import { loadChapter, publicBooks } from "../lib/scripture";
import { chapterVersions, comparisonHref, MOST_VERSIONS, pickVersions, toggleVersion } from "../lib/translation-comparison";

async function main() {
  const genesis = (await loadChapter("genesis", 1))!, versions = chapterVersions(genesis), ids = versions.map(version => version.id);
  assert.deepEqual(ids, ["original", "translation", "asv", "van-dyck", "luther-1912", "reina-valera-1909", "segond-1910"]);
  assert.deepEqual(versions.map(version => version.short), ["Hebrew", "JPS 1917", "ASV 1901", "العربية", "Deutsch", "Español", "Français"]);
  assert.deepEqual(versions.map(version => version.dir), ["rtl", "ltr", "ltr", "rtl", "ltr", "ltr", "ltr"]);
  assert.equal(new Set(versions.map(version => version.title)).size, versions.length);
  // Opens on the first two translations; keeps the page's order, not the order asked for; ignores what the book does not have.
  assert.deepEqual(pickVersions(versions, ""), ["translation", "asv"]);
  assert.deepEqual(pickVersions(versions, "luther-1912,original,made-up"), ["original", "luther-1912"]);
  assert.deepEqual(pickVersions(versions, "asv"), ["translation", "asv"]);
  assert.equal(pickVersions(versions, ids.join(",")).length, MOST_VERSIONS);
  // Never fewer than two or more than four.
  assert.deepEqual(toggleVersion(versions, ["translation", "asv"], "asv"), ["translation", "asv"]);
  assert.deepEqual(toggleVersion(versions, ["translation", "asv"], "original"), ["original", "translation", "asv"]);
  assert.deepEqual(toggleVersion(versions, ["original", "translation", "asv"], "translation"), ["original", "asv"]);
  assert.deepEqual(toggleVersion(versions, ids.slice(0, 4), "segond-1910"), ids.slice(0, 4));
  // Lined up by verse, not by row: the 1901 text of a psalm with a counted title sits one number later in the Hebrew.
  const psalm = (await loadChapter("psalms", 3))!, third = psalm.verses.find(verse => verse.number === 3)!;
  assert.match(third.publicTranslationTexts!.asv, /^Many there are that say of my soul/); assert.match(third.translation, /^Many there are that say of my soul/);
  assert.deepEqual(pickVersions(chapterVersions((await loadChapter("al-fatiha", 1))!), "asv"), ["original", "translation"]);
  assert.deepEqual(pickVersions(chapterVersions((await loadChapter("1-nephi", 1))!), ""), ["translation"]);
  // Every public book opens, and its address finds the same book again.
  for (const book of publicBooks().filter(item => item.chapters.length)) {
    const chapter = (await loadChapter(book.slug, book.chapters[0]))!, found = chapterVersions(chapter), href = new URL(comparisonHref(`${book.slug.replaceAll("-", " ")} ${chapter.chapter}:1`, ["original"]), "https://example.test");
    assert(found.length && pickVersions(found, "").length === Math.min(2, found.length), book.slug);
    const ref = parseReference(href.searchParams.get("at")!); assert.equal(`${ref?.slug} ${ref?.chapter} ${ref?.verseStart}`, `${book.slug} ${chapter.chapter} 1`);
  }
  console.log("Translation comparison: versions, choices, verse alignment and addresses PASS");
}
main().catch(error => { console.error(error); process.exit(1); });
