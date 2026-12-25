// USFM and USX, the formats Bible translation tools share (#191). Markers follow the public
// specification at docs.usfm.bible. Reading runs in the browser, so only the verses go to DrashX.
import { footnotePlainText, footnoteRuns } from "./footnote-format";
import { PROJECT_IMPORT_COLUMNS, PROJECT_IMPORT_MAX_COMMIT_ROWS } from "./project-import-csv";
import type { PrintChapter } from "./project-export-data";
import { parseXml, type Element } from "./xml-elements";

export const EXCHANGE_FILE_BYTES = 20_000_000;
export type ExchangeFormat = "usfm" | "usx";
/** USFM's three-letter book names, keyed by the OSIS names DrashX uses. */
const codes: Record<string, string> = Object.fromEntries(("Gen GEN Exod EXO Lev LEV Num NUM Deut DEU Josh JOS Judg JDG Ruth RUT 1Sam 1SA 2Sam 2SA 1Kgs 1KI 2Kgs 2KI 1Chr 1CH 2Chr 2CH Ezra EZR Neh NEH Esth EST Job JOB Ps PSA Prov PRO Eccl ECC Song SNG "
  + "Isa ISA Jer JER Lam LAM Ezek EZK Dan DAN Hos HOS Joel JOL Amos AMO Obad OBA Jonah JON Mic MIC Nah NAM Hab HAB Zeph ZEP Hag HAG Zech ZEC Mal MAL Matt MAT Mark MRK Luke LUK John JHN Acts ACT Rom ROM 1Cor 1CO 2Cor 2CO Gal GAL Eph EPH Phil PHP Col COL "
  + "1Thess 1TH 2Thess 2TH 1Tim 1TI 2Tim 2TI Titus TIT Phlm PHM Heb HEB Jas JAS 1Pet 1PE 2Pet 2PE 1John 1JN 2John 2JN 3John 3JN Jude JUD Rev REV").split(" ").reduce<[string, string][]>((pairs, word, index, words) => index % 2 ? [...pairs, [words[index - 1], word]] : pairs, []));
const osisByCode = new Map(Object.entries(codes).map(([osis, code]) => [code, osis]));
export const usfmCode = (osis: string): string | undefined => Object.hasOwn(codes, osis) ? codes[osis] : undefined;

/* ---- reading ---- */
export type ExchangeVerse = { book: string; chapter: number; verse: number; text: string };
export type ExchangeResult = { verses: ExchangeVerse[]; notes: string[]; error?: undefined } | { error: string; verses?: undefined; notes?: undefined };
class Refused extends Error {}

// Lines about the text, not verses: names, headings, introductions, remarks.
const asides = /^(?:id|ide|usfm|sts|rem|h\d?|toc\d|toca\d|mte?\d?|ms\d?|mr|s\d?|sr|r|sp|sd\d?|c[lpd]|qa|restore|periph|lit|esbe?|cat|i(?:mte?|s|p|pi|m|mi|pq|mq|pr|q|b|li|ot|o|ex|e)\d?)$/u;
const breaks = /^(?:p|m|po|pr|cls|pmo|pm|pmc|pmr|pi\d?|mi|nb|pc|ph\d?|lh|li\d?|lf|lim\d?|b|q\d?|qr|qc|qm\d?|qd|tr)$/u;
// Notes, pictures and alternate numbers, with everything inside them.
const enclosed: Record<string, "note" | "reference" | "picture" | "number"> = { f: "note", fe: "note", ef: "note", x: "reference", ex: "reference", rq: "reference", fig: "picture", va: "number", vp: "number", ca: "number" };
const styled = /^(?:add|bk|dc|k|lik|litl|liv\d?|nd|ord|pn|png|addpn|qac|qs|qt|sig|sls|tl|wj|em|bd|it|bdit|no|sc|sup|jmp|pro|rb|rt|w|wg|wh|wa|ndx|t[hc][cr]?\d+(?:-\d+)?|xt|ref)$/u;

