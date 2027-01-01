// Claude (#197, first slice): collect scripture references from export content,
// merge equivalent ones, and return them in canonical order.
//
// Pure and local: it reads only the content it is given, never fetches, and is
// not wired into the reader, editor, permissions, schema or PDF output yet.
//
// Book names and numbers are always resolved by the shared parser in
// `lib/references.ts` (AGENTS.md: never build a second parser). This file only
// finds candidate `chapter:verse` spots in text and hands each one to it.
//
// Deliberate limits of this slice (reported, not guessed):
//  - Only explicit `chapter:verse` and `chapter:verse-verse` forms (Arabic or
//    Hebrew numerals). Whole-chapter and whole-book mentions are not indexed.
//  - A range across chapters (`1:1-2:3`) keeps its last chapter in `chapterEnd`;
//    the shared parser reads both ends. A reversed range (`1:5-3`, `2:3-1:1`)
//    is not indexed; it is listed in `skipped`.
//  - A bare `v. 3` or `2:3` after an earlier book name has no book of its own
//    and is ignored. Verse suffixes such as `1:1a` are ignored. A range that goes
//    on in a way not read here (`1:1-2:3a`, `1:1-2:3-4`) is listed in `skipped`,
//    never indexed as the shorter passage it starts with.
//  - Latin-script book names must start with a capital letter. Several real
//    aliases are common words ("is", "am", "ex"), so "the ratio is 5:3" must not
//    become Isaiah 5:3. Hebrew and Greek names have no such requirement.
//  - Ranges are not expanded: Genesis 1:1-3 and Genesis 1:2 are separate entries.
//  - Order follows `ALL_BOOKS` in `scripts/catalog.ts` (Tanakh, then New
//    Testament), then chapter, then first verse, then last verse.
import { aliasRecords, parseReference, referenceLabel, type ParsedReference } from "@/lib/references";
import { ALL_BOOKS } from "@/scripts/catalog";
import type { ExportData } from "./project-export-data";

/** A cited passage. `chapterEnd` is set only when it ends in a later chapter, where `verseEnd` then belongs. */
export type IndexedReference = ParsedReference & { chapterEnd?: number };

/** Where a reference was found. Review threads are never part of an export. */
export type ReferenceSourceKind = "commentary" | "articles";

export type IndexNote = {
  lemma?: string | null;
  title?: string | null;
  body?: string | null;
  body_doc?: unknown;
  commentary_footnotes?: { body?: string | null }[];
};
export type IndexArticle = { title?: string | null; hide_title?: boolean; body?: string | null; body_doc?: unknown };
export type ReferenceIndexSource = { commentary?: IndexNote[]; articles?: IndexArticle[] };

export type ReferenceIndexEntry = {
  /** Stable identity of the reference, from `indexedReferenceKey`. */
  key: string;
  ref: IndexedReference;
  /** Canonical English label from the shared parser, e.g. "Genesis 1:1-3" or "Genesis 1:1-2:3". */
  label: string;
  count: number;
  sources: Record<ReferenceSourceKind, number>;
};
export type SkippedReference = { text: string; reason: "reversed-range" | "unread-range"; source: ReferenceSourceKind };
export type ScriptureReferenceIndex = { entries: ReferenceIndexEntry[]; skipped: SkippedReference[] };

type RichNode = { type?: string; text?: string; content?: RichNode[] };

const MAX_DEPTH = 40; // same guard as the export renderer
const INLINE_TYPES = new Set(["text", "hardBreak", "articleReference", "pageReference", "image"]);
const bookOrder = new Map(ALL_BOOKS.map((book, index) => [book.osis, index]));
const MAX_BOOK_WORDS = Math.max(...aliasRecords().map(row => row.alias.trim().split(/\s+/).length));
const LOOKBACK = 160; // characters; comfortably more than the longest book name plus spacing

// Bidi isolates and marks are invisible; they must not break a reference.
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu;
const HEBREW_NUMBER = String.raw`[\u05d0-\u05ea](?:[\u05f3\u05f4"'\u2019]?[\u05d0-\u05ea]){0,4}`;
const DASH = String.raw`[-\u2010-\u2015]`;
const pair = (n: string) => String.raw`${n}\s*:\s*${n}(?:\s*${DASH}\s*${n})?`;
// A candidate starts at a word boundary and is not part of a longer number or time.
const CANDIDATE = new RegExp(
  String.raw`(?<![\p{L}\p{M}\d:])(?:${pair(String.raw`\d{1,3}`)}|${pair(HEBREW_NUMBER)})(?![\p{L}\p{M}\d])(?!:(?:\d|${HEBREW_NUMBER}))`,
  "gu",
);
const CROSS_CHAPTER_TAIL = new RegExp(String.raw`^\s*${DASH}\s*((?:\d{1,3}\s*:\s*\d{1,3}|${HEBREW_NUMBER}\s*:\s*${HEBREW_NUMBER}))(?![\p{L}\p{M}\d])`, "u");
/** A dash and another number: the range goes on. "1:1 - 3rd" and "1:1 - 2026" do not. */
const GOES_ON = new RegExp(String.raw`^\s*${DASH}\s*(?:\d{1,3}\p{L}?(?![\p{L}\d])|${HEBREW_NUMBER}\s*:)|^${DASH}${HEBREW_NUMBER}(?![\p{L}\p{M}])`, "u");
const ONE_CHAPTER = new RegExp(String.raw`^(.+?:)\s*.+?${DASH}\s*(.+)$`, "u");

