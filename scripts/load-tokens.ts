/**
 * Load word-study tokens into verse_tokens.
 *
 *   npm run load:tokens -- --dry-run
 *   npm run load:tokens -- --dry-run --books Gen,Matt
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run load:tokens
 *
 * Dry-run prints row counts and does not connect to Supabase.
 * The real run upserts in batches. It does not download a second copy of the
 * lexicons when they can be read from git history at d6a76a5.
 *
 * Gloss text keeps the spaces that sit against inline Strong's <def> tags.
 * Rows loaded before that fix stored words run together (thefirst, tocreate).
 * The reader repairs those at display time. Run this script again to store
 * the spaced glosses. A few entries whose glued form is also an English word
 * (apart for "a part") are corrected only by that reload.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { tokenHasEntry, type LexiconToken } from "../lib/lexicon-types";
import { NT_BOOKS, TANAKH_BOOKS, booksByOsis, type BookSpec } from "./catalog";
import { parseDodsonXml, parseHebrewStrongXml, type GreekLexicon, type HebrewLexicon } from "./lexicon-sources";
import { parseOshbReadings } from "./parse-sources";
import { parseMorphgntLines, tokensFromGreek, tokensFromHebrew, type TokenBuild } from "./token-draft";
import type { BookFile } from "./text-types";

const ROOT = process.cwd();
const CACHE = path.join(ROOT, "data", "cache");
const TEXTS = path.join(ROOT, "data", "texts");
const BATCH = 200;
const DODSON_URL = "https://raw.githubusercontent.com/biblicalhumanities/Dodson-Greek-Lexicon/master/dodson.xml";

const MORPHGNT_FILE: Record<string, string> = {
  Matt: "61-Mt-morphgnt.txt",
  Mark: "62-Mk-morphgnt.txt",
  Luke: "63-Lk-morphgnt.txt",
  John: "64-Jn-morphgnt.txt",
  Acts: "65-Ac-morphgnt.txt",
  Rom: "66-Ro-morphgnt.txt",
  "1Cor": "67-1Co-morphgnt.txt",
  "2Cor": "68-2Co-morphgnt.txt",
  Gal: "69-Ga-morphgnt.txt",
  Eph: "70-Eph-morphgnt.txt",
  Phil: "71-Php-morphgnt.txt",
  Col: "72-Col-morphgnt.txt",
  "1Thess": "73-1Th-morphgnt.txt",
  "2Thess": "74-2Th-morphgnt.txt",
  "1Tim": "75-1Ti-morphgnt.txt",
  "2Tim": "76-2Ti-morphgnt.txt",
  Titus: "77-Tit-morphgnt.txt",
  Phlm: "78-Phm-morphgnt.txt",
  Heb: "79-Heb-morphgnt.txt",
  Jas: "80-Jas-morphgnt.txt",
  "1Pet": "81-1Pe-morphgnt.txt",
  "2Pet": "82-2Pe-morphgnt.txt",
  "1John": "83-1Jn-morphgnt.txt",
  "2John": "84-2Jn-morphgnt.txt",
  "3John": "85-3Jn-morphgnt.txt",
  Jude: "86-Jud-morphgnt.txt",
  Rev: "87-Re-morphgnt.txt",
};

type Counts = {
  tokens: number;
  hebrew: number;
  greek: number;
  lemma: number;
  root: number;
  gloss: number;
  morph: number;
  surfaceOnly: number;
  verses: number;
  exact: number;
  aligned: number;
  partial: number;
};

type TokenRow = LexiconToken & { osisId: string };

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

function selectedBooks(): BookSpec[] {
  const raw = argValue("--books") ?? "all";
  if (raw === "all") return [...TANAKH_BOOKS, ...NT_BOOKS];
  return booksByOsis(raw.split(",").map((code) => code.trim()).filter(Boolean));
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

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function cached(url: string, file: string): Promise<string> {
  if (existsSync(file)) return readFileSync(file, "utf8");
  let last = "request failed";
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": "DrashX token import" },
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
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

function fromGit(spec: string, file: string): string {
  if (existsSync(file)) return readFileSync(file, "utf8");
  const data = execFileSync("git", ["show", spec], { maxBuffer: 32 * 1024 * 1024 });
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, data);
  return data.toString("utf8");
}

async function pool<T>(items: T[], limit: number, run: (item: T) => Promise<void>) {
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const item = items[cursor];
      cursor += 1;
      await run(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
}

function readBook(book: BookSpec): BookFile {
  const work = book.morphhb ? "tanakh" : "nt";
  return JSON.parse(readFileSync(path.join(TEXTS, work, `${book.slug}.json`), "utf8")) as BookFile;
}

function emptyCounts(): Counts {
  return {
    tokens: 0,
    hebrew: 0,
    greek: 0,
    lemma: 0,
    root: 0,
    gloss: 0,
    morph: 0,
    surfaceOnly: 0,
    verses: 0,
    exact: 0,
    aligned: 0,
    partial: 0,
  };
}

function addBuild(counts: Counts, build: TokenBuild, language: "hebrew" | "greek") {
  if (build.tokens.length === 0) return;
  counts.verses += 1;
  if (build.exact) counts.exact += 1;
  if (build.aligned) counts.aligned += 1;
  else counts.partial += 1;
  for (const token of build.tokens) {
    counts.tokens += 1;
    counts[language] += 1;
    if (token.lemma) counts.lemma += 1;
    if (token.root) counts.root += 1;
    if (token.gloss) counts.gloss += 1;
    if (token.morphCode) counts.morph += 1;
    if (!tokenHasEntry(token)) counts.surfaceOnly += 1;
  }
}

function printReport(counts: Counts, examples: string[], dryRun: boolean) {
  console.log(dryRun ? "Word study tokens (dry run, nothing written)" : "Word study tokens");
  console.log(`books: ${argValue("--books") ?? "all"}`);
  console.log(`verses: ${counts.verses}`);
  console.log(`tokens: ${counts.tokens}`);
  console.log(`  hebrew: ${counts.hebrew}`);
  console.log(`  greek: ${counts.greek}`);
  console.log(`with lemma: ${counts.lemma}`);
  console.log(`with root: ${counts.root}`);
  console.log(`with gloss: ${counts.gloss}`);
  console.log(`with morph: ${counts.morph}`);
  console.log(`surface only: ${counts.surfaceOnly}`);
  console.log(`verses exact: ${counts.exact}`);
  console.log(`verses aligned: ${counts.aligned}`);
  console.log(`verses partial: ${counts.partial}`);
  if (examples.length > 0) {
    console.log("partial examples:");
    for (const example of examples) console.log(`  ${example}`);
  }
}

async function loadVerseIds(supabase: SupabaseClient): Promise<Map<string, number>> {
  const ids = new Map<string, number>();
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from("verses").select("id, osis_id").range(from, from + page - 1);
    if (error) throw new Error(`verses: ${error.message}`);
    if (!data || data.length === 0) break;
    for (const row of data) ids.set(String(row.osis_id), Number(row.id));
    if (data.length < page) break;
  }
  return ids;
}

async function upsertTokens(supabase: SupabaseClient, rows: TokenRow[], ids: Map<string, number>) {
  const payload = rows.map((row) => {
    const verseId = ids.get(row.osisId);
    if (verseId == null) throw new Error(`No verse id for ${row.osisId}`);
    return {
      verse_id: verseId,
      position: row.position,
      surface: row.surface,
      lemma: row.lemma,
      root: row.root,
      prefixes: row.prefixes,
      suffixes: row.suffixes,
      part_of_speech: row.partOfSpeech,
      gender: row.gender,
      number: row.number,
      person: row.person,
      tense_or_stem: row.tenseOrStem,
      gloss: row.gloss,
      lexicon_id: row.lexiconId,
      morph_code: row.morphCode,
    };
  });
  for (let index = 0; index < payload.length; index += BATCH) {
    const batch = payload.slice(index, index + BATCH);
    const { error } = await supabase.from("verse_tokens").upsert(batch, { onConflict: "verse_id,position" });
    if (error) throw new Error(`verse_tokens: ${error.message}`);
  }
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const books = selectedBooks();
  console.log(`Preparing sources for ${books.length} books…`);

  await pool(books, 4, async (book) => {
    if (book.morphhb) {
      await cached(
        `https://raw.githubusercontent.com/openscriptures/morphhb/master/wlc/${book.morphhb}.xml`,
        path.join(CACHE, "morphhb", `${book.morphhb}.xml`),
      );
    }
    const morphFile = MORPHGNT_FILE[book.osis];
    if (morphFile) {
      await cached(
        `https://raw.githubusercontent.com/morphgnt/sblgnt/master/${morphFile}`,
        path.join(CACHE, "morphgnt", morphFile),
      );
    }
  });

  const hebrewLexicon: HebrewLexicon = parseHebrewStrongXml(
    fromGit("d6a76a5:lexicon.xml", path.join(CACHE, "lexicon", "lexicon.xml")),
  );
  const greekLexicon: GreekLexicon = parseDodsonXml(await cached(DODSON_URL, path.join(CACHE, "lexicon", "dodson.xml")));
  if (hebrewLexicon.size < 1000) throw new Error(`Hebrew lexicon has ${hebrewLexicon.size} entries`);

  let supabase: SupabaseClient | null = null;
  let verseIds = new Map<string, number>();
  if (!dryRun) {
    readEnvFile();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY and NEXT_PUBLIC_SUPABASE_URL are required");
    }
    supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    verseIds = await loadVerseIds(supabase);
    if (verseIds.size === 0) {
      throw new Error("Supabase has no verses. Run npm run import:texts -- --load first.");
    }
  }

  const counts = emptyCounts();
  const examples: string[] = [];

  for (const book of books) {
    const file = readBook(book);
    if (!dryRun) {
      const missing = file.verses.find((verse) => verse.original.trim() && !verseIds.has(verse.osisId));
      if (missing) {
        throw new Error(
          `${missing.osisId} is not in Supabase. Run npm run import:texts -- --load before load:tokens.`,
        );
      }
    }

    const rows: TokenRow[] = [];
    if (book.morphhb) {
      const readings = parseOshbReadings(
        readFileSync(path.join(CACHE, "morphhb", `${book.morphhb}.xml`), "utf8"),
        book.osis,
      );
      for (const verse of file.verses) {
        if (!verse.original.trim()) continue;
        const words = readings.get(`${verse.chapter}.${verse.number}`) ?? [];
        const build = tokensFromHebrew(verse.original, words, hebrewLexicon);
        addBuild(counts, build, "hebrew");
        if (!build.aligned && examples.length < 12) {
          examples.push(`${verse.osisId} stored ${build.tokens.length} source ${words.length}`);
        }
        for (const token of build.tokens) rows.push({ ...token, osisId: verse.osisId });
      }
    } else {
      const morphFile = MORPHGNT_FILE[book.osis];
      if (!morphFile) throw new Error(`No MorphGNT file for ${book.osis}`);
      const morph = parseMorphgntLines(readFileSync(path.join(CACHE, "morphgnt", morphFile), "utf8"));
      for (const verse of file.verses) {
        if (!verse.original.trim()) continue;
        const source = morph.get(`${verse.chapter}.${verse.number}`) ?? [];
        const build = tokensFromGreek(verse.original, source, greekLexicon);
        addBuild(counts, build, "greek");
        if (!build.aligned && examples.length < 12) {
          examples.push(`${verse.osisId} stored ${build.tokens.length} source ${source.length}`);
        }
        for (const token of build.tokens) rows.push({ ...token, osisId: verse.osisId });
      }
    }

    if (supabase) {
      await upsertTokens(supabase, rows, verseIds);
      console.log(`Loaded ${book.title}: ${rows.length} tokens`);
    } else {
      console.log(`${book.title}: ${rows.length} tokens`);
    }
  }

  printReport(counts, examples, dryRun);
  if (!dryRun) console.log(`upserted ${counts.tokens} tokens`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
