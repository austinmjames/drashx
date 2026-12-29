import { DXT_EXACT_REVIEWED_BOOKS } from "../data/dxt-exact-reviewed-books";
import { readFileSync } from "node:fs";
import path from "node:path";
import { PARASHOT } from "../data/parashot";
import type { BookFile, Manifest, TextCatalog } from "./text-types";

const ROOT = process.cwd();
const TEXTS = path.join(ROOT, "data", "texts");

function fail(message: string): never {
  throw new Error(message);
}

function loadBook(relative: string): BookFile {
  return JSON.parse(readFileSync(path.join(TEXTS, relative), "utf8")) as BookFile;
}

function verse(book: BookFile, osisId: string) {
  return book.verses.find((item) => item.osisId === osisId);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

/** Consonants and vowel letters only, so cantillation codepoints can vary. */
function hebrewLetters(input: string): string {
  return input.normalize("NFD").replace(/\p{M}/gu, "");
}

function main() {
  const manifest = JSON.parse(
    readFileSync(path.join(TEXTS, "manifest.json"), "utf8"),
  ) as Manifest;
  const files = manifest.works.flatMap((work) => work.books.map((book) => book.file));
  assert(files.includes("tanakh/genesis.json"), "manifest is missing Genesis");
  assert(files.includes("nt/matthew.json"), "manifest is missing Matthew");

  const genesis = loadBook("tanakh/genesis.json");
  const matthew = loadBook("nt/matthew.json");

  assert(genesis.verses.length === 1533, `Genesis has ${genesis.verses.length} verses, expected 1533`);
  assert(
    new Set(genesis.verses.map((item) => item.chapter)).size === 50,
    "Genesis should have 50 chapters",
  );
  assert(genesis.verses.every((item) => !item.omittedInBase), "Genesis should not omit verses");
  assert(
    genesis.verses.every((item) => item.original.length > 0 && item.translation.length > 0),
    "Every Genesis verse needs Hebrew and JPS text",
  );
  assert(
    genesis.verses.every((item) => !item.original.includes("/")),
    "Hebrew morpheme slashes should be joined",
  );

  const gen11 = verse(genesis, "Gen.1.1") ?? fail("Missing Gen.1.1");
  assert(
    hebrewLetters(gen11.original).startsWith("בראשית ברא אלהים"),
    `Gen 1:1 Hebrew was ${gen11.original}`,
  );
  assert(
    gen11.original !== hebrewLetters(gen11.original),
    "Gen 1:1 should keep vowels and cantillation",
  );
  assert(gen11.original.endsWith("׃"), "Gen 1:1 should end with sof pasuq");
  assert(!gen11.original.includes(" ׃"), "Sof pasuq should sit on the last word");
  assert(
    gen11.translation === "In the beginning God created the heaven and the earth.",
    `Gen 1:1 JPS was ${gen11.translation}`,
  );
  const gen5026 = verse(genesis, "Gen.50.26");
  assert(Boolean(gen5026?.original && gen5026.translation), "Missing Gen.50.26");

  const omitted = matthew.verses.filter((item) => item.omittedInBase).map((item) => item.osisId);
  assert(
    omitted.join(",") === "Matt.17.21,Matt.18.11,Matt.23.14",
    `Unexpected SBLGNT omissions: ${omitted.join(", ")}`,
  );
  assert(matthew.verses.length === 1071, `Matthew has ${matthew.verses.length} verses, expected 1071`);
  for (const id of omitted) {
    const item = verse(matthew, id) ?? fail(`Missing ${id}`);
    assert(item.original === "", `${id} should have no Greek in SBLGNT`);
    assert(item.translation.length > 0, `${id} should still have a WEB verse`);
  }

  const matt11 = verse(matthew, "Matt.1.1") ?? fail("Missing Matt.1.1");
  assert(matt11.original.includes("Βίβλος"), "Matt 1:1 Greek should include Βίβλος");
  assert(matt11.original.includes("Δαυὶδ"), "Matt 1:1 should use Δαυὶδ, not Nestle 1904 Δαυείδ");
  assert(!matt11.original.includes("Δαυε"), "Matt 1:1 should not use the Δαυείδ spelling");
  assert(
    matt11.translation ===
      "The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.",
    `Matt 1:1 WEB was ${matt11.translation}`,
  );

  const matt12 = verse(matthew, "Matt.1.2") ?? fail("Missing Matt.1.2");
  assert(
    matt12.translation.includes("became the father of"),
    "Matt 1:2 should keep the WEB wording, not the edited 'begot' of the print sample",
  );

  const matt13 = verse(matthew, "Matt.1.3") ?? fail("Missing Matt.1.3");
  assert(
    matt13.original.includes("Φαρὲς"),
    "Matt 1:3 should keep the SBLGNT spelling Φαρές",
  );

  const matt17 = verse(matthew, "Matt.1.7") ?? fail("Missing Matt.1.7");
  assert(matt17.original.includes("Ἀσάφ"), "Matt 1:7 should read Ἀσάφ");

  const present = matthew.verses.filter((item) => !item.omittedInBase);
  assert(
    present.every((item) => item.original.length > 0 && item.translation.length > 0),
    "Every present Matthew verse needs Greek and WEB text",
  );

  const expected: Record<string, number> = {
    Gen: 1533, Exod: 1213, Lev: 859, Num: 1289, Deut: 959, Josh: 658, Judg: 618,
    "1Sam": 811, "2Sam": 695, "1Kgs": 817, "2Kgs": 719, Isa: 1291, Jer: 1364,
    Ezek: 1273, Hos: 197, Joel: 73, Amos: 146, Obad: 21, Jonah: 48, Mic: 105,
    Nah: 47, Hab: 56, Zeph: 53, Hag: 38, Zech: 211, Mal: 55, Ps: 2527, Prov: 915,
    Job: 1070, Song: 117, Ruth: 85, Lam: 154, Eccl: 222, Esth: 167, Dan: 357,
    Ezra: 280, Neh: 405, "1Chr": 943, "2Chr": 822, Matt: 1071, Mark: 678,
    Luke: 1150, John: 879, Acts: 1003, Rom: 433, "1Cor": 437, "2Cor": 256,
    Gal: 149, Eph: 155, Phil: 104, Col: 95, "1Thess": 89, "2Thess": 47,
    "1Tim": 113, "2Tim": 83, Titus: 46, Phlm: 25, Heb: 303, Jas: 108, "1Pet": 105,
    "2Pet": 61, "1John": 105, "2John": 13, "3John": 15, Jude: 25, Rev: 405,
  };
  assert(Object.keys(expected).length === 66, "expected verse table should list 66 books");

  const catalog = JSON.parse(readFileSync(path.join(TEXTS, "catalog.json"), "utf8")) as TextCatalog;
  assert(catalog.books.length === 195 + DXT_EXACT_REVIEWED_BOOKS.reduce((n,w)=>n+w.books.length,0), `catalog has ${catalog.books.length} books`);
  const registry=JSON.parse(readFileSync(path.join(ROOT,"data/dxt-exact-reviewed-books.json"),"utf8"));
  assert(JSON.stringify(registry)===JSON.stringify(DXT_EXACT_REVIEWED_BOOKS),"Reviewed source identity registry is out of sync");
  for(const work of DXT_EXACT_REVIEWED_BOOKS){
    const native=manifest.works.find(w=>w.slug===work.id);
    assert(native?.sourceUrl===work.original.sourceUrl&&native?.license===work.original.license,"Reviewed source witness provenance differs");
    for(const spec of work.books){
      const row=catalog.books.find(book=>book.slug===spec.slug&&book.work===work.id);
      assert(Boolean(row),"Missing reviewed catalog book");
      const book=loadBook(`${work.id}/${spec.slug}.json`);
      const refs=new Set(book.verses.map(v=>v.osisId));
      assert(refs.size===book.verses.length&&row!.verses===book.verses.length,"Duplicate or missing reviewed native unit");
      assert(book.verses.every(v=>v.osisId===`${spec.osis}.${v.chapter}.${v.number}`&&v.original.trim().length>0&&v.translation.trim().length>0&&!v.omittedInBase),"Reviewed native text or translation missing");
    }
  }
  const tanakhBooks = catalog.books.filter((book) => book.work === "tanakh");
  const ntBooks = catalog.books.filter((book) => book.work === "nt");
  const bomBooks = catalog.books.filter((book) => book.work === "book-of-mormon");
  assert(tanakhBooks.length === 39 && ntBooks.length === 27, "catalog should be 39 Tanakh books and 27 NT books");
  assert(bomBooks.length === 15, "catalog should include the 15 Book of Mormon books");

  const orderedFiles = manifest.works.flatMap((work) => work.books.map((book) => book.file));
  assert(orderedFiles.length === catalog.books.length, "manifest and catalog list different books");
  const bibleFiles = orderedFiles.filter((file) => file.startsWith("tanakh/") || file.startsWith("nt/"));
  assert(bibleFiles.length === 66, "manifest should still list the 66 Bible books");
  const loadedByOsis = new Map<string, BookFile>();
  const allOmitted: string[] = [];
  let tanakhVerses = 0;
  let ntVerses = 0;
  for (let index = 0; index < bibleFiles.length; index += 1) {
    const entry = catalog.books[index];
    const loaded = loadBook(bibleFiles[index]);
    assert(bibleFiles[index] === orderedFiles[index], "Bible files should stay first in the manifest");
    assert(loaded.osis === entry.osis, `${orderedFiles[index]} is ${loaded.osis}, catalog says ${entry.osis}`);
    loadedByOsis.set(loaded.osis, loaded);
    assert(
      loaded.verses.length === expected[entry.osis],
      `${entry.osis} has ${loaded.verses.length} verses, expected ${expected[entry.osis]}`,
    );
    assert(loaded.verses.length === entry.verses, `${entry.osis} catalog count does not match the file`);
    const chapterNumbers = [...new Set(loaded.verses.map((item) => item.chapter))].sort((a, b) => a - b);
    assert(
      chapterNumbers.length > 0 && chapterNumbers.every((number, position) => number === position + 1),
      `${entry.osis} chapters are not contiguous from 1`,
    );
    assert(
      JSON.stringify(chapterNumbers) === JSON.stringify(entry.chapters),
      `${entry.osis} catalog chapters do not match the file`,
    );
    for (const chapter of chapterNumbers) {
      const numbers = loaded.verses.filter((item) => item.chapter === chapter).map((item) => item.number);
      assert(
        numbers[0] === 1 && numbers.every((number, position) => position === 0 || number > numbers[position - 1]),
        `${entry.osis} ${chapter} verse numbers should start at 1 and increase`,
      );
    }
    if (entry.work === "tanakh") {
      tanakhVerses += loaded.verses.length;
      assert(loaded.verses.every((item) => !item.omittedInBase), `${entry.osis} should not omit verses`);
      assert(
        loaded.verses.every(
          (item) => item.original.length > 0 && item.translation.length > 0 && !item.original.includes("/"),
        ),
        `${entry.osis} needs Hebrew and JPS text, with morphemes joined`,
      );
    } else if (entry.work === "nt") {
      ntVerses += loaded.verses.length;
      for (const item of loaded.verses) {
        if (item.omittedInBase) {
          allOmitted.push(item.osisId);
          assert(item.original === "" && item.translation.length > 0, `${item.osisId} omission should keep English only`);
        } else {
          assert(item.original.length > 0 && item.translation.length > 0, `${item.osisId} needs Greek and WEB text`);
        }
      }
    } else {
      fail(`${entry.osis} is not a Bible book in the Bible verification loop`);
    }
  }

  let bomVerses = 0;
  let bomChapters = 0;
  for (const entry of bomBooks) {
    const loaded = loadBook(`book-of-mormon/${entry.slug}.json`);
    loadedByOsis.set(loaded.osis, loaded);
    bomVerses += loaded.verses.length;
    bomChapters += entry.chapters.length;
    assert(loaded.verses.length === entry.verses, `${entry.osis} catalog count does not match the file`);
    assert(loaded.verses.every((item) => item.original.trim() && item.translation.trim() && !item.omittedInBase), `${entry.osis} needs 1830 and 1920 text`);
  }
  assert(bomVerses === 6604 && bomChapters === 239, `Book of Mormon inventory was ${bomChapters} chapters and ${bomVerses} verses`);

  assert(
    allOmitted.join(",") ===
      [
        "Matt.17.21", "Matt.18.11", "Matt.23.14",
        "Mark.7.16", "Mark.9.44", "Mark.9.46", "Mark.11.26", "Mark.15.28",
        "Luke.23.17", "John.5.4", "Acts.28.29",
        "Rom.14.24", "Rom.14.25", "Rom.14.26",
      ].join(","),
    `Unexpected omissions: ${allOmitted.join(", ")}`,
  );

  const exodus = loadBook("tanakh/exodus.json");
  assert(verse(exodus, "Exod.20.13")?.translation === "Thou shalt not murder.", "Exod 20:13 should be the murder commandment only");
  assert(
    verse(exodus, "Exod.20.21")?.translation.startsWith("And the people stood afar off") === true,
    "Exod 20:21 English should match the Hebrew verse",
  );
  const deuteronomy = loadBook("tanakh/deuteronomy.json");
  assert(verse(deuteronomy, "Deut.5.17")?.translation === "Thou shalt not murder.", "Deut 5:17 should be the murder commandment only");
  assert((verse(deuteronomy, "Deut.5.33")?.translation.length ?? 0) > 0, "Deut 5:33 should have JPS text");
  const numbers = loadBook("tanakh/numbers.json");
  assert(verse(numbers, "Num.25.19")?.translation.includes("plague") === true, "Num 25:19 should carry the plague clause");
  const corinthians = loadBook("nt/2-corinthians.json");
  assert(verse(corinthians, "2Cor.13.13")?.translation.includes("grace") === true, "2 Cor 13:13 should be the grace benediction");
  assert(!verse(corinthians, "2Cor.13.14"), "2 Cor 13:14 is the same benediction as Greek 13:13");
  const revelation = loadBook("nt/revelation.json");
  assert(
    verse(revelation, "Rev.12.18")?.translation === "Then I stood on the sand of the sea.",
    "Rev 12:18 should carry the sand sentence",
  );
  const thirdJohn = loadBook("nt/3-john.json");
  assert(verse(thirdJohn, "3John.1.15")?.translation.startsWith("Peace") === true, "3 John 15 should have the greeting");
  const acts = loadBook("nt/acts.json");
  assert(verse(acts, "Acts.19.40")?.translation.includes("dismissed") === true, "Acts 19:40 should include the dismissal");
  assert(!verse(acts, "Acts.19.41"), "Acts 19:41 is included in the Greek of 19:40");

  assert(PARASHOT.length === 54, "expected 54 parashot");
  for (let index = 0; index < PARASHOT.length; index += 1) {
    const portion = PARASHOT[index];
    const osis = portion.start.split(".")[0] ?? "";
    const book = loadedByOsis.get(osis) ?? fail(`Parashah ${portion.slug} is not in a loaded book`);
    const start = book.verses.findIndex((item) => item.osisId === portion.start);
    const end = book.verses.findIndex((item) => item.osisId === portion.end);
    assert(start >= 0 && end >= start, `${portion.slug} range ${portion.start}–${portion.end} is not in the text`);
    const earlier = index > 0 ? PARASHOT[index - 1] : undefined;
    if (earlier?.start.startsWith(`${osis}.`)) {
      const next = book.verses[book.verses.findIndex((item) => item.osisId === earlier.end) + 1]?.osisId;
      assert(next === portion.start, `${portion.slug} should start at ${next}, found ${portion.start}`);
    }
  }
  assert(PARASHOT[0]?.start === "Gen.1.1" && PARASHOT.at(-1)?.end === "Deut.34.12", "parashah cycle should cover Genesis through Deuteronomy");

  console.log(
    `Verified ${catalog.books.length} books (${tanakhVerses} Tanakh verses, ${ntVerses} NT verses, ${bomVerses} Book of Mormon verses).`,
  );
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
