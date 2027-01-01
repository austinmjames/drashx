// Claude (#156): first slice of the citation manager, a pure typed citation-record validator
// and normalizer for books, essays in books, articles and web sources. No picker, editor integration, lookups,
// schema or storage.
//
// Normalization is lossless for text: single-line fields only get trimmed and whitespace runs
// collapsed, so Hebrew points, Greek accents, bidi marks and joiners are never reordered or
// rewritten. `note` is kept exactly as written. Only identifier formatting is canonicalised
// (ISBN hyphens and spaces). The stable id comes from a separate comparison key, so spacing,
// case, Unicode form and direction marks never change it.

export type CitationKind = "book" | "chapter" | "article" | "web";

export type CitationRecord = {
  id: string;
  kind: CitationKind;
  title: string;
  authors: string[];
  year?: number;
  editors?: string[]; translators?: string[];                                     // book, chapter
  publisher?: string; place?: string; edition?: string; series?: string; isbn?: string; // book, chapter
  containerTitle?: string; pages?: string; doi?: string;                         // chapter (the book it is in), article (the journal)
  volume?: string; issue?: string;                                               // article
  url?: string; accessed?: string; siteName?: string;                            // web
  note?: string;
};

export type CitationField = Exclude<keyof CitationRecord, "id"> | "record";
export type CitationIssueCode =
  | "invalid-record" | "invalid-kind" | "blank-title" | "invalid-value" | "control-characters" | "too-long"
  | "invalid-year" | "invalid-isbn" | "invalid-doi" | "invalid-url" | "invalid-date" | "too-many-authors"
  | "field-not-for-kind" | "duplicate-citation" | "too-many-records";
export type CitationIssue = { index: number; code: CitationIssueCode; field?: CitationField };
// Recommended fields a record lacks. Missing ones make a record incomplete, not invalid.
export type CitationResult = { record: CitationRecord | null; issues: CitationIssue[]; missing: CitationField[]; complete: boolean };

/** Whether people can choose essays, editors, translators, series and SBL. While false, saved data that already has them is still read, shown, edited, printed and kept whole, so going back to this version loses nothing. */
export const NEWER_SOURCES_OFFERED: boolean = false;

export const CITATION_LIMITS = { title: 500, text: 250, name: 200, authors: 50, url: 2048, note: 2000, records: 5000 } as const;

const KIND_FIELDS: Record<CitationKind, readonly CitationField[]> = {
  book: ["editors", "translators", "publisher", "place", "edition", "series", "isbn"],
  chapter: ["containerTitle", "editors", "translators", "pages", "publisher", "place", "edition", "series", "isbn", "doi"],
  article: ["containerTitle", "volume", "issue", "pages", "doi"],
  web: ["url", "accessed", "siteName"],
};
const RECOMMENDED: Record<CitationKind, readonly CitationField[]> = {
  book: ["authors", "publisher", "year"],
  chapter: ["authors", "containerTitle", "publisher", "year"],
  article: ["authors", "containerTitle", "year"],
  web: ["url", "accessed"],
};
// A book is complete with an editor or translator in place of an author.
const lacks = (record: Partial<CitationRecord>, field: CitationField) => field === "authors"
  ? !record.authors?.length && !(record.kind === "book" && (record.editors?.length || record.translators?.length))
  : record[field as keyof CitationRecord] === undefined;
const ALL_KIND_FIELDS = new Set<string>(Object.values(KIND_FIELDS).flat());

const CONTROL_LINE = /[\u0000-\u001f\u007f-\u009f]/u;
const CONTROL_FREE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/u;
const BIDI = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const collapse = (text: string) => text.replace(/\s+/gu, " ").trim();
const comparable = (text: string) => collapse(text).normalize("NFC").replace(BIDI, "").toLocaleLowerCase("und");

// 53-bit cyrb53 hash: pure, deterministic, no dependency.
function hash53(text: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}

