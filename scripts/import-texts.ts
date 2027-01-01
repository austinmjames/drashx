import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { booksByOsis, NT_BOOKS, TANAKH_BOOKS, type BookSpec } from "./catalog";
import { loadManifest } from "./load-supabase";
import {
  parseOshbVerses,
  parseSblgnt,
  parseWebJson,
  sefariaChapters,
} from "./parse-sources";
import type { BookFile, CatalogBook, Manifest, TextCatalog, VerseRecord, WorkManifest } from "./text-types";

const ROOT = process.cwd();
const CACHE = path.join(ROOT, "data", "cache");
const OUT = path.join(ROOT, "data", "texts");

const JPS_TITLE = "The Holy Scriptures: A New Translation (JPS 1917)";

const HEBREW_ATTRIBUTION =
  'Hebrew text from the Open Scriptures Hebrew Bible (CC BY 4.0), ' +
  '"Original work of the Open Scriptures Hebrew Bible available at ' +
  'https://github.com/openscriptures/morphhb". The underlying Westminster ' +
  "Leningrad Codex is in the public domain. Reading text uses qere where the " +
  "source marks a ketiv/qere pair, and joins prefixed morphemes.";

const GREEK_ATTRIBUTION =
  "Greek text is the SBL Greek New Testament, copyright 2010 Society of " +
  "Biblical Literature and Logos Bible Software, used under CC BY 4.0. " +
  "https://github.com/LogosBible/SBLGNT";

const JPS_ATTRIBUTION =
  "English text of the Hebrew Bible is The Holy Scriptures: A New Translation " +
  "(JPS 1917), which is in the public domain. Retrieved from Sefaria.";

const WEB_ATTRIBUTION =
  "English text of the New Testament is the World English Bible, which is in " +
  "the public domain. JSON text from https://github.com/TehShrike/world-english-bible.";

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function selectedBooks(): BookSpec[] {
  const raw = argValue("--books") ?? "Gen,Matt";
  if (raw === "all") return [...TANAKH_BOOKS, ...NT_BOOKS];
  return booksByOsis(raw.split(",").map((code) => code.trim()).filter(Boolean));
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cached(url: string, file: string): Promise<string> {
  if (existsSync(file) && !process.argv.includes("--refresh")) {
    return readFileSync(file, "utf8");
  }
  let last = "request failed";
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "DrashX text import" },
        signal: AbortSignal.timeout(120_000),
      });
      if (response.status === 429 || response.status >= 500) {
        throw new Error(`${url} returned ${response.status}`);
      }
      if (!response.ok) {
        throw new Error(`${url} returned ${response.status}`);
      }
      const body = await response.text();
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, body);
      return body;
    } catch (error: unknown) {
      last = error instanceof Error ? error.message : String(error);
      if (attempt === 5) break;
      await sleep(1000 * attempt);
    }
  }
  throw new Error(last);
}

function mergeVerses(
  osis: string,
  original: Map<string, string>,
  translation: Map<string, string>,
): VerseRecord[] {
  const verses: VerseRecord[] = [];
  for (const key of new Set([...original.keys(), ...translation.keys()])) {
    const [chapterText, numberText] = key.split(".");
    const chapter = Number(chapterText);
    const number = Number(numberText);
    if (!Number.isInteger(chapter) || !Number.isInteger(number)) {
      throw new Error(`Bad verse key ${osis} ${key}`);
    }
    const originalText = original.get(key) ?? "";
    const translationText = translation.get(key) ?? "";
    if (!originalText && !translationText) continue;
    const omittedInBase = !originalText;
    verses.push({
      osisId: `${osis}.${chapter}.${number}`,
      chapter,
      number,
      original: omittedInBase ? "" : originalText,
      omittedInBase,
      translation: translationText,
    });
  }
  verses.sort((a, b) => a.chapter - b.chapter || a.number - b.number);
  return verses;
}

/**
 * JPS 1917 and the WEB usually share verse numbers with OSHB and SBLGNT.
 * A few chapters combine or shift a verse. The Hebrew or Greek verse stays
 * the anchor; the English sentence that translates it is moved onto that number.
 */
