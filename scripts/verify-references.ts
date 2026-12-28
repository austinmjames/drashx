import { readFileSync } from "node:fs";
import path from "node:path";
import { PARASHOT } from "../data/parashot";
import { quranSurahs, matchingQuranSurahs, parseQuranLookup } from "../lib/quran-reference";
import { projectPassageHref } from "../lib/project-passage";
import { READER_DIVISIONS } from "./catalog";
import { parseHebrewNumber, parseReference, referenceHref, searchReferences } from "../lib/references";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function expectRef(
  query: string,
  osis: string,
  chapter: number | null,
  verseStart: number | null,
  verseEnd: number | null = verseStart,
) {
  const parsed = parseReference(query);
  if (!parsed) throw new Error(`${query} did not parse`);
  assert(parsed.osis === osis, `${query} book was ${parsed.osis}, expected ${osis}`);
  assert(parsed.chapter === chapter, `${query} chapter was ${parsed.chapter}, expected ${chapter}`);
  assert(
    parsed.verseStart === verseStart && parsed.verseEnd === verseEnd,
    `${query} verses were ${parsed.verseStart}-${parsed.verseEnd}, expected ${verseStart}-${verseEnd}`,
  );
}

function main() {
  expectRef("Gen 1:1", "Gen", 1, 1);
  expectRef("Al-Baqarah 2:255", "S002", 2, 255);
  // Canonical surah numbers are not chapter 1 within a synthetic book.
  for (const surah of quranSurahs) {
    const catalog = JSON.parse(readFileSync(path.join(process.cwd(),"data/texts/quran",surah.slug+".json"),"utf8"));
    assert(catalog.verses.length===surah.ayahs, `${surah.title} ayah count`);
    assert(catalog.verses.every((verse:{chapter:number;number:number},index:number)=>verse.chapter===surah.number&&verse.number===index+1), "Quran source address");
    for (const query of [surah.title,surah.arabic,`Quran ${surah.number}`,`Surah ${surah.english}`]) {
      expectRef(query,surah.osis,surah.number,null,null);
      assert(referenceHref(parseReference(query)!)===`/read/${surah.slug}/${surah.number}`, "Surah canonical href");
    }
    expectRef(`Quran ${surah.number}:${surah.ayahs}`,surah.osis,surah.number,surah.ayahs);
    assert(parseReference(`Quran ${surah.number}:${surah.ayahs+1}`)===null,"Reject out of range ayah");
    assert(parseQuranLookup(`${surah.number}:1`,true)?.surah.slug===surah.slug,"Scoped numeric lookup");
    assert(matchingQuranSurahs(surah.arabic).some(row=>row.slug===surah.slug),"Arabic browse search");
  }
  expectRef("Quran 2:255","S002",2,255);
  expectRef("سورة البقرة ٢:٢٥٥","S002",2,255);
  expectRef("Al Baqara 255","S002",2,255);
  expectRef("Quran The Cow","S002",2,null,null);
  expectRef("Qur'an ۲:۲۵۵-۲۵۶","S002",2,255,256);
  assert(parseReference("Quran 2:255-287")===null,"Reject range beyond surah");
  assert(parseReference("Al-Baqarah 3:255")===null,"Reject mismatched surah");
  assert(parseReference("2:255")===null,"Unscoped numbers are not implicitly Quran");
  assert(projectPassageHref("example","al-baqarah",2,255,256)==="/projects/example/commentary/al-baqarah/2?v=255-256#verse-number-255","Project Quran range");
  assert(quranSurahs.length===114 && quranSurahs.reduce((sum,row)=>sum+row.ayahs,0)===6236,"Complete canonical Quran lookup");

  expectRef("Doctrine and Covenants 76:22", "DC", 76, 22);
  expectRef("1 Nephi 1:1", "1Ne", 1, 1);
  expectRef("gen 1", "Gen", 1, null, null);
  expectRef("Mt 5:3-10", "Matt", 5, 3, 10);
  expectRef("mt 5:3-10", "Matt", 5, 3, 10);
  expectRef("1 Kgs 2:4", "1Kgs", 2, 4);
  expectRef("bereishis 1:1", "Gen", 1, 1);
  expectRef("בראשית א:א", "Gen", 1, 1);
  expectRef("Ματθαῖος 5:3", "Matt", 5, 3);

  for (const query of ["Genesis", "Gen", "Gn", "GENESIS"]) expectRef(query, "Gen", null, null, null);
  for (const query of ["B'reishit", "Bereishit", "B’reishit", "בְּרֵאשִׁית", "בראשית"]) {
    expectRef(query, "Gen", null, null, null);
  }
  expectRef("Shemos", "Exod", null, null, null);
  expectRef("Shemot", "Exod", null, null, null);
  expectRef("שמות", "Exod", null, null, null);
  expectRef("Kata Matthaion", "Matt", null, null, null);
  expectRef("ΚΑΤΑ ΜΑΘΘΑΙΟΝ", "Matt", null, null, null);
  expectRef("1-Kgs 2:4", "1Kgs", 2, 4);
  expectRef("מלכים א ב:ד", "1Kgs", 2, 4);
  expectRef("שמואל א", "1Sam", null, null, null);
  expectRef("תהלים קיט:א", "Ps", 119, 1);
  expectRef("בראשית טו:א", "Gen", 15, 1);
  expectRef("בראשית טז:א", "Gen", 16, 1);
  expectRef('בראשית ט״ו:א׳', "Gen", 15, 1);

  assert(parseHebrewNumber("טו") === 15, "טו should be 15");
  assert(parseHebrewNumber("טז") === 16, "טז should be 16");
  assert(parseHebrewNumber("יה") === null, "יה is not a verse number");
  assert(parseHebrewNumber("יו") === null, "יו is not a verse number");
  assert(parseReference("not-a-book 1:1") == null, "unknown book should not parse");

  const kings = searchReferences("kings");
  assert(
    kings.length >= 2 && kings.some((item) => item.osis === "1Kgs") && kings.some((item) => item.osis === "2Kgs"),
    `kings search was ${kings.map((item) => item.osis).join(",")}`,
  );
  assert(searchReferences("psalm")[0]?.osis === "Ps", "psalm should find Psalms");

  const seen = new Set<string>();
  for (const division of READER_DIVISIONS) {
    for (const book of division.books) {
      assert(!seen.has(book.osis), `${book.osis} is in two divisions`);
      seen.add(book.osis);
    }
  }
  assert(seen.size === 66, `divisions cover ${seen.size} books`);
  assert(PARASHOT.length === 54, `expected 54 parashot, found ${PARASHOT.length}`);

  const migration = readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261212210000_book_aliases_and_parashot.sql"),
    "utf8",
  );
  for (const portion of PARASHOT) {
    assert(migration.includes(`'${portion.slug}'`), `migration is missing ${portion.slug}`);
    assert(migration.includes(`'${portion.start}'`), `migration is missing ${portion.start}`);
    assert(migration.includes(`'${portion.end}'`), `migration is missing ${portion.end}`);
  }

  console.log(`Verified references (${seen.size} books, ${PARASHOT.length} parashot).`);
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
