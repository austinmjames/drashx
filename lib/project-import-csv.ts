import { canonicalVerseAddresses, type VerseAddress, type VerseNumbering } from "./verse-numbering";

/** V1 is a read-only validation contract. No project writes occur here. */
export const PROJECT_IMPORT_VERSION = 1;
export const PROJECT_IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const PROJECT_IMPORT_MAX_ROWS = 10_000;
export const PROJECT_IMPORT_MAX_COMMIT_ROWS = 1_000;
export const PROJECT_IMPORT_COLUMNS = {
  commentary: ["book_osis", "chapter", "verse", "end_verse", "title", "commentary", "kind", "sort_order", "source_id"],
  translation: ["book_osis", "chapter", "verse", "translation", "language", "source_id"],
} as const;
export type ProjectImportKind = keyof typeof PROJECT_IMPORT_COLUMNS;
export type ImportVerse = VerseAddress & { book: string; id: number };
type Common = { line: number; verse: ImportVerse; sourceId: string | null; sourceReference?:string };
export type ImportRow = (Common & { kind: "commentary"; end: ImportVerse | null; title: string; body: string; style: "lemma" | "note" | "callout"; sortOrder: number | null }) |
  (Common & { kind: "translation"; body: string; language: "en" });
export type ImportError = { line: number; code: string; message: string };
export type ImportPreview = { rows: ImportRow[]; errors: ImportError[]; totalRows: number };

class CsvError extends Error {
  constructor(readonly line: number, message: string) { super(message); }
}

/** Strict CSV: UTF-8, optional BOM, CRLF/LF/CR, RFC-style quoted fields. */
function parseCsv(bytes: Uint8Array): { line: number; fields: string[] }[] {
  if (!bytes.byteLength || bytes.byteLength > PROJECT_IMPORT_MAX_BYTES) throw new CsvError(1, "Choose a nonempty CSV up to 2 MiB.");
  let input: string;
  try { input = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { throw new CsvError(1, "Save the file as UTF-8 CSV."); }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(input)) throw new CsvError(1, "CSV contains an unsupported control character.");
  const records: { line: number; fields: string[] }[] = [];
  let fields: string[] = [], field = "", line = 1, recordLine = 1;
  let mode: "start" | "plain" | "quoted" | "closed" = "start";
  const finishField = () => { fields.push(field); field = ""; mode = "start"; if (fields.length > 9) throw new CsvError(recordLine, "Too many columns."); };
  const finishRecord = () => {
    finishField();
    records.push({ line: recordLine, fields }); fields = [];
    if (records.length > PROJECT_IMPORT_MAX_ROWS + 1) throw new CsvError(recordLine, "At most 10,000 data rows per file.");
  };
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (mode === "quoted") {
      if (ch === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else mode = "closed";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && input[i + 1] === "\n") i++;
        field += "\n"; line++;
      } else field += ch;
    } else if (ch === ",") finishField();
    else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      finishRecord(); line++; recordLine = line;
    } else if (ch === '"' && mode === "start") mode = "quoted";
    else if (ch === '"' || mode === "closed") throw new CsvError(line, "Invalid quotation. Quote the whole field and double embedded quotation marks.");
    else { field += ch; mode = "plain"; }
  }
  if (mode === "quoted") throw new CsvError(recordLine, "Unclosed quoted field.");
  if (mode !== "start" || fields.length || field) finishRecord();
  return records;
}

const positive = (s: string) => /^[1-9]\d{0,8}$/.test(s) ? Number(s) : null;
const validOrder = (s: string) => /^(?:0|[1-9]\d{0,8})$/.test(s) ? Number(s) : null;
const safeSourceId = (value: string) => /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value);
const addressKey = (book: string, chapter: number, verse: number) => `${book}.${chapter}.${verse}`;

/** Bounded canonical chapter query for the server, never an authorization grant.
 * The full validator still checks every row and intermediate verse. */
export function requestedImportChapters(bytes:Uint8Array,kind:ProjectImportKind,numbering:VerseNumbering):{book:string;chapter:number}[]{
 let records:ReturnType<typeof parseCsv>;
 try{records=parseCsv(bytes);}catch{return [];}
 const columns=PROJECT_IMPORT_COLUMNS[kind];
 if(!columns||!records.length||records[0].fields.length!==columns.length||!columns.every((column,i)=>records[0].fields[i]===column))return [];
 const chapters=new Map<string,{book:string;chapter:number}>();
 for(const record of records.slice(1)){
  const f=record.fields;if(f.length!==columns.length)continue;
  const book=f[0].trim(),chapter=positive(f[1].trim()),verse=positive(f[2].trim());
  if(!chapter||!verse||!/^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$/.test(book))continue;
  // The exact destination(s) govern the chapter query. Ranges are later proven
  // contiguous inside a single canonical chapter by previewProjectImport.
  for(const target of canonicalVerseAddresses(numbering,book,{chapter,verse})){
   chapters.set(book+"."+target.chapter,{book,chapter:target.chapter});
  }
  if(kind==="commentary"){
   const end=positive(f[3].trim());if(end)for(const target of canonicalVerseAddresses(numbering,book,{chapter,verse:end}))chapters.set(book+"."+target.chapter,{book,chapter:target.chapter});
  }
 }
 return [...chapters.values()];
}

