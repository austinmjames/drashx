import { readFileSync } from "node:fs";
import path from "node:path";
import { PARASHOT } from "../data/parashot";
import { READER_DIVISIONS } from "./catalog";
import { parseHebrewNumber, parseReference, searchReferences } from "../lib/references";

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
