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
import type { BookFile, Manifest, VerseRecord, WorkManifest } from "./text-types";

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

async function cached(url: string, file: string): Promise<string> {
  if (existsSync(file) && !process.argv.includes("--refresh")) {
    return readFileSync(file, "utf8");
  }
  const response = await fetch(url, {
    headers: { "user-agent": "DrashX text import (phase 1)" },
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  const body = await response.text();
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
  return body;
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
  const verses = mergeVerses(book.osis, hebrew, sefariaMap(sefariaChapters(payload.text)));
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

async function main() {
  const books = selectedBooks();
  const tanakhFiles: string[] = [];
  const ntFiles: string[] = [];

  for (const book of books) {
    const imported = book.morphhb ? await importTanakh(book) : await importNt(book);
    const relative = book.morphhb
      ? path.join("tanakh", `${book.slug}.json`)
      : path.join("nt", `${book.slug}.json`);
    const target = path.join(OUT, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, `${JSON.stringify(imported, null, 2)}\n`);
    if (book.morphhb) tanakhFiles.push(relative);
    else ntFiles.push(relative);
  }

  const works = [];
  if (tanakhFiles.length) works.push(workManifest("tanakh", tanakhFiles));
  if (ntFiles.length) works.push(workManifest("nt", ntFiles));
  const manifest: Manifest = { generatedAt: new Date().toISOString(), works };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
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
    await loadManifest(url, key, manifest, OUT);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