/** The supplied catalog contains ONLY real canonical verses allowed in the selected project. */
export function previewProjectImport(bytes: Uint8Array, kind: ProjectImportKind, numbering: VerseNumbering, catalog: readonly ImportVerse[]): ImportPreview {
  const error = (line: number, code: string, message: string): ImportError => ({ line, code, message });
  let records: ReturnType<typeof parseCsv>;
  try { records = parseCsv(bytes); }
  catch (cause) { const e = cause as CsvError; return { rows: [], errors: [error(e.line ?? 1, "csv", e.message)], totalRows: 0 }; }
  const columns = PROJECT_IMPORT_COLUMNS[kind];
  if (!columns || !records.length || records[0].fields.length !== columns.length || !columns.every((c, i) => records[0].fields[i] === c)) {
    return { rows: [], errors: [error(1, "header", "Use the exact header from the matching version 1 template.")], totalRows: Math.max(0, records.length - 1) };
  }
  const byAddress = new Map<string, ImportVerse|null>();
  for (const v of catalog) {
    if (!Number.isSafeInteger(v.id) || v.id < 1 || !Number.isSafeInteger(v.chapter) || v.chapter < 1 || !Number.isSafeInteger(v.verse) || v.verse < 1) continue;
    const key = addressKey(v.book, v.chapter, v.verse);
    byAddress.set(key,byAddress.has(key)?null:v);
  }
  const resolve = (book: string, chapter: number, verse: number) => {
    const destinations = canonicalVerseAddresses(numbering, book, { chapter, verse });
    if (destinations.length !== 1) return null;
    return byAddress.get(addressKey(book, destinations[0].chapter, destinations[0].verse)) ?? null;
  };
  const rows: ImportRow[] = [], errors: ImportError[] = [], seen = new Set<string>(), translations = new Set<number>();
  for (const { line, fields: f } of records.slice(1)) {
    const reject = (code: string, message: string) => errors.push(error(line, code, message));
    if (f.length !== columns.length) { reject("columns", "Row does not have the template's expected number of columns."); continue; }
    const book = f[0].trim(), chapter = positive(f[1].trim()), verseNumber = positive(f[2].trim());
    if (!chapter || !verseNumber || !/^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$/.test(book)) { reject("reference", "Enter an exact book OSIS code and positive chapter/verse numbers."); continue; }
    const verse = resolve(book, chapter, verseNumber);
    if (!verse) { reject("reference", "Verse is absent, ambiguous, or outside this project's allowed books."); continue; }
    const id = f.at(-1)!.trim() || null;
    if (id && !safeSourceId(id)) { reject("source_id", "Source ID must be 1–128 ASCII letters, digits, dots, colons, underscores or hyphens and start with a letter or digit."); continue; }
    if (id && seen.has(id)) { reject("duplicate_source", "Source ID is repeated in this file."); continue; }
    if (kind === "translation") {
      const body = f[3], language = f[4].trim() || "en";
      if (language !== "en") { reject("language", "This template currently accepts project English only (en)."); continue; }
      if (!body.trim() || body.length > 20_000 || /\{\{fn:\d+\}\}/u.test(body)) { reject("body", "Provide 1–20,000 characters of plain text without unresolved footnote markers."); continue; }
      if (translations.has(verse.id)) { reject("duplicate_verse", "Multiple translation rows resolve to the same verse."); continue; }
      translations.add(verse.id);
      rows.push({ line, verse, sourceId: id, sourceReference:`${book} ${chapter}:${verseNumber}`,kind, body, language });
    } else {
      const body = f[5], title = f[4].trim(), style = f[6].trim() || "lemma", endInput = f[3].trim(), order = f[7].trim();
      if (!body.trim() || body.length > 20_000 || /\{\{fn:\d+\}\}/u.test(body) || title.length > 200) { reject("body", "Provide 1–20,000 characters of plain text and a title of at most 200, without unresolved footnote markers."); continue; }
      if (style !== "lemma" && style !== "note" && style !== "callout" || style === "callout" && !title.trim()) { reject("style", "Use lemma, note, or callout; callout requires a title."); continue; }
      const endNumber = endInput ? positive(endInput) : null;
      const end = endNumber ? resolve(book, chapter, endNumber) : null;
      if (endInput && (!end || !endNumber || endNumber <= verseNumber || end.chapter !== verse.chapter || end.verse <= verse.verse)) { reject("range", "Ending verse must resolve unambiguously to a later canonical verse in the same chapter."); continue; }
      if (end && endNumber) {
        // Do not silently bridge absent or many-to-one displayed references.
        const span = endNumber - verseNumber;
        if (span > 1000 || end.verse - verse.verse !== span || Array.from({ length: span + 1 }, (_, offset) => resolve(book, chapter, verseNumber + offset))
          .some((v, offset) => !v || v.chapter !== verse.chapter || v.verse !== verse.verse + offset)) {
          reject("range", "Every verse in a range must resolve to one contiguous canonical passage."); continue;
        }
      }
      const sortOrder = order === "" ? null : validOrder(order);
      if (order !== "" && sortOrder === null) { reject("sort_order", "Sort order must be a nonnegative integer or blank."); continue; }
      rows.push({ line, verse, sourceId: id, sourceReference:`${book} ${chapter}:${verseNumber}${endNumber?"–"+endNumber:""}`,kind, end, title, body, style, sortOrder });
    }
    if (id) seen.add(id);
  }
  return { rows, errors, totalRows: records.length - 1 };
}
