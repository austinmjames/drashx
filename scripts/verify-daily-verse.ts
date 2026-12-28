import assert from "node:assert/strict";
import { dailyVerseSequence } from "../data/daily-verse-refs";
import { dailyVerse, dailyVerseEpoch, dailyVersePath, dailyVerseReference, dailyVerseReligion, dailyVerseReferences, utcVerseDate } from "../lib/daily-verse";
import { findCatalogBook, publicReferenceVerse } from "../lib/scripture";
import {analyticsPage} from "../lib/analytics-tag";
import { sitemapEntries } from "../lib/sitemap";

const dayMs = 86_400_000;
const epoch = Date.parse(dailyVerseEpoch + "T00:00:00Z");
const later = new Date("2028-12-24T00:00:00Z");
assert.equal(dailyVerseSequence.length, 64, "v1 sequence is fixed to preserve historical linked verses");
assert.equal(new Set(dailyVerseSequence.map(ref => ref.join("."))).size, dailyVerseSequence.length);
for (let i = 0; i < dailyVerseSequence.length; i++) {
  const date = utcVerseDate(new Date(epoch + i * dayMs));
  const repeat = utcVerseDate(new Date(epoch + (i + dailyVerseSequence.length) * dayMs));
  const ref = dailyVerseSequence[i];
  const book = findCatalogBook(ref[0])!;
  assert.equal(book.work, i % 2 ? "nt" : "tanakh");
  const source = publicReferenceVerse(book, ref[1], ref[2])!;
  const result = dailyVerse(date,"Christianity",later);
  assert.ok(result, date);
  assert.equal(result.verse.osisId, source.osisId);
  assert.equal(result.verse.original, source.original);
  assert.equal(result.verse.translation, source.translation);
  assert.ok(!source.omittedInBase);
  assert.equal(result.datedPath, `${dailyVersePath}/${date}`);
  assert.deepEqual(dailyVerseReference(repeat,"Christianity",later), ref);
  assert.equal(result.path, `/read/${book.slug}/${ref[1]}/${ref[2]}`);
  assert.ok(result.image.endsWith("/card.png"));
  assert.ok(result.chapterPath.startsWith("/read/"));
  assert.ok(!result.datedPath.includes("?"));
}
assert.deepEqual(dailyVerseReference("2026-12-22", "Christianity",new Date("2026-12-22T23:59:59.999Z")), dailyVerseSequence[0]);
assert.equal(dailyVerseReference("2026-12-23", "Christianity",new Date("2026-12-22T23:59:59.999Z")), null);
assert.deepEqual(dailyVerseReference("2026-12-23", "Christianity",new Date("2026-12-23T00:00:00Z")), dailyVerseSequence[1]);
assert.equal(dailyVerseReference("2026-12-21","Christianity",later), null);
assert.ok(dailyVerseReference("2028-02-29","Christianity",later));
for (const value of ["2027-02-29","2027-02-30","2027-13-01","2027-1-01","2027-01-1","2027-01-01T00:00:00Z","2027-01-01/../../private","", "9999-12-31"])
  assert.equal(dailyVerseReference(value,"Christianity",later), null, value);
assert.equal(analyticsPage(dailyVersePath)?.path,"/browse");assert.equal(analyticsPage(dailyVersePath+"/2026-12-22")?.path,"/browse");
const pages = sitemapEntries("/sitemap-pages.xml");
assert.equal(pages.filter(page => page.path === dailyVersePath).length, 0);
assert.equal(pages.filter(page => page.path.startsWith(dailyVersePath + "/")).length, 0);
const tanakh=dailyVerseReferences("Judaism");assert.equal(tanakh.length,32);assert.equal(dailyVerseReferences("Christianity").length,64);
for(let i=0;i<tanakh.length*2;i++){const date=utcVerseDate(new Date(epoch+i*dayMs)),v=dailyVerse(date,"Judaism",later);assert(v);assert.equal(v.book.work,"tanakh");assert.deepEqual(dailyVerseReference(date,"Judaism",later),tanakh[i%tanakh.length]);assert.equal(v.path,`/read/${tanakh[i%tanakh.length].join("/")}`);}
for(const value of [null,undefined,"","No religion","Islam","Buddhism","Hinduism","Agnostic","Jewish","Catholic","Other","judaism","Christianity "]) {assert.equal(dailyVerseReligion(value),null);assert.deepEqual(dailyVerseReferences(value),[]);assert.equal(dailyVerse("2026-12-23",value,later),null);}
assert.notEqual(dailyVerse("2026-12-23","Judaism",later)?.path,dailyVerse("2026-12-23","Christianity",later)?.path);
console.log("Daily verse: stable 64-date rotation, UTF-8 source equality, UTC boundary, invalid/future dates, context links and sitemap passed.");

import {readFileSync} from "node:fs";
for(const route of ["app/browse/verse-of-the-day/page.tsx","app/browse/verse-of-the-day/[date]/page.tsx"]){const source=readFileSync(route,"utf8");assert(source.includes('redirect("/research/resources")'));assert(!source.includes("loadDailyVerseReligion"));}
assert(!readFileSync("app/research/resources/page.tsx","utf8").includes("DailyVerseResource"));
console.log("Daily verse retired from user-facing discovery; legacy routes redirect safely.");