/** Collects verses from either format, so both follow the same rules. */
class Collector {
  private book: string | null = null; private chapter = 0; private open: { number: string; text: string } | null = null; private aside = false;
  readonly verses: ExchangeVerse[] = []; readonly left = { note: 0, reference: 0, picture: 0, number: 0, title: 0, empty: 0, loose: false, joined: [] as string[], books: new Set<string>(), unknown: new Set<string>() };
  private close() {
    const open = this.open, book = this.book;
    this.open = null;
    if (!open || !book) return;
    const text = open.text.replace(/[ \t\r\f\v]+/gu, " ").replace(/ ?\n[ \n]*/gu, "\n").trim(), number = /^(\d{1,3})([a-z]?)$/iu.exec(open.number);
    if (!text) { this.left.empty++; return; }
    if (!number || !Number(number[1])) { this.left.joined.push(`${book} ${this.chapter}:${open.number}`); return; }
    const verse = Number(number[1]), last = this.verses.at(-1);
    // Verse 4a and verse 4b are two parts of verse 4.
    if (number[2] && number[2].toLowerCase() !== "a" && last?.book === book && last.chapter === this.chapter && last.verse === verse) { last.text += `\n${text}`; return; }
    this.verses.push({ book, chapter: this.chapter, verse, text });
  }
  startBook(code: string) { this.close(); const osis = osisByCode.get(code.toUpperCase()); this.book = osis ?? null; this.chapter = 0; this.aside = true; if (!osis) this.left.books.add(code.slice(0, 20) || "unnamed"); }
  startChapter(number: string) { this.close(); if (!/^[1-9]\d{0,2}$/u.test(number)) throw new Refused("A chapter has no number. Check the file and try again."); this.chapter = Number(number); this.aside = false; }
  startVerse(number: string) { this.close(); if (this.book && !this.chapter) throw new Refused(`${this.book} has a verse before its first chapter. Check the file and try again.`); this.aside = false; this.open = { number: number.replace(/[\u200e\u200f]/gu, ""), text: "" }; }
  /** False when the marker is not a line marker. */
  line(marker: string) {
    if (breaks.test(marker)) { this.aside = false; if (this.open?.text.trim()) this.open.text += "\n"; return true; }
    if (marker === "d") { this.aside = true; if (this.book) this.left.title++; return true; }
    if (asides.test(marker)) { this.aside = true; return true; }
    return false;
  }
  text(raw: string) { const value = raw.replace(/[\r\n]+/gu, " "); if (this.aside || !this.book) return; if (this.open) this.open.text += value; else if (value.trim()) this.left.loose = true; }
  skip(kind: keyof typeof enclosed) { if (this.book) this.left[enclosed[kind]]++; }
  finish(): ExchangeResult {
    this.close();
    const left = this.left, many = (count: number, one: string, more: string) => `${count.toLocaleString("en-US")} ${count === 1 ? one : more}`;
    if (!this.verses.length) return { error: left.books.size ? "This file has no book DrashX can import." : "No verses were found in this file." };
    return { verses: this.verses, notes: [
      left.note && `${many(left.note, "footnote was", "footnotes were")} left out. Import adds plain verse text.`,
      left.reference && `${many(left.reference, "cross-reference was", "cross-references were")} left out.`,
      left.picture && `${many(left.picture, "picture was", "pictures were")} left out.`,
      left.title && `${many(left.title, "heading without a verse number was", "headings without a verse number were")} left out.`,
      left.joined.length && `${many(left.joined.length, "passage joins several verses", "passages join several verses")} and ${left.joined.length === 1 ? "was" : "were"} left out: ${left.joined.slice(0, 5).join(", ")}${left.joined.length > 5 ? " and more" : ""}.`,
      left.empty && `${many(left.empty, "verse has", "verses have")} no text and ${left.empty === 1 ? "was" : "were"} left out.`,
      left.loose && "Text outside a verse was left out.",
      left.books.size && `Not a book DrashX can import: ${[...left.books].join(", ")}.`,
      left.unknown.size && `Unknown markers were removed and their text was kept: ${[...left.unknown].slice(0, 8).join(", ")}.`,
    ].filter((note): note is string => Boolean(note)) };
  }
}

