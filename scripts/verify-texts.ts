import { readFileSync } from "node:fs";
import path from "node:path";
import type { BookFile, Manifest } from "./text-types";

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

  console.log(
    `Verified Genesis (${genesis.verses.length}) and Matthew (${matthew.verses.length}).`,
  );
}

try {
  main();
} catch (error: unknown) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