function isbn(value: string): string | null {
  const digits = value.replace(/[\s-]/gu, "").toUpperCase();
  if (/^\d{9}[\dX]$/u.test(digits)) {
    const sum = [...digits].reduce((total, ch, i) => total + (ch === "X" ? 10 : Number(ch)) * (10 - i), 0);
    return sum % 11 === 0 ? digits : null;
  }
  if (/^\d{13}$/u.test(digits)) {
    const sum = [...digits].reduce((total, ch, i) => total + Number(ch) * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0 ? digits : null;
  }
  return null;
}
const validDate = (text: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(text);
  // A real calendar date round-trips unchanged; overflow such as 2023-02-29 does not.
  return m !== null && new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).toISOString().slice(0, 10) === text;
};
const safeUrl = (text: string) => {
  if (/\s/u.test(text)) return false;
  try { const u = new URL(text); return (u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password && Boolean(u.hostname); } catch { return false; }
};

export function normalizeCitation(raw: unknown, index = 0): CitationResult {
  const issues: CitationIssue[] = [];
  const bad = (code: CitationIssueCode, field?: CitationField) => { issues.push(field ? { index, code, field } : { index, code }); };
  const fail = (): CitationResult => ({ record: null, issues, missing: [], complete: false });
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) { bad("invalid-record", "record"); return fail(); }
  const r = raw as Record<string, unknown>;
  const kind = r.kind;
  if (kind !== "book" && kind !== "chapter" && kind !== "article" && kind !== "web") { bad("invalid-kind", "kind"); return fail(); }

  // Single-line text. Blank optional values are absent.
  const line = (field: CitationField, max: number, required = false): string | undefined => {
    const value = (r as Record<string, unknown>)[field];
    if (value === undefined || value === null) { if (required) bad("blank-title", field); return undefined; }
    if (typeof value !== "string") { bad("invalid-value", field); return undefined; }
    if (CONTROL_LINE.test(value.replace(/\s/gu, " "))) { bad("control-characters", field); return undefined; }
    const text = collapse(value);
    if (!text) { if (required) bad("blank-title", field); return undefined; }
    if (text.length > max) { bad("too-long", field); return undefined; }
    return text;
  };

  const title = line("title", CITATION_LIMITS.title, true);

  // Names are kept as written (no splitting, inversion or case changes).
  const people = (field: "authors" | "editors" | "translators"): string[] => {
    const value = r[field], names: string[] = [];
    if (value === undefined || value === null) return names;
    if (!Array.isArray(value)) { bad("invalid-value", field); return names; }
    if (value.length > CITATION_LIMITS.authors) { bad("too-many-authors", field); return names; }
    for (const name of value) {
      if (typeof name !== "string") { bad("invalid-value", field); break; }
      if (CONTROL_LINE.test(name.replace(/\s/gu, " "))) { bad("control-characters", field); break; }
      const text = collapse(name);
      if (text.length > CITATION_LIMITS.name) { bad("too-long", field); break; }
      if (text) names.push(text);
    }
    return names;
  };
  const authors = people("authors");

  let year: number | undefined;
  if (r.year !== undefined && r.year !== null && r.year !== "") {
    const n = typeof r.year === "string" && /^\d{1,4}$/u.test(r.year.trim()) ? Number(r.year.trim()) : r.year;
    if (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 9999) year = n; else bad("invalid-year", "year");
  }

  // Fields that belong to another kind are an error, never silently kept.
  for (const field of ALL_KIND_FIELDS) {
    if (!KIND_FIELDS[kind].includes(field as CitationField) && r[field] !== undefined && r[field] !== null && r[field] !== "" && !(Array.isArray(r[field]) && !(r[field] as unknown[]).length)) bad("field-not-for-kind", field as CitationField);
  }
  const values: Partial<Record<CitationField, string>> = {};
  const helpers: Partial<Pick<CitationRecord, "editors" | "translators">> = {};
  for (const field of KIND_FIELDS[kind]) {
    if (field === "editors" || field === "translators") { const names = people(field); if (names.length) helpers[field] = names; continue; }
    const text = line(field, field === "url" ? CITATION_LIMITS.url : CITATION_LIMITS.text);
    if (text === undefined) continue;
    if (field === "isbn") { const digits = isbn(text); if (digits) values.isbn = digits; else bad("invalid-isbn", "isbn"); }
    else if (field === "doi") { if (/^10\.\d{4,9}\/\S+$/u.test(text)) values.doi = text; else bad("invalid-doi", "doi"); }
    else if (field === "url") { if (safeUrl(text)) values.url = text; else bad("invalid-url", "url"); }
    else if (field === "accessed") { if (validDate(text)) values.accessed = text; else bad("invalid-date", "accessed"); }
    else values[field] = text;
  }

  let note: string | undefined;
  if (r.note !== undefined && r.note !== null) {
    if (typeof r.note !== "string") bad("invalid-value", "note");
    else if (CONTROL_FREE.test(r.note)) bad("control-characters", "note");
    else if (r.note.trim()) { if (r.note.length > CITATION_LIMITS.note) bad("too-long", "note"); else note = r.note; }
  }
  if (issues.length || title === undefined) return fail();

  // Identity: kind, title, first author (or a book's first editor), year and the strongest identifier available.
  const identifier = values.isbn ?? values.doi ?? values.url ?? "";
  const first = authors[0] ?? (kind === "book" ? helpers.editors?.[0] ?? helpers.translators?.[0] : undefined);
  const key = [kind, comparable(title), first ? comparable(first) : "", year ?? "", comparable(identifier)].join("\u0000");
  const assembled: Partial<CitationRecord> = { id: `cite-${hash53(key)}`, kind, title, authors, ...(year !== undefined ? { year } : {}), ...helpers, ...(values as Partial<CitationRecord>), ...(note !== undefined ? { note } : {}) };
  // Keys are assembled in a fixed order (id, kind, title, authors, year, kind fields, note).
  const record = assembled as CitationRecord;
  const missing = missingCitationFields(record);
  return { record, issues, missing, complete: missing.length === 0 };
}

