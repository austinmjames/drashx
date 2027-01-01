// Reads citations pasted from a reference manager or a library catalog (#156): BibTeX and BibLaTeX, or RIS.
// Runs in the browser. Every source still goes through the same checks as one typed by hand, and nothing is looked up or guessed.
import { normalizeCitation, type CitationField, type CitationKind, type CitationRecord } from "./citation-records";

export const PASTE_LIMIT = 1_000_000;
export type PastedCitations = {
  records: CitationRecord[];
  /** Entries that could not become a source, by title or key. */
  skipped: string[];
  /** Details that were not valid, such as a mistyped ISBN. The source is kept without them. */
  dropped: { title: string; fields: CitationField[] }[];
};
type Draft = { label: string; kind: CitationKind | null; fields: Record<string, unknown> };

/** A lookup for names read from a file, where a word such as "constructor" finds nothing. */
const names = <T>(known: Record<string, T> = {}): Partial<Record<string, T>> => Object.assign(Object.create(null), known);

// ---- LaTeX text
const MARKS: Record<string, string> = { "`": "\u0300", "'": "\u0301", "^": "\u0302", "~": "\u0303", "=": "\u0304", u: "\u0306", ".": "\u0307", '"': "\u0308", r: "\u030a", H: "\u030b", v: "\u030c", d: "\u0323", c: "\u0327", k: "\u0328", b: "\u0331" };
const LETTERS = names<string>({ ss: "ß", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", aa: "å", AA: "Å", o: "ø", O: "Ø", l: "ł", L: "Ł", i: "i", j: "j", dh: "ð", DH: "Ð", th: "þ", TH: "Þ", textendash: "–", textemdash: "—", textquoteright: "’", textquoteleft: "‘", textquotedblleft: "“", textquotedblright: "”", textasciitilde: "~", textbackslash: "\\" });
function latex(text: string): string {
  return text
    .replace(/\\([`'^~=."])\s*(?:\{\s*(?:\\([ij])|(\p{L}))\s*\}|\\([ij])(?![A-Za-z])|(\p{L}))/gu, (_, mark, a, b, c, d) => (a ?? b ?? c ?? d) + MARKS[mark])
    .replace(/\\([urHvdckb])(?:\s*\{\s*(?:\\([ij])|(\p{L}))\s*\}|\s+(\p{L})(?!\p{L}))/gu, (_, mark, a, b, c) => (a ?? b ?? c) + MARKS[mark])
    .replace(/\\([A-Za-z]+)(?:\s*\{\}|\s+|(?![A-Za-z]))/gu, (_, name) => LETTERS[name] ?? "")
    .replace(/\\([&%$#_{}])/gu, (_, c) => c === "{" ? "\u0001" : c === "}" ? "\u0002" : c)
    .replace(/\\[\\,;: ]/gu, " ").replace(/[{}]/gu, "").replace(/\u0001/gu, "{").replace(/\u0002/gu, "}")
    .replace(/~/gu, " ").replace(/---/gu, "—").replace(/--/gu, "–").replace(/``/gu, "“").replace(/''/gu, "”")
    .replace(/\s+/gu, " ").trim().normalize("NFC");
}

// ---- BibTeX
/** Splits on a word or sign outside braces. */
function splitOutside(text: string, pattern: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "{") depth++; else if (text[i] === "}") depth--;
    else if (!depth) { pattern.lastIndex = i; const match = pattern.exec(text); if (match?.[0]) { parts.push(text.slice(from, i)); i += match[0].length - 1; from = i + 1; } }
  }
  return [...parts, text.slice(from)];
}
/** "Martin Buber" and "Ludwig van Beethoven" become family name first. A name in braces is an organization and stays whole. */
function bibName(raw: string): string {
  const text = raw.trim();
  if (/^\{[^{}]*\}$/u.test(text)) return latex(text).replace(/,/gu, "");
  const parts = splitOutside(text, /,/uy).map(latex).filter(Boolean);
  if (parts.length > 2) return `${parts[0]}, ${parts.slice(2).join(" ")}, ${parts[1]}`; // "King, Jr., Martin Luther"
  if (parts.length === 2) return parts.join(", ");
  const words = splitOutside(text, /\s+/uy).map(latex).filter(Boolean);
  if (words.length < 2) return words.join("");
  const particle = words.findIndex((word, i) => i > 0 && i < words.length - 1 && /^\p{Ll}/u.test(word)), at = particle < 0 ? words.length - 1 : particle;
  return `${words.slice(at).join(" ")}, ${words.slice(0, at).join(" ")}`;
}
const bibNames = (text = "") => splitOutside(text, /\s+and\s+/iuy).filter(name => name.trim() && name.trim().toLowerCase() !== "others").map(bibName);

/** Where a comment ends, past the braces inside it, and past quoted text when `quotes` is set. Returns -1 when it never closes.
 * A quotation opens after a space or sign and closes before one, so the mark in 5" wide is neither. */
function commentEnd(text: string, from: number, close: string, quotes = false): number {
  let braces = 0, rounds = 0, quoted = -1;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === "\\") i++;
    else if (quoted >= 0) {
      if (c === "{") quoted++; else if (c === "}" && quoted) quoted--;
      else if (c === '"' && !quoted && /^[\s,#})]?$/u.test(text[i + 1] ?? "")) quoted = -1;
    }
    else if (quotes && c === '"' && /[\s,#{(]/u.test(text[i - 1])) quoted = 0;
    else if (!braces && !rounds && c === close) return i + 1;
    else if (c === "{") braces++;
    else if (c === "}") { if (braces) braces--; }
    else if (close === ")" && !braces) { if (c === "(") rounds++; else if (c === ")") rounds--; }
  }
  return -1;
}
/** For places asked about in order: where the line ends if it starts with %, which many programs write for a comment, else 0. */
function commentedLines(text: string): (at: number) => number {
  let end = -1, commented = false;
  return at => {
    while (end < at) { const from = end + 1, next = text.indexOf("\n", from), sign = /[ \t]*%/uy; sign.lastIndex = from; commented = sign.test(text); end = next < 0 ? text.length : next; }
    return commented ? end : 0;
  };
}
/** Which format the text is in, by what comes first. A BibTeX comment or abstract can hold a whole RIS record. */
function isRis(text: string): boolean {
  const ris = text.search(/^[^\S\n]*TY {1,2}-/mu), commented = commentedLines(text);
  if (ris < 0) return false;
  for (const { index } of text.slice(0, ris).matchAll(/(?<![\w.+-])@\s*[A-Za-z]+\s*[{(]/gu)) if (!commented(index)) return false;
  return true;
}
type BibEntry = { type: string; key: string; fields: Partial<Record<string, string>>; broken?: true };
const BROKEN_LIMIT = 20;
/** How far quoted comments may be searched in all. Text that needs more is damaged. */
const QUOTE_SEARCH = 20_000_000;
function bibEntries(text: string): BibEntry[] {
  const entries: BibEntry[] = [], macros = names<string>();
  const start = /@\s*([A-Za-z]+)\s*([{(])/gu;
  let broken = 0, search = QUOTE_SEARCH;
  const never = (type: string) => entries.push({ type, key: `Everything after an @${type} that never closes`, fields: {}, broken: true });
  /** Passes over a comment. BibTeX ends it at the first closing brace, other programs at the end of its quoted text: the later one counts, so nothing in it is read. */
  const pass = (type: string, from: number, close: string): boolean => {
    const plain = commentEnd(text, from, close);
    let end = plain;
    if (text.slice(from, plain < 0 ? undefined : plain).includes('"')) {
      if (search < 0) end = -1;
      else { const later = commentEnd(text, from, close, true); search -= (later < 0 ? text.length : later) - from; end = Math.max(plain, later); }
    }
    if (end < 0) { never(type); return false; }
    // A quotation left open may have taken in a real entry, so one on a line of its own is mentioned.
    if (plain >= 0 && /\n[ \t]*@\s*[A-Za-z]+\s*[{(]/u.test(text.slice(plain, end))) entries.push({ type, key: `Entries between quotation marks in an @${type}`, fields: {}, broken: true });
    start.lastIndex = end;
    return true;
  };
  const commented = commentedLines(text);
  for (let match; (match = start.exec(text));) {
    const line = commented(match.index);
    if (line) { start.lastIndex = line; continue; }
    const type = match[1].toLowerCase(), close = match[2] === "{" ? "}" : ")";
    let at = start.lastIndex, unclosed = false;
    const after = at;
    if (type === "comment") {
      // After one that never closes anything may still be part of it, so none of it is read.
      if (pass(type, at, close)) continue;
      break;
    }
    const space = () => { while (/[\s,]/u.test(text[at] ?? "")) at++; };
    const value = (): string => {
      let out = "";
      for (;;) {
        while (/\s/u.test(text[at] ?? "")) at++;
        const open = text[at];
        if (open === "{" || open === '"') {
          const from = ++at;
          let depth = 0;
          for (; at < text.length; at++) {
            if (text[at] === "\\") { at++; continue; }
            if (!depth && text[at] === (open === "{" ? "}" : '"')) break;
            if (text[at] === "{") depth++; else if (text[at] === "}" && depth) depth--;
          }
          if (at >= text.length) unclosed = true;
          out += text.slice(from, at++);
        } else {
          const bare = /[^\s,#{}()"]*/uy; bare.lastIndex = at;
          const word = bare.exec(text)![0]; at += word.length;
          out += macros[word.toLowerCase()] ?? word;
        }
        while (/\s/u.test(text[at] ?? "")) at++;
        if (text[at] !== "#") return out;
        at++;
      }
    };
    if (type === "preamble") {
      value();
      while (/\s/u.test(text[at] ?? "")) at++;
      // Not written as a preamble should be: pass over it as if it were a comment.
      if (!unclosed && text[at] === close) { start.lastIndex = at + 1; continue; }
      if (pass(type, after, close)) continue;
      break;
    }
    const fields = names<string>();
    let key = "";
    if (type !== "string") { const name = /\s*([^\s,{}()=]*)\s*,/uy; name.lastIndex = at; const found = name.exec(text); if (found) { key = found[1]; at = name.lastIndex; } }
    for (space(); at < text.length && text[at] !== close; space()) {
      const name = /([\w:.+/-]+)\s*=/uy; name.lastIndex = at;
      const found = name.exec(text);
      if (!found) break;
      at = name.lastIndex;
      const made = value();
      if (type === "string") macros[found[1].toLowerCase()] = made; else fields[found[1].toLowerCase()] ??= made;
    }
    // A value that never closes would swallow the entries after it, so reading starts again just past its opening.
    if (unclosed) {
      if (type !== "string") entries.push({ type, key, fields: {}, broken: true });
      if (++broken >= BROKEN_LIMIT) break;
      start.lastIndex = after;
      continue;
    }
    start.lastIndex = Math.max(at, start.lastIndex);
    if (type !== "string") entries.push({ type, key, fields });
  }
  return entries;
}
const BIB_KINDS = names<CitationKind>({
  book: "book", mvbook: "book", booklet: "book", collection: "book", mvcollection: "book", proceedings: "book", reference: "book", phdthesis: "book", mastersthesis: "book", thesis: "book", techreport: "book", report: "book",
  inbook: "chapter", incollection: "chapter", inproceedings: "chapter", conference: "chapter", inreference: "chapter", article: "article", online: "web", electronic: "web", www: "web", webpage: "web",
});
function fromBib({ type, key, fields: f, broken }: BibEntry): Draft {
  if (broken) return { label: key || type, kind: null, fields: {} };
  const get = (...options: string[]) => { for (const name of options) { const text = f[name] && latex(f[name]); if (text) return text; } return undefined; };
  const titled = (main?: string, sub?: string) => main && sub ? `${main}${/[?!:]$/u.test(main) ? "" : ":"} ${sub}` : main;
  const title = titled(get("title"), get("subtitle")), series = get("series"), number = get("number");
  const kind = BIB_KINDS[type] ?? (type === "misc" || type === "unpublished" ? get("url", "howpublished")?.includes("http") ? "web" : null : null);
  return { label: title ?? key, kind, fields: {
    title, authors: bibNames(f.author), editors: bibNames(f.editor), translators: bibNames(f.translator),
    year: /\d{4}/u.exec(f.year ?? f.date ?? "")?.[0], publisher: get("publisher", "school", "institution", "organization"), place: get("address", "location"), edition: get("edition"),
    series: series && [series, number].filter(Boolean).join(" "), isbn: get("isbn"),
    containerTitle: kind === "article" ? titled(get("journaltitle", "journal"), get("journalsubtitle")) : titled(get("booktitle", "maintitle"), get("booksubtitle")),
    volume: get("volume"), issue: get("issue") ?? number, pages: get("pages"), doi: get("doi"),
    url: /https?:\/\/[^\s{}]+/u.exec(f.url ?? f.howpublished ?? "")?.[0].replace(/\\([%&_#])/gu, "$1"), accessed: get("urldate"), siteName: get("organization", "publisher"),
  } };
}

// ---- RIS
const RIS_KINDS = names<CitationKind>({ BOOK: "book", EBOOK: "book", EDBOOK: "book", THES: "book", RPRT: "book", CHAP: "chapter", ECHAP: "chapter", CPAPER: "chapter", JOUR: "article", EJOUR: "article", MGZN: "article", NEWS: "article", ELEC: "web", BLOG: "web", WEB: "web" });
function risEntries(text: string): Draft[] {
  const drafts: Draft[] = [];
  let type = "", tags = names<string[]>(), last = "";
  const finish = () => {
    if (!type) return;
    const all = (...options: string[]) => options.flatMap(name => tags[name] ?? []), one = (...options: string[]) => all(...options)[0];
    const kind = RIS_KINDS[type] ?? null, title = one("TI", "T1", "CT"), from = one("SP"), to = one("EP");
    const day = /^(\d{4})[/-](\d{2})[/-](\d{2})/u.exec(one("Y2") ?? "");
    drafts.push({ label: title ?? one("ID") ?? type, kind, fields: {
      title, authors: all("AU", "A1"), editors: all("ED", "A2"), translators: all("TA", "A4"), year: /\d{4}/u.exec(one("PY", "Y1", "DA") ?? "")?.[0],
      publisher: one("PB"), place: one("CY", "PP"), edition: one("ET"), series: kind === "chapter" ? one("T3") : one("T3", "T2"), isbn: one("SN"),
      containerTitle: kind === "article" ? one("T2", "JF", "JO", "JA") : one("T2", "BT"), volume: one("VL"), issue: one("IS"),
      pages: from && to && !/[-–]/u.test(from) && from !== to ? `${from}-${to}` : from, doi: one("DO"), url: one("UR"), accessed: day ? day.slice(1).join("-") : undefined, siteName: one("T2", "PB"),
    } });
    type = ""; tags = names(); last = "";
  };
  for (const line of text.split(/\r\n|[\n\r]/u)) {
    const match = /^\s*([A-Z][A-Z0-9]) {1,2}-(?: (.*)|\s*)$/u.exec(line);
    if (!match) { if (last && type && line.trim()) tags[last]![tags[last]!.length - 1] += ` ${line.trim()}`; continue; }
    const [, tag, raw = ""] = match, value = raw.trim();
    if (tag === "TY") { finish(); type = value.toUpperCase() || "GEN"; }
    else if (tag === "ER") finish();
    else if (type && value) { (tags[tag] ??= []).push(value); last = tag; } else last = "";
  }
  finish();
  return drafts;
}

// ---- Both
const KEPT: Record<CitationKind, readonly string[]> = {
  book: ["editors", "translators", "publisher", "place", "edition", "series", "isbn"],
  chapter: ["containerTitle", "editors", "translators", "pages", "publisher", "place", "edition", "series", "isbn", "doi"],
  article: ["containerTitle", "volume", "issue", "pages", "doi"],
  web: ["url", "accessed", "siteName"],
};
export function readPastedCitations(input: string): PastedCitations {
  const text = input.slice(0, PASTE_LIMIT).replace(/^\ufeff/u, "").replace(/\r\n?/gu, "\n"), result: PastedCitations = { records: [], skipped: [], dropped: [] };
  const drafts = isRis(text) ? risEntries(text) : bibEntries(text).map(fromBib);
  for (const { label, kind, fields } of drafts) {
    if (!kind) { result.skipped.push(label); continue; }
    const raw: Record<string, unknown> = { kind, ...Object.fromEntries(["title", "authors", "year", ...KEPT[kind]].map(name => [name, fields[name]])) };
    if (typeof raw.doi === "string") raw.doi = raw.doi.replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/iu, "");
    // Catalogs list several ISBNs in one field. The first is the one cited.
    if (typeof raw.isbn === "string") raw.isbn = /(?:97[89][-\s]?)?(?:\d[-\s]?){9}[\dXx]/u.exec(raw.isbn)?.[0] ?? raw.isbn;
    if (typeof raw.pages === "string") raw.pages = raw.pages.replace(/\s*[–—]\s*/gu, "-");
    let made = normalizeCitation(raw);
    const bad = made.issues.flatMap(issue => issue.field ? [issue.field] : []);
    if (!made.record && !bad.some(field => field === "title" || field === "kind" || field === "record")) {
      for (const field of bad) delete raw[field];
      made = normalizeCitation(raw);
      if (made.record) result.dropped.push({ title: made.record.title, fields: [...new Set(bad)] });
    }
    if (made.record) result.records.push(made.record); else result.skipped.push(label);
  }
  return result;
}