const letters = (value: string) => value.replaceAll("~", "\u00a0").replace(/(^|[^:])\/\//gu, "$1 ");
function readUsfm(source: string): ExchangeResult {
  const out = new Collector(), token = /\\(\+?)([a-z][a-z0-9]*(?:-[a-z0-9]+)*)?(\*)?/giu;
  let at = 0, inside: string | null = null;
  // Extra details after a bar, such as a dictionary form, are not part of the text.
  let styledDepth = 0;
  const text = (end: number, closing: boolean) => { let value = source.slice(at, end); if (styledDepth && closing) value = value.replace(/\|[^|]*$/u, ""); if (!inside) out.text(letters(value)); };
  for (let found = token.exec(source); found; found = token.exec(source)) {
    const name = (found[2] ?? "").toLowerCase(), closing = Boolean(found[3]);
    text(found.index, closing); at = token.lastIndex;
    if (inside) { if (closing && name === inside) inside = null; continue; }
    if (closing) { styledDepth = Math.max(0, styledDepth - 1); continue; }
    // One space, tab or line end after a marker belongs to the marker.
    const eat = (pattern: RegExp) => { pattern.lastIndex = at; const hit = pattern.exec(source); if (hit) token.lastIndex = at = pattern.lastIndex; return hit; };
    if (!name) { eat(/./uy); continue; }
    // A milestone, such as \zaln-s |…\*, marks a place and holds no text.
    if (/-[se]$|^ts$/u.test(name) || /^z/u.test(name) && /\s*\|[^\\]*\\\*/uy.test(source.slice(at, at + 2000))) { eat(/[^\\]*\\\*/uy); continue; }
    if (name === "id") { styledDepth = 0; const code = eat(/\s*(\S*)[^\\\r\n]*/uy); out.startBook(code?.[1] ?? ""); continue; }
    if (name === "c") { styledDepth = 0; out.startChapter(eat(/\s*(\S*)/uy)?.[1] ?? ""); continue; }
    if (name === "v") { styledDepth = 0; out.startVerse(eat(/\s*(\S*)[ \t]?/uy)?.[1] ?? ""); continue; }
    eat(/[ \t]|\r?\n/uy);
    if (Object.hasOwn(enclosed, name)) { inside = name; out.skip(name); continue; }
    if (out.line(name)) { styledDepth = 0; continue; }
    if (!styled.test(name)) out.left.unknown.add(`\\${name}`);
    if (/^t[hc]/u.test(name)) out.text(" "); else styledDepth++;
  }
  text(source.length, false);
  if (inside) throw new Refused("A note in this file is not closed. Check the file and try again.");
  return out.finish();
}
function readUsx(root: Element): ExchangeResult {
  if (root.name !== "usx") throw new Refused("This is not a USX file.");
  const out = new Collector();
  const walk = (element: Element) => {
    for (const item of element.children) {
      const style = item.attrs.style ?? "";
      if (item.name === "#text") out.text(item.text);
      else if (item.name === "book") out.startBook(item.attrs.code ?? "");
      else if (item.name === "chapter") { if (item.attrs.number !== undefined) out.startChapter(item.attrs.number); }
      else if (item.name === "verse") { if (item.attrs.number !== undefined) out.startVerse(item.attrs.number); }
      else if (item.name === "note" || item.name === "figure") out.skip(item.name === "figure" ? "fig" : Object.hasOwn(enclosed, style) ? style : "f");
      else if (item.name === "ms") continue;
      else if (item.name === "optbreak") out.text(" ");
      else if (item.name === "para" || item.name === "row") { if (!out.line(item.name === "row" ? "tr" : style)) { out.left.unknown.add(style || "para"); out.line("p"); } walk(item); }
      else if (item.name === "char" && Object.hasOwn(enclosed, style)) out.skip(style);
      else if (item.name === "sidebar" || item.name === "periph") { out.line("rem"); }
      else { if (item.name === "char" && !styled.test(style)) out.left.unknown.add(style || "char"); if (item.name === "cell") out.text(" "); walk(item); }
    }
  };
  walk(root);
  return out.finish();
}
export function readScriptureExchange(bytes: Uint8Array): ExchangeResult {
  if (bytes.length > EXCHANGE_FILE_BYTES) return { error: "This file is larger than 20 MB. Choose a file with one book." };
  try {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
    let source: string;
    try { source = new TextDecoder(encoding, { fatal: true }).decode(bytes); } catch { return { error: "Save the file as UTF-8 and try again." }; }
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(source)) return { error: "This file has characters that are not text. Check the file and try again." };
    if (/^\s*</u.test(source)) return readUsx(parseXml(bytes));
    return /\\id\s/u.test(source) ? readUsfm(source) : { error: "This is not a USFM or USX file. A USFM file starts with \\id and a book name." };
  } catch (cause) { return { error: cause instanceof Refused ? cause.message : "This file could not be read. Check that it is complete and try again." }; }
}