// Recommended fields an already-normalized record lacks, using the same rule as the validator.
export function missingCitationFields(record: CitationRecord): CitationField[] {
  return RECOMMENDED[record.kind].filter(field => lacks(record, field));
}

/** The same data whatever order its keys are in, since the database does not keep theirs. */
const canonical = (value: unknown): string => JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))) : item);

/** Splits a stored list into the sources this version would save back exactly as they are, and the rest, as stored. Every save is normalized, so a stored source that normalizing would change (its id, a field, a value or how a value is written) came from elsewhere. It is held back whole instead of being rewritten. */
export function readStoredCitations(input: readonly unknown[]): { records: CitationRecord[]; held: unknown[] } {
  const records: CitationRecord[] = [], held: unknown[] = [], seen = new Set<string>();
  for (const raw of input) {
    const { record } = normalizeCitation(raw);
    if (record && !seen.has(record.id) && canonical(record) === canonical(raw)) { seen.add(record.id); records.push(record); }
    else held.push(raw);
  }
  return { records, held };
}
/** What to call held sources when telling someone about them. */
export const heldSourceNames = (held: readonly unknown[]) => held.map(raw => {
  const title = (raw as { title?: unknown } | null)?.title, text = typeof title === "string" ? collapse(title.replace(/\p{Cc}/gu, " ")) : "";
  return text.length > 80 ? text.slice(0, 79).trimEnd() + "…" : text || "Untitled source";
});

/** Who a source is filed under: its authors, or for a book without one its editors, then its translators. */
export function leadNames(source: CitationRecord): { names: string[]; role?: "editor" | "translator" } {
  if (source.authors.length || source.kind !== "book") return { names: source.authors };
  return source.editors?.length ? { names: source.editors, role: "editor" } : source.translators?.length ? { names: source.translators, role: "translator" } : { names: [] };
}

export function normalizeCitations(input: unknown): { records: CitationRecord[]; issues: CitationIssue[]; incomplete: { id: string; missing: CitationField[] }[] } {
  const records: CitationRecord[] = [];
  const issues: CitationIssue[] = [];
  const incomplete: { id: string; missing: CitationField[] }[] = [];
  if (!Array.isArray(input)) return { records, issues: [{ index: -1, code: "invalid-record", field: "record" }], incomplete };
  const seen = new Set<string>();
  input.forEach((raw, index) => {
    if (index >= CITATION_LIMITS.records) { if (index === CITATION_LIMITS.records) issues.push({ index, code: "too-many-records" }); return; }
    const result = normalizeCitation(raw, index);
    issues.push(...result.issues);
    const record = result.record;
    if (!record) return;
    if (seen.has(record.id)) { issues.push({ index, code: "duplicate-citation" }); return; }
    seen.add(record.id);
    records.push(record);
    if (!result.complete) incomplete.push({ id: record.id, missing: result.missing });
  });
  return { records, issues, incomplete };
}
