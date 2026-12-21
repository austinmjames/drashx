import { ALL_BOOKS } from "@/scripts/catalog";

export type ExchangeVerse = { book: string; chapter: number; verse: number; text: string };
export type ExchangeDocument = { format: "usfm" | "usx"; verses: ExchangeVerse[] };

const USFM_BY_OSIS: Record<string, string> = {
  Gen: "GEN", Exod: "EXO", Lev: "LEV", Num: "NUM", Deut: "DEU", Josh: "JOS", Judg: "JDG",
  "1Sam": "1SA", "2Sam": "2SA", "1Kgs": "1KI", "2Kgs": "2KI", Isa: "ISA", Jer: "JER", Ezek: "EZK",
  Hos: "HOS", Joel: "JOL", Amos: "AMO", Obad: "OBA", Jonah: "JON", Mic: "MIC", Nah: "NAM", Hab: "HAB",
  Zeph: "ZEP", Hag: "HAG", Zech: "ZEC", Mal: "MAL", Ps: "PSA", Prov: "PRO", Job: "JOB", Song: "SNG",
  Ruth: "RUT", Lam: "LAM", Eccl: "ECC", Esth: "EST", Dan: "DAN", Ezra: "EZR", Neh: "NEH",
  "1Chr": "1CH", "2Chr": "2CH", Matt: "MAT", Mark: "MRK", Luke: "LUK", John: "JHN", Acts: "ACT",
  Rom: "ROM", "1Cor": "1CO", "2Cor": "2CO", Gal: "GAL", Eph: "EPH", Phil: "PHP", Col: "COL",
  "1Thess": "1TH", "2Thess": "2TH", "1Tim": "1TI", "2Tim": "2TI", Titus: "TIT", Phlm: "PHM",
  Heb: "HEB", Jas: "JAS", "1Pet": "1PE", "2Pet": "2PE", "1John": "1JN", "2John": "2JN",
  "3John": "3JN", Jude: "JUD", Rev: "REV",
};

const OSIS_BY_USFM = new Map(Object.entries(USFM_BY_OSIS).map(([osis, code]) => [code, osis]));
const BOOK_BY_OSIS = new Map(ALL_BOOKS.map((book) => [book.osis, book]));

const TEXT_MARKERS = new Set(["p", "m", "q", "q1", "q2", "q3", "b", "nb", "pi", "pc", "pr", "cls", "li", "li1", "li2"]);
const SKIP_MARKERS = new Set(["id", "ide", "h", "toc1", "toc2", "toc3", "mt", "mt1", "mt2", "mt3", "s", "s1", "s2", "r", "d", "sp", "cl", "cp", "rem"]);

export function usfmCodeForOsis(osis: string): string | null {
  return USFM_BY_OSIS[osis] ?? null;
}

export function bookForUsfmCode(code: string) {
  const osis = OSIS_BY_USFM.get(code.trim().toUpperCase());
  return osis ? BOOK_BY_OSIS.get(osis) ?? null : null;
}

function verseKey(verse: ExchangeVerse) {
  return `${verse.book}:${verse.chapter}:${verse.verse}`;
}

function pushVerse(verses: ExchangeVerse[], seen: Set<string>, verse: ExchangeVerse) {
  const text = verse.text.replace(/\s+/g, " ").trim();
  if (!text) throw new Error(`Verse ${verse.book} ${verse.chapter}:${verse.verse} is empty.`);
  const key = verseKey(verse);
  if (seen.has(key)) throw new Error(`Duplicate verse ${verse.book} ${verse.chapter}:${verse.verse}.`);
  seen.add(key);
  verses.push({ ...verse, text });
}

