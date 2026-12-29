import assert from "node:assert/strict";
import { publicBookIntros } from "../data/public-book-intros";
import { resolveBrowsePath } from "../lib/library";
import { bookSeo, chapterSeo, relatedBooks, traditionBookSeo, breadcrumbsData } from "../lib/public-seo";
import { publicBooks } from "../lib/scripture";
import { traditions, traditionPathForBook, traditionView } from "../lib/tradition-browse";

const readings = publicBooks();
assert.equal(Object.keys(publicBookIntros).length, readings.length);
assert.equal(new Set(Object.values(publicBookIntros)).size, readings.length);
for (const book of readings) {
  const seo = bookSeo(book.slug);
  assert(seo?.intro, book.slug);
  assert(seo.title.includes(book.languageCode === "hbo" ? "Hebrew & English" : book.languageCode === "ar" ? "Arabic & English" : book.languageCode === "en" ? "English" : "Greek & English"));
  assert(seo.title.includes(book.work === "quran" ? `Surah ${book.chapters[0]}, ${book.verses} ayahs` : book.chapters.length === 1 ? "1 chapter" : book.chapters.length + " chapters"));
  assert(seo.description.startsWith("Read " + book.title));
  const links = relatedBooks(book.slug);
  assert(links.length <= 4 && (links.length >= 1 || readings.filter(other=>other.work===book.work).length===1), book.slug);
  assert.equal(new Set(links.map(link=>link.href)).size, links.length);
  const chapter = chapterSeo(book.slug, book.chapters[0]);
  assert(chapter);
  for (const link of links) {
    const target = resolveBrowsePath(link.href.split("/").slice(2));
    assert(target.kind === "book" && target.book.slug !== book.slug);
  }
  assert(!links.some(link=>!link.href.startsWith(book.work === "tanakh" ? "/browse/tanakh/" : book.work === "nt" ? "/browse/new-testament/" : `/browse/${book.work}/`)));
}
assert.match(bookSeo("genesis")!.title, /Genesis — Hebrew & English, 50 chapters/);
assert.match(bookSeo("matthew")!.description, /World English Bible/);
assert(relatedBooks("genesis").some(book=>book.name==="Exodus"));
assert(relatedBooks("exodus").some(book=>book.name==="Genesis"));
assert.equal(bookSeo("nonexistent"),null);
console.log(`Verified ${readings.length} unique public book descriptions and canonical related links.`);

let aliases=0;
for(const tradition of traditions) for(const book of readings){
  const path=traditionPathForBook(tradition.id,book.slug);
  if(!path)continue;
  const view=traditionView(path);
  assert(view?.book);
  const seo=traditionBookSeo(view);
  assert(seo);
  assert.match(seo.title,/ — (Greek|Hebrew) & English, [0-9]+ chapters? \| DrashX$/);
  assert(seo.title.startsWith(view.title+" — "));
  assert(seo.description.startsWith("Read "+view.title+" in "));
  assert.equal(seo.canonical,chapterSeo(book.slug,book.chapters[0])!.crumbs.at(-2)!.path);
  assert.equal(seo.trail.at(-1)?.path,"/browse/"+path.join("/"));
  assert.equal(seo.trail.at(-1)?.name,view.title);
  assert.equal(breadcrumbsData(seo.trail).itemListElement.length,seo.trail.length);
  assert(seo.related.length>=1&&seo.related.length<=4);
  assert.equal(new Set(seo.related.map(x=>x.href)).size,seo.related.length);
  for(const link of seo.related){
    const target=traditionView(link.href.split("/").slice(2));
    assert(target?.book&&target.book.slug!==book.slug);
    assert.equal(target.tradition.id,tradition.id);
    assert.equal(target.title,link.name);
    assert.equal(readings.find(b=>b.slug===target.book?.slug)?.work,book.work);
  }
  aliases++;
}
assert.equal(aliases,105,"66 Christian and 39 Jewish book routes");
const jew=traditionBookSeo(traditionView(traditionPathForBook("judaism","genesis")!)!)!;
const ch=traditionBookSeo(traditionView(traditionPathForBook("christianity","genesis")!)!)!;
assert.equal(jew.canonical,ch.canonical);
assert.match(jew.title,/^Bereishit — Hebrew & English, 50 chapters/);
assert.match(ch.title,/^Genesis — Hebrew & English, 50 chapters/);
assert(jew.related.some(x=>x.name==="Shemot"));
assert(ch.related.some(x=>x.name==="Exodus"));
const ruth=traditionBookSeo(traditionView(traditionPathForBook("christianity","ruth")!)!)!;
assert(ruth.related.some(x=>x.href.endsWith("/judges"))&&ruth.related.some(x=>x.href.endsWith("/1-samuel")));
console.log(`Verified ${aliases} religion-specific book aliases with localized metadata, canonical URL, matching breadcrumbs and related-book links.`);