type Found = { ref: IndexedReference } | { skipped: { text: string; reason: SkippedReference["reason"] } };

/** Latin names must be capitalised; Hebrew and Greek have no reliable case. */
function startsLikeBookName(window: string): boolean {
  const first = window.match(/\p{L}/u)?.[0];
  if (!first) return false;
  if (!/\p{Script=Latin}/u.test(first)) return true;
  return first !== first.toLowerCase();
}

function scanLine(line: string, out: Found[]) {
  for (const match of line.matchAll(CANDIDATE)) {
    const tail = match[0];
    // A book name is at most MAX_BOOK_WORDS short words, so look only a bounded
    // distance back; scanning the whole prefix would be quadratic on long lines.
    const from = Math.max(0, match.index - LOOKBACK);
    let tokens: string[] = line.slice(from, match.index).match(/\S+/g) ?? [];
    if (from > 0 && !/\s/.test(line[from - 1]) && !/\s/.test(line[from])) tokens = tokens.slice(1); // cut mid-word
    // Longest name first, so "Song of Songs 1:1" is not read as a shorter name.
    for (let size = Math.min(MAX_BOOK_WORDS, tokens.length); size >= 1; size--) {
      const window = tokens.slice(-size).join(" ");
      if (!startsLikeBookName(window)) continue;
      const ref = parseReference(`${window} ${tail}`);
      if (!ref || ref.verseStart == null) continue;
      const rest = line.slice(match.index + tail.length);
      const across = CROSS_CHAPTER_TAIL.exec(rest), last = across && parseReference(`${window} ${across[1]}`);
      // Both ends are read by the shared parser, so Hebrew numerals compare as Arabic ones do.
      const within = ONE_CHAPTER.exec(tail), end = within ? parseReference(`${window} ${within[1]}${within[2]}`) : last;
      const order = end ? end.chapter! - ref.chapter! || end.verseStart! - ref.verseStart : 0;
      const more = GOES_ON.exec(rest.slice(across?.[0].length ?? 0)), unread = Boolean(more || across && !last || within && !end);
      if (unread || order < 0) out.push({ skipped: { text: `${window} ${tail}${unread ? /^\s*\S+(?:\s*:\s*\S+)?/u.exec(rest)?.[0] ?? "" : across?.[0] ?? ""}`.replace(/\s+/g, " "), reason: unread ? "unread-range" : "reversed-range" } });
      // "1:1-1:5" is the same passage as "1:1-5".
      else out.push({ ref: last ? { ...ref, verseEnd: last.verseStart, ...(last.chapter !== ref.chapter ? { chapterEnd: last.chapter! } : {}) } : ref });
      break;
    }
  }
}

function scan(text: string): Found[] {
  const found: Found[] = [];
  for (const line of text.replace(INVISIBLE, "").split(/\r\n|[\n\r\u2028\u2029]/)) scanLine(line, found);
  return found;
}

function richText(node: unknown, depth = 0): string {
  if (!node || typeof node !== "object" || depth > MAX_DEPTH) return "";
  const { type, text, content } = node as RichNode;
  if (type === "text") return typeof text === "string" ? text : "";
  if (type === "hardBreak") return "\n";
  if (type === "articleReference" || type === "pageReference" || type === "image") return "";
  const children = Array.isArray(content) ? content : [];
  const inline = children.every(child => !child || typeof child !== "object" || INLINE_TYPES.has((child as RichNode).type ?? ""));
  // Blocks are separated so a reference can never span two paragraphs or items.
  return children.map(child => richText(child, depth + 1)).join(inline ? "" : "\n");
}

/** Mirrors the export: use the rich document when it is a valid one, else the plain body. */
function proseText(body: unknown, doc: unknown): string {
  const node = doc as RichNode | null;
  const text = node && typeof node === "object" && node.type === "doc" && Array.isArray(node.content)
    ? richText(node)
    : typeof body === "string" ? body : "";
  return text.replace(/\{\{fn:\d+\}\}/g, " ");
}