function splitSentences(input: string): string[] {
  return input
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function spreadCombinedVerse(
  english: Map<string, string>,
  chapter: string,
  combined: number,
  parts: number,
) {
  const key = `${chapter}.${combined}`;
  const source = english.get(key);
  if (!source) throw new Error(`Missing JPS ${key} to spread`);
  const sentences = splitSentences(source);
  if (sentences.length !== parts) {
    throw new Error(`JPS ${key} split into ${sentences.length} sentences, expected ${parts}`);
  }
  const shift = parts - 1;
  const numbers = [...english.keys()]
    .filter((item) => item.startsWith(`${chapter}.`))
    .map((item) => Number(item.slice(chapter.length + 1)))
    .filter((number) => number > combined)
    .sort((a, b) => b - a);
  for (const number of numbers) {
    const text = english.get(`${chapter}.${number}`);
    english.delete(`${chapter}.${number}`);
    if (text) english.set(`${chapter}.${number + shift}`, text);
  }
  sentences.forEach((sentence, index) => {
    english.set(`${chapter}.${combined + index}`, sentence);
  });
}

function alignEnglish(osis: string, english: Map<string, string>) {
  if (osis === "Exod") spreadCombinedVerse(english, "20", 13, 4);
  if (osis === "Deut") spreadCombinedVerse(english, "5", 17, 4);
  if (osis === "Num") {
    const full = english.get("26.1");
    if (!full) throw new Error("Missing JPS Num 26:1");
    const marker = "after the plague,";
    const at = full.indexOf(marker);
    if (at === -1) throw new Error("JPS Num 26:1 has no plague clause");
    const rest = full
      .slice(at + marker.length)
      .replace(/^\s*that\s+/i, "")
      .trim()
      .replace(/^./, (letter) => letter.toUpperCase());
    english.set("25.19", "And it came to pass after the plague.");
    english.set("26.1", rest);
  }
  if (osis === "2Cor") {
    const kiss = english.get("13.12");
    const saints = english.get("13.13");
    const grace = english.get("13.14");
    if (!kiss || !saints || !grace) throw new Error("Missing WEB 2 Cor 13:12-14");
    english.set("13.12", `${kiss} ${saints}`);
    english.set("13.13", grace);
    english.delete("13.14");
  }
  // WEB follows another order than SBLGNT in these two places. Each English verse goes beside the Greek it translates.
  for (const [book, first, second, sign] of [["Matt", "23.13", "23.14", "widows’ houses"], ["Phil", "1.16", "1.17", "selfish ambition"]] as const) {
    if (osis !== book) continue;
    const here = english.get(first), next = english.get(second);
    if (!here?.includes(sign) || !next) throw new Error(`WEB ${book} ${first} is not in the expected order`);
    english.set(first, next);
    english.set(second, here);
  }
  if (osis === "Rev") {
    const full = english.get("13.1");
    const marker = "sand of the sea.";
    if (!full?.includes(marker)) throw new Error("WEB Rev 13:1 has no sand clause");
    const at = full.indexOf(marker);
    english.set("12.18", full.slice(0, at + marker.length).trim());
    english.set("13.1", full.slice(at + marker.length).trim());
  }
  if (osis === "Acts") {
    const main = english.get("19.40");
    const tail = english.get("19.41");
    if (!main || !tail) throw new Error("Missing WEB Acts 19:40-41");
    english.set("19.40", `${main} ${tail}`);
    english.delete("19.41");
  }
  if (osis === "3John") {
    const full = english.get("1.14");
    const marker = "face to face.";
    if (!full?.includes(marker)) throw new Error("WEB 3 John 14 has no face-to-face clause");
    const at = full.indexOf(marker);
    english.set("1.14", full.slice(0, at + marker.length).trim());
    english.set("1.15", full.slice(at + marker.length).trim());
  }
}

function sefariaMap(chapters: string[][]): Map<string, string> {
  const map = new Map<string, string>();
  chapters.forEach((verses, chapterIndex) => {
    verses.forEach((body, verseIndex) => {
      if (!body) return;
      map.set(`${chapterIndex + 1}.${verseIndex + 1}`, body);
    });
  });
  return map;
}

async function importTanakh(book: BookSpec): Promise<BookFile> {
  if (!book.morphhb || !book.sefaria) throw new Error(`${book.osis} is not a Tanakh book`);
  const xml = await cached(
    `https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/${book.morphhb}.xml`,
    path.join(CACHE, "morphhb", `${book.morphhb}.xml`),
  );
  const hebrew = parseOshbVerses(xml, book.osis);
  const url =
    "https://www.sefaria.org/api/texts/" +
    `${encodeURIComponent(book.sefaria)}?context=0&pad=0&ven=${encodeURIComponent(JPS_TITLE)}`;
  const payload = JSON.parse(
    await cached(url, path.join(CACHE, "sefaria", `${book.sefaria}.json`)),
  ) as { text?: unknown; versionTitle?: string; error?: string };
  if (payload.error) throw new Error(`Sefaria ${book.sefaria}: ${payload.error}`);
  if (payload.versionTitle && !payload.versionTitle.includes("JPS 1917")) {
    throw new Error(`Sefaria returned "${payload.versionTitle}" instead of JPS 1917`);
  }
  const english = sefariaMap(sefariaChapters(payload.text));
  alignEnglish(book.osis, english);
  const verses = mergeVerses(book.osis, hebrew, english);
  console.log(`${book.title}: ${verses.length} verses, ${hebrew.size} Hebrew`);
  return {
    osis: book.osis,
    slug: book.slug,
    title: book.title,
    abbreviation: book.osis,
    sortOrder: book.sortOrder,
    verses,
  };
}

async function importNt(book: BookSpec): Promise<BookFile> {
  if (!book.sbl || !book.web) throw new Error(`${book.osis} is not a New Testament book`);
  const greekText = await cached(
    `https://raw.githubusercontent.com/LogosBible/SBLGNT/master/data/sblgnt/text/${book.sbl}`,
    path.join(CACHE, "sblgnt", book.sbl),
  );
  const webText = await cached(
    `https://raw.githubusercontent.com/TehShrike/world-english-bible/master/json/${book.web}`,
    path.join(CACHE, "web", book.web),
  );
  const greek = parseSblgnt(greekText);
  const english = parseWebJson(webText);
  alignEnglish(book.osis, english);
  const verses = mergeVerses(book.osis, greek, english);
  const omitted = verses.filter((verse) => verse.omittedInBase).map((verse) => verse.osisId);
  console.log(
    `${book.title}: ${verses.length} verses, ${greek.size} Greek` +
      (omitted.length ? `, omitted in SBLGNT: ${omitted.join(", ")}` : ""),
  );
  return {
    osis: book.osis,
    slug: book.slug,
    title: book.title,
    abbreviation: book.osis,
    sortOrder: book.sortOrder,
    verses,
  };
}

function workManifest(kind: "tanakh" | "nt", files: string[]): WorkManifest {
  if (kind === "tanakh") {
    return {
      slug: "tanakh",
      title: "Hebrew Bible",
      languageCode: "hbo",
      direction: "rtl",
      license: "cc-by-4.0",
      sourceUrl: "https://github.com/openscriptures/morphhb",
      attribution: HEBREW_ATTRIBUTION,
      baseTranslation: {
        slug: "jps-1917",
        title: JPS_TITLE,
        languageCode: "en",
        license: "public-domain",
        sourceUrl: "https://www.sefaria.org",
        attribution: JPS_ATTRIBUTION,
      },
      books: files.map((file) => ({ file })),
    };
  }
  return {
    slug: "nt",
    title: "New Testament",
    languageCode: "grc",
    direction: "ltr",
    license: "cc-by-4.0",
    sourceUrl: "https://github.com/LogosBible/SBLGNT",
    attribution: GREEK_ATTRIBUTION,
    baseTranslation: {
      slug: "web",
      title: "World English Bible",
      languageCode: "en",
      license: "public-domain",
      sourceUrl: "https://github.com/TehShrike/world-english-bible",
      attribution: WEB_ATTRIBUTION,
    },
    books: files.map((file) => ({ file })),
  };
}

function readEnvFile() {
  for (const name of [".env.local", ".env"]) {
    const file = path.join(ROOT, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  }
}

function chapterNumbers(book: BookFile): number[] {
  return [...new Set(book.verses.map((verse) => verse.chapter))].sort((a, b) => a - b);
}

function readBookFile(relative: string): BookFile {
  return JSON.parse(readFileSync(path.join(OUT, relative), "utf8")) as BookFile;
}

function writeOutputs(imported: BookFile[]) {
  const fresh = new Map(imported.map((book) => [book.osis, book]));
  const tanakhFiles: string[] = [];
  const ntFiles: string[] = [];
  const catalogBooks: CatalogBook[] = [];

  for (const spec of [...TANAKH_BOOKS, ...NT_BOOKS]) {
    const work = spec.morphhb ? "tanakh" : "nt";
    const relative = path.join(work, `${spec.slug}.json`);
    const target = path.join(OUT, relative);
    const freshBook = fresh.get(spec.osis);
    if (freshBook) {
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `${JSON.stringify(freshBook, null, 2)}\n`);
    } else if (!existsSync(target)) {
      continue;
    }
    const book = freshBook ?? readBookFile(relative);
    if (work === "tanakh") tanakhFiles.push(relative);
    else ntFiles.push(relative);
    catalogBooks.push({
      osis: book.osis,
      slug: book.slug,
      title: book.title,
      abbreviation: book.abbreviation,
      sortOrder: book.sortOrder,
      work,
      direction: work === "tanakh" ? "rtl" : "ltr",
      languageCode: work === "tanakh" ? "hbo" : "grc",
      translationTitle: work === "tanakh" ? JPS_TITLE : "World English Bible",
      chapters: chapterNumbers(book),
      verses: book.verses.length,
    });
  }

  const works = [];
  if (tanakhFiles.length) works.push(workManifest("tanakh", tanakhFiles));
  if (ntFiles.length) works.push(workManifest("nt", ntFiles));
  const existingCatalog = existsSync(path.join(OUT, "catalog.json"))
    ? (JSON.parse(readFileSync(path.join(OUT, "catalog.json"), "utf8")) as TextCatalog)
    : null;
  const existingManifest = existsSync(path.join(OUT, "manifest.json"))
    ? (JSON.parse(readFileSync(path.join(OUT, "manifest.json"), "utf8")) as Manifest)
    : null;
  const extraBooks = (existingCatalog?.books ?? []).filter((book) => book.work !== "tanakh" && book.work !== "nt");
  const extraWorks = (existingManifest?.works ?? []).filter((work) => work.slug !== "tanakh" && work.slug !== "nt");
  catalogBooks.push(...extraBooks);
  works.push(...extraWorks);
  const generatedAt = new Date().toISOString();
  const manifest: Manifest = { generatedAt, works };
  const catalog: TextCatalog = { generatedAt, books: catalogBooks, ...(existingCatalog?.works ? { works: existingCatalog.works } : {}) };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(path.join(OUT, "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`);
  console.log(`Wrote ${path.relative(ROOT, path.join(OUT, "manifest.json"))}`);
  for (const book of catalogBooks) {
    console.log(`  ${book.osis}\t${book.verses}\tchapters ${book.chapters.length}`);
  }
  return manifest;
}

function shouldImport(): boolean {
  if (process.argv.includes("--books") || process.argv.includes("--refresh")) return true;
  // `--load` by itself upserts the committed files and does not re-download.
  return !process.argv.includes("--load");
}

async function importSelected(): Promise<Manifest> {
  const books = selectedBooks();
  const imported: BookFile[] = [];
  const failed: string[] = [];
  let cursor = 0;

  async function worker() {
    while (cursor < books.length) {
      const book = books[cursor];
      cursor += 1;
      try {
        imported.push(book.morphhb ? await importTanakh(book) : await importNt(book));
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`${book.osis} failed: ${message}`);
        failed.push(book.osis);
      }
    }
  }

  const workers = Math.min(3, books.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  imported.sort((a, b) => a.sortOrder - b.sortOrder || a.osis.localeCompare(b.osis));
  // Tanakh and NT both start sortOrder at 1. Keep catalog order: Tanakh, then NT.
  const order = new Map(books.map((book, index) => [book.osis, index]));
  imported.sort((a, b) => (order.get(a.osis) ?? 0) - (order.get(b.osis) ?? 0));

  if (imported.length === 0) {
    throw new Error(`No books imported. Failed: ${failed.join(", ")}`);
  }
  const manifest = writeOutputs(imported);
  if (failed.length > 0) {
    throw new Error(`Imported ${imported.length}; failed: ${failed.join(", ")}`);
  }
  return manifest;
}

function readManifest(): Manifest {
  const file = path.join(OUT, "manifest.json");
  if (!existsSync(file)) {
    throw new Error("data/texts/manifest.json is missing. Run npm run import:texts -- --books all first.");
  }
  return JSON.parse(readFileSync(file, "utf8")) as Manifest;
}

async function main() {
  if (shouldImport()) {
    await importSelected();
  }

  writeFileSync(
    path.join(OUT, "NOTICE.md"),
    [
      "# Text attributions",
      "",
      HEBREW_ATTRIBUTION,
      "",
      JPS_ATTRIBUTION,
      "",
      GREEK_ATTRIBUTION,
      "",
      WEB_ATTRIBUTION,
      "",
      "Nestle 1904 was compared with the print sample and was not imported.",
      "It is public domain, but its orthography (Δαυείδ, Ἰωσείας, Ὀζείας) does",
      "not match that sample. SBLGNT does, except for a few spellings such as",
      "Φαρές where the sample prints Φάρες. See docs/ARCHITECTURE.md.",
      "",
      "Word-study morphology and glosses are credited in docs/ATTRIBUTION.md.",
      "",
      ...(existsSync(path.join(OUT, "NOTICE.md"))
        ? readFileSync(path.join(OUT, "NOTICE.md"), "utf8")
            .split("Word-study morphology and glosses are credited in docs/ATTRIBUTION.md.")[1]
            ?.trim()
            .split(/\n{2,}/)
            .filter(Boolean) ?? []
        : []),
      "",
    ].join("\n"),
  );
  console.log(`Wrote ${path.relative(ROOT, path.join(OUT, "manifest.json"))}`);

  if (process.argv.includes("--load")) {
    readEnvFile();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error(
        "SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL are required for --load",
      );
    }
    await loadManifest(url, key, readManifest(), OUT);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