export function parseUsfm(source: string): ExchangeDocument {
  const verses: ExchangeVerse[] = [];
  const seen = new Set<string>();
  let book = "";
  let chapter = 0;
  let current: ExchangeVerse | null = null;
  const flush = () => {
    if (!current) return;
    pushVerse(verses, seen, current);
    current = null;
  };
  const tokens = source.replace(/^\uFEFF/, "").split(/(\\[a-z0-9]+\*?)/i);
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token) continue;
    if (!token.startsWith("\\")) {
      if (current) current.text += token;
      continue;
    }
    const marker = token.slice(1).replace(/\*$/, "").toLowerCase();
    const rest = tokens[index + 1] && !tokens[index + 1].startsWith("\\") ? tokens[++index] : "";
    if (marker === "id") {
      flush();
      const code = rest.trim().split(/\s+/)[0] ?? "";
      const found = bookForUsfmCode(code);
      if (!found) throw new Error(`Unknown book code ${code || "(missing)"}.`);
      book = found.slug;
      chapter = 0;
      continue;
    }
    if (marker === "c") {
      flush();
      chapter = Number(rest.trim().split(/\s+/)[0]);
      if (!book || !Number.isSafeInteger(chapter) || chapter < 1) throw new Error("A chapter marker needs a book and a chapter number.");
      continue;
    }
    if (marker === "v") {
      flush();
      const match = rest.trim().match(/^(\d+)(?:\s+([\s\S]*))?$/);
      if (!book || !chapter || !match) throw new Error("A verse marker needs a book, chapter, and verse number.");
      current = { book, chapter, verse: Number(match[1]), text: match[2] ?? "" };
      continue;
    }
    if (TEXT_MARKERS.has(marker)) {
      if (current) current.text += ` ${rest}`;
      continue;
    }
    if (SKIP_MARKERS.has(marker)) continue;
    throw new Error(`Unsupported USFM marker \\${marker}.`);
  }
  flush();
  if (!verses.length) throw new Error("No verses were found.");
  return { format: "usfm", verses };
}

function decodeXml(text: string) {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

export function parseUsx(source: string): ExchangeDocument {
  const bookTag = source.match(/<book\b[^>]*\bcode="([^"]+)"/i);
  const found = bookForUsfmCode(bookTag?.[1] ?? "");
  if (!found) throw new Error(`Unknown book code ${bookTag?.[1] || "(missing)"}.`);
  const verses: ExchangeVerse[] = [];
  const seen = new Set<string>();
  let chapter = 0;
  let current: ExchangeVerse | null = null;
  const flush = () => {
    if (!current) return;
    pushVerse(verses, seen, current);
    current = null;
  };
  const tokens = source.match(/<[^>]+>|[^<]+/g) ?? [];
  for (const token of tokens) {
    if (!token.startsWith("<")) {
      if (current) current.text += decodeXml(token);
      continue;
    }
    const chapterMatch = token.match(/^<chapter\b[^>]*\bnumber="(\d+)"/i);
    if (chapterMatch) {
      flush();
      chapter = Number(chapterMatch[1]);
      if (!Number.isSafeInteger(chapter) || chapter < 1) throw new Error("A chapter needs a chapter number.");
      continue;
    }
    const verseMatch = token.match(/^<verse\b[^>]*\bnumber="(\d+)"/i);
    if (verseMatch) {
      flush();
      const verse = Number(verseMatch[1]);
      if (!chapter || !Number.isSafeInteger(verse) || verse < 1) throw new Error("A verse needs a chapter and a verse number.");
      current = { book: found.slug, chapter, verse, text: "" };
    }
  }
  flush();
  if (!verses.length) throw new Error("No verses were found.");
  return { format: "usx", verses };
}

export function parseExchange(source: string, filename: string): ExchangeDocument {
  const name = filename.toLowerCase();
  if (name.endsWith(".usx") || source.trimStart().startsWith("<")) return parseUsx(source);
  return parseUsfm(source);
}

export function exportUsfm(bookTitle: string, osis: string, verses: ExchangeVerse[]): string {
  const code = usfmCodeForOsis(osis);
  if (!code) throw new Error("This book has no USFM code.");
  const lines = [`\\id ${code} ${bookTitle}`];
  let chapter = 0;
  for (const verse of verses) {
    if (verse.chapter !== chapter) {
      chapter = verse.chapter;
      lines.push(`\\c ${chapter}`, "\\p");
    }
    lines.push(`\\v ${verse.verse} ${verse.text.replace(/\s+/g, " ").trim()}`);
  }
  return `${lines.join("\n")}\n`;
}

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function exportUsx(bookTitle: string, osis: string, verses: ExchangeVerse[]): string {
  const code = usfmCodeForOsis(osis);
  if (!code) throw new Error("This book has no USFM code.");
  const parts = [`<?xml version="1.0" encoding="utf-8"?>`, `<usx version="3.0">`, `  <book code="${code}" style="id">${escapeXml(bookTitle)}</book>`];
  let chapter = 0;
  for (const verse of verses) {
    if (verse.chapter !== chapter) {
      if (chapter) parts.push("  </para>");
      chapter = verse.chapter;
      parts.push(`  <chapter number="${chapter}" style="c" sid="${code} ${chapter}"/>`, `  <para style="p">`);
    }
    parts.push(`    <verse number="${verse.verse}" style="v" sid="${code} ${chapter}:${verse.verse}"/>${escapeXml(verse.text.replace(/\s+/g, " ").trim())}`);
  }
  if (chapter) parts.push("  </para>");
  parts.push("</usx>", "");
  return parts.join("\n");
}