/** Canonical order: book, chapter, first verse, then the shorter passage. */
export function compareIndexedReferences(a: IndexedReference, b: IndexedReference, keyA: string, keyB: string): number {
  const nullFirst = (x: number | null, y: number | null) => (x ?? 0) - (y ?? 0);
  return (bookOrder.get(a.osis) ?? Infinity) - (bookOrder.get(b.osis) ?? Infinity)
    || nullFirst(a.chapter, b.chapter) || nullFirst(a.verseStart, b.verseStart) || nullFirst(a.chapterEnd ?? a.chapter, b.chapterEnd ?? b.chapter) || nullFirst(a.verseEnd, b.verseEnd)
    || (keyA < keyB ? -1 : keyA > keyB ? 1 : 0);
}

/** `osis|chapter|verseStart|verseEnd`, and the last chapter when it is a later one. */
export const indexedReferenceKey = (ref: IndexedReference) => `${ref.osis}|${ref.chapter}|${ref.verseStart}|${ref.verseEnd}${ref.chapterEnd ? `|${ref.chapterEnd}` : ""}`;
export const indexedReferenceLabel = (ref: IndexedReference) => ref.chapterEnd ? `${referenceLabel({ ...ref, verseEnd: null })}-${ref.chapterEnd}:${ref.verseEnd}` : referenceLabel(ref);

/** References in one piece of text, in reading order, duplicates kept. */
export function scanScriptureReferences(text: string): IndexedReference[] {
  return scan(typeof text === "string" ? text : "").flatMap(item => ("ref" in item ? [item.ref] : []));
}

/**
 * Collect, merge and order the references in the supplied commentary and
 * articles. Equivalent spellings ("Gen 1:1", "Genesis 1:1", "בראשית א:א",
 * "Gen 1:1-1") become one entry. Does not mutate its input.
 */
export function buildScriptureReferenceIndex(source: ReferenceIndexSource): ScriptureReferenceIndex {
  const entries = new Map<string, ReferenceIndexEntry>();
  const skipped: SkippedReference[] = [];
  const add = (kind: ReferenceSourceKind, text: unknown) => {
    if (typeof text !== "string" || !text) return;
    for (const item of scan(text)) {
      if ("skipped" in item) { skipped.push({ ...item.skipped, source: kind }); continue; }
      const key = indexedReferenceKey(item.ref);
      const entry = entries.get(key) ?? { key, ref: item.ref, label: indexedReferenceLabel(item.ref), count: 0, sources: { commentary: 0, articles: 0 } };
      entry.count += 1;
      entry.sources[kind] += 1;
      entries.set(key, entry);
    }
  };

  for (const note of source.commentary ?? []) {
    add("commentary", note.lemma);
    add("commentary", note.title);
    add("commentary", proseText(note.body, note.body_doc));
    for (const footnote of note.commentary_footnotes ?? []) add("commentary", footnote.body);
  }
  for (const article of source.articles ?? []) {
    if (!article.hide_title) add("articles", article.title); // a hidden title is not printed
    add("articles", proseText(article.body, article.body_doc));
  }

  return { entries: [...entries.values()].sort((a, b) => compareIndexedReferences(a.ref, b.ref, a.key, b.key)), skipped };
}

/**
 * Adapter from the export loader's data. It copies only printable fields, so
 * anything else attached to a note (discussion replies, authors, ids) can never
 * reach the index. Call it only when the export includes commentary; verse
 * headings are structure, not citations, and are not collected.
 */
export function referenceIndexSourceFromExport(data: Pick<ExportData, "chapters" | "projectIntro" | "projectIntros">): ReferenceIndexSource {
  const commentary: IndexNote[] = [];
  const articles: IndexArticle[] = [];
  const article = (a: { title?: string; hide_title?: boolean; body: string; body_doc?: unknown }) =>
    articles.push({ title: a.title, hide_title: a.hide_title, body: a.body, body_doc: a.body_doc });

  (data.projectIntros ?? (data.projectIntro ? [data.projectIntro] : [])).forEach(article);
  for (const chapter of data.chapters) {
    (chapter.bookIntros ?? (chapter.bookIntro ? [chapter.bookIntro] : [])).forEach(article);
    for (const group of chapter.parshahArticleGroups ?? []) group.articles.forEach(article);
    (chapter.chapterIntros ?? (chapter.chapterIntro ? [chapter.chapterIntro] : [])).forEach(article);
    for (const group of chapter.endArticles ?? []) group.articles.forEach(article);
    for (const verse of chapter.verses) {
      for (const note of verse.notes) {
        commentary.push({
          lemma: note.lemma, title: note.title, body: note.body, body_doc: note.body_doc,
          commentary_footnotes: (note.commentary_footnotes ?? []).map(footnote => ({ body: footnote.body })),
        });
      }
    }
  }
  return { commentary, articles };
}