export type ExchangePart = { label: string; book: string; csv: string; /** What each line of the CSV holds, for messages people can follow. */ lines: Map<number, string> };
/** The same rows as the CSV template, so preview, conflicts, saving and undo all work the same way.
 * One import takes 1,000 verses, so a longer book is offered in parts that end at a chapter. */
export function exchangeParts(verses: readonly ExchangeVerse[]): ExchangePart[] {
  const chapters: ExchangeVerse[][] = [];
  for (const verse of verses) { const last = chapters.at(-1)?.[0]; if (last?.book === verse.book && last.chapter === verse.chapter) chapters.at(-1)!.push(verse); else chapters.push([verse]); }
  const parts: ExchangeVerse[][] = [];
  for (const chapter of chapters) { const last = parts.at(-1); if (last && last[0].book === chapter[0].book && last.length + chapter.length <= PROJECT_IMPORT_MAX_COMMIT_ROWS) last.push(...chapter); else parts.push([...chapter]); }
  return parts.map(rows => {
    const first = rows[0], last = rows.at(-1)!, lines = new Map<number, string>(), out: string[] = [PROJECT_IMPORT_COLUMNS.translation.join(",")];
    let line = 2;
    for (const row of rows) { lines.set(line, `${row.book} ${row.chapter}:${row.verse}`); out.push(`${row.book},${row.chapter},${row.verse},"${row.text.replaceAll('"', '""')}",en,`); line += row.text.split("\n").length; }
    return { book: first.book, label: `${first.book} ${first.chapter}${last.chapter === first.chapter ? "" : `–${last.chapter}`}`, csv: `${out.join("\n")}\n`, lines };
  });
}

