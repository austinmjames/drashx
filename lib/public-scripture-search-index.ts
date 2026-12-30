import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { publicBooks, publicSearchVerseAtOrdinal, searchPublicVersePage } from "@/lib/scripture";
import { canSearchScripture, normalizeScriptureQuery, scripturePageSize, scriptureSearchLanguage, type ScriptureSearchFilter } from "@/lib/scripture-search";

/** Server-only, generated from the same immutable bundled public texts, never from a query or project. */
export const englishSearchIndexPath = "server-data/scripture-search-en-v1.json.gz";
const catalogPath = "data/texts/catalog.json";
const maxCompressed = 10 * 1024 * 1024;
const maxDecoded = 40 * 1024 * 1024;
type Index = readonly (readonly [string, readonly string[]])[];
type SearchPage = ReturnType<typeof searchPublicVersePage>;

export function decodeEnglishSearchIndex(value: unknown, catalogSha256: string, commit: string | null): Index | null {
  if (!value || typeof value !== "object") return null;
  const data = value as {version?: unknown;catalogSha256?: unknown;commit?: unknown;rows?:unknown};
  const books = publicBooks();
  if (data.version !== 1 || data.catalogSha256 !== catalogSha256 || data.commit !== commit ||
      !Array.isArray(data.rows) || data.rows.length !== books.length) return null;
  for (let i = 0; i < books.length; i++) {
    const row = data.rows[i];
    if (!Array.isArray(row) || row.length !== 2 || row[0] !== books[i].slug ||
        !Array.isArray(row[1]) || row[1].length !== books[i].verses ||
        !row[1].every((entry: unknown) => typeof entry === "string")) return null;
  }
  return data.rows as Index;
}

let cached: Index | null | undefined;
function loadIndex(): Index | null {
  if (cached !== undefined) return cached;
  // If a direct next build omits generation, or a local dev file is stale, use the original path.
  if (process.env.NODE_ENV !== "production") return null;
  try {
    const bytes = readFileSync(path.join(process.cwd(), englishSearchIndexPath));
    if (bytes.length > maxCompressed) return cached = null;
    const value: unknown = JSON.parse(gunzipSync(bytes, {maxOutputLength:maxDecoded}).toString("utf8"));
    const catalogSha256 = createHash("sha256").update(readFileSync(path.join(process.cwd(),catalogPath))).digest("hex");
    return cached = decodeEnglishSearchIndex(value,catalogSha256,process.env.VERCEL_GIT_COMMIT_SHA ?? null);
  } catch {
    // Missing, corrupt or wrong-build artifact must never break ordinary search.
    return cached = null;
  }
}

export function searchIndexedEnglishPage(query: string, filter: ScriptureSearchFilter, index: Index): SearchPage | null {
  if (filter.corpus !== "all" || filter.book || !canSearchScripture(query) || scriptureSearchLanguage(query) !== "en") return null;
  const needle = normalizeScriptureQuery(query), books = publicBooks();
  const start = (filter.page - 1) * scripturePageSize;
  const results: SearchPage["results"] = [];
  let total = 0;
  for (let i = 0; i < index.length; i++) {
    const book = books[i];
    const [slug, normalized] = index[i];
    if (slug !== book?.slug || normalized.length !== book.verses) return null;
    for (let ordinal = 0; ordinal < normalized.length; ordinal++) {
      if (!normalized[ordinal].includes(needle)) continue;
      if (total >= start && results.length < scripturePageSize) {
        const verse = publicSearchVerseAtOrdinal(book, ordinal);
        // Return the source verse, never normalized text. If a source changed unexpectedly,
        // fall back to the exact existing search rather than return a wrong reference.
        if (!verse || normalizeScriptureQuery(`${verse.original} ${verse.translation}`.trim()) !== normalized[ordinal]) return null;
        results.push({book:slug,chapter:verse.chapter,verse:verse.number,title:book.title,detail:verse.translation || verse.original});
      }
      total++;
    }
  }
  return {results,total,page:filter.page};
}

/** Only accelerate the measured expensive lane. Scoped and original-language searches use the existing matcher. */
export function searchPublicVersePageWithIndex(query: string, filter: ScriptureSearchFilter): SearchPage {
  if (filter.corpus === "all" && !filter.book && canSearchScripture(query) && scriptureSearchLanguage(query) === "en") {
    const index = loadIndex();
    if (index) {
      try {
        const page = searchIndexedEnglishPage(query,filter,index);
        if (page) return page;
      } catch {
        // A malformed local source or index must not suppress fallback behavior.
      }
      cached = null;
    }
  }
  return searchPublicVersePage(query,filter);
}
