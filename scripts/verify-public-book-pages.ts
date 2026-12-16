import assert from "node:assert/strict";
import { publicBookIntros } from "../data/public-book-intros";
import { resolveBrowsePath } from "../lib/library";
import { bookSeo, chapterSeo, relatedBooks } from "../lib/public-seo";
import { publicBooks } from "../lib/scripture";

const readings = publicBooks();
assert.equal(Object.keys(publicBookIntros).length, readings.length);
assert.equal(new Set(Object.values(publicBookIntros)).size, readings.length);
for (const book of readings) {
  const seo = bookSeo(book.slug);
  assert(seo?.intro, book.slug);
  assert(seo.title.includes(book.direction === "rtl" ? "Hebrew & English" : "Greek & English"));
  assert(seo.title.includes(book.chapters.length === 1 ? "1 chapter" : book.chapters.length + " chapters"));
  assert(seo.description.startsWith("Read " + book.title));
  const links = relatedBooks(book.slug);
  assert(links.length >= 1 && links.length <= 4, book.slug);
  assert.equal(new Set(links.map(link=>link.href)).size, links.length);
  const chapter = chapterSeo(book.slug, book.chapters[0]);
  assert(chapter);
  for (const link of links) {
    const target = resolveBrowsePath(link.href.split("/").slice(2));
    assert(target.kind === "book" && target.book.slug !== book.slug);
  }
  assert(!links.some(link=>!link.href.startsWith(book.work === "tanakh" ? "/browse/tanakh/" : "/browse/new-testament/")));
}
assert.match(bookSeo("genesis")!.title, /Genesis — Hebrew & English, 50 chapters/);
assert.match(bookSeo("matthew")!.description, /World English Bible/);
assert(relatedBooks("genesis").some(book=>book.name==="Exodus"));
assert(relatedBooks("exodus").some(book=>book.name==="Genesis"));
assert.equal(bookSeo("nonexistent"),null);
console.log(`Verified ${readings.length} unique public book descriptions and canonical related links.`);