/* ---- writing ---- */
export class ExchangeWriteError extends Error {}
type Piece = string | { note: string };
type Row = { number: string | null; pieces: Piece[] };
function rowsOf(chapter: PrintChapter): Row[] {
  const rows: Row[] = [];
  for (const verse of chapter.verses) {
    const title = `${chapter.book.title} ${chapter.number}`, spots = verse.label.split(", ").filter((label, _, all) => label !== "Heading" || all.length === 1);
    const numbers = spots.map(label => /^(\d+)([a-z]?)$/u.exec(label));
    let number: string | null;
    if (spots[0] === "Heading") number = null;
    else if (numbers.length === 1 && numbers[0]) number = spots[0];
    else if (numbers.every((hit, index) => hit && !hit[2] && Number(hit[1]) === Number(numbers[0]![1]) + index)) number = `${spots[0]}-${spots.at(-1)}`;
    else throw new ExchangeWriteError(`${title} has a verse with no exact place in English numbering (${verse.label}). Choose Hebrew Bible numbering and download again.`);
    const used = new Set<number>(), notes = new Map(verse.footnotes.map(note => [note.sort_order, note.body]));
    const pieces: Piece[] = verse.translation.split(/(\{\{fn:\d+\}\})/u).flatMap((part): Piece[] => {
      const mark = /^\{\{fn:(\d+)\}\}$/u.exec(part), id = Number(mark?.[1]);
      if (!mark) return part ? [part] : [];
      if (!notes.has(id)) return [];
      used.add(id); return [{ note: notes.get(id)! }];
    });
    for (const [id, note] of notes) if (!used.has(id)) pieces.push({ note });
    const last = rows.at(-1);
    // Two Hebrew verses can share one English number.
    if (last && last.number === number) last.pieces.push(" ", ...pieces); else rows.push({ number, pieces });
  }
  return rows;
}
const flat = (text: string) => text.replace(/[^\S\n\u00a0]+/gu, " ").replace(/ ?\n[\s]*/gu, "\n");
const escapeXml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** One book. USFM and USX files each hold a single book. */
export function writeScriptureExchange(chapters: readonly PrintChapter[], format: ExchangeFormat, projectTitle: string): { code: string; text: string } {
  const book = chapters[0]?.book, code = usfmCode(book?.osis ?? "");
  if (!book || !code) throw new ExchangeWriteError(`${book?.title ?? "This book"} has no USFM book name, so it cannot be downloaded in this format.`);
  const xml = format === "usx";
  const plain = (text: string, where: string) => {
    if (xml) return escapeXml(text);
    // These mean something in USFM, and it has no agreed way to write them as text.
    if (/\\|~|\/\//u.test(text)) throw new ExchangeWriteError(`${where} has a character USFM keeps for itself (\\, ~ or //). Download USX, or change the text.`);
    return text;
  };
  const line = (text: string) => plain(flat(text).replaceAll("\n", " ").trim(), "The book or project title");
  const note = (body: string, where: string) => {
    const one = (text: string) => plain(flat(text).replaceAll("\n", " "), where);
    if (!footnotePlainText(body).trim()) return "";
    const runs = footnoteRuns(body).map(run => run.italic ? xml ? `<char style="it">${one(run.text)}</char>` : `\\+it ${one(run.text)}\\+it*` : one(run.text)).join("");
    return xml ? `<note caller="+" style="f"><char style="ft">${runs}</char></note>` : `\\f + \\ft ${runs}\\f*`;
  };
  const out = xml
    ? ['<?xml version="1.0" encoding="utf-8"?>', '<usx version="3.0">', `<book code="${code}" style="id">${line(projectTitle)}</book>`, `<para style="h">${line(book.title)}</para>`, `<para style="mt1">${line(book.title)}</para>`]
    : [`\\id ${code} ${line(projectTitle)}`, "\\usfm 3.0", "\\ide UTF-8", `\\h ${line(book.title)}`, `\\mt1 ${line(book.title)}`];
  for (const chapter of chapters) {
    const where = `${book.title} ${chapter.number}`, rows = rowsOf(chapter);
    out.push(xml ? `<chapter number="${chapter.number}" style="c" sid="${code} ${chapter.number}"/>` : `\\c ${chapter.number}`);
    let open = false;
    for (const row of rows) {
      const spot = row.number === null ? where : `${where}:${row.number}`;
      const body = row.pieces.map(piece => typeof piece === "string" ? plain(flat(piece), spot) : note(piece.note, spot)).join("").trim();
      if (row.number === null) {
        if (body) out.push(xml ? `${open ? "</para>\n" : ""}<para style="d">${body.replaceAll("\n", " ")}</para>` : `\\d ${body.replaceAll("\n", " ")}`);
        open = false; continue;
      }
      if (!open) { out.push(xml ? '<para style="p">' : "\\p"); open = true; }
      const sid = `${code} ${chapter.number}:${row.number}`;
      // A new line inside a verse is a new paragraph in both formats.
      out.push(xml ? `<verse number="${row.number}" style="v" sid="${sid}"/>${body.replaceAll("\n", '</para>\n<para style="p">')}<verse eid="${sid}"/>` : `\\v ${row.number} ${body.replaceAll("\n", "\n\\p ")}`.trimEnd());
    }
    if (xml) out.push(`${open ? "</para>\n" : ""}<chapter eid="${code} ${chapter.number}"/>`);
  }
  if (xml) out.push("</usx>");
  return { code, text: `${out.join("\n")}\n` };
}
