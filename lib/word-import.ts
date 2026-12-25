// Reads a Word .docx manuscript into project articles (#167). Runs in the browser and in Node, so
// the file never leaves the person's device: only the articles they choose are saved.
// Text is kept exactly as stored, in logical order. Nothing in the file is run or fetched.
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { inspectIntroDocument, type IntroNode } from "./chapter-intro-document";
import { serializeFootnoteDocument } from "./footnote-format";
import { footnoteBodyLimit, footnoteLimit, footnoteNode } from "./manuscript-footnotes";

export const WORD_FILE_BYTES = 20_000_000;
const PART_BYTES = 40_000_000, ENTRY_LIMIT = 10_000;

export type WordBlock = IntroNode & { headingLevel?: number };
export type WordManuscript = { title: string; blocks: WordBlock[]; /** Plain sentences about anything that was changed or left out. */ notes: string[] };
export type WordArticle = { title: string; document: IntroNode; count: number; footnotes: number; problem: string | null };
export type WordResult = { manuscript: WordManuscript; error?: undefined } | { manuscript?: undefined; error: string };

const unreadable = "This file could not be read. Open it in Word, save it as .docx, and try again.";
class Unreadable extends Error {}

/* ---- the .docx package: a ZIP file, read through its central directory ---- */
type Entry = { method: number; size: number; start: number };
function packageParts(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), names = new TextDecoder();
  let end = bytes.length - 22;
  for (const stop = Math.max(0, end - 65_535); end >= stop && view.getUint32(end, true) !== 0x06054b50; end--);
  if (end < 0 || view.getUint32(end, true) !== 0x06054b50) throw new Unreadable();
  const total = view.getUint16(end + 10, true), parts = new Map<string, Entry>();
  if (total > ENTRY_LIMIT) throw new Unreadable();
  for (let i = 0, at = view.getUint32(end + 16, true); i < total; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Unreadable();
    const nameLength = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
    const name = names.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    // Two parts with one name could show different text to different programs.
    if (parts.has(name) || view.getUint16(at + 8, true) & 1 || view.getUint32(local, true) !== 0x04034b50) throw new Unreadable();
    parts.set(name, { method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), start: local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true) });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return parts;
}
async function partBytes(bytes: Uint8Array, entry: Entry): Promise<Uint8Array> {
  if (entry.start + entry.size > bytes.length) throw new Unreadable();
  const raw = bytes.slice(entry.start, entry.start + entry.size);
  if (entry.method === 0) return raw;
  if (entry.method !== 8) throw new Unreadable();
  // The size a file declares is not trusted: stop as soon as the real one passes the limit.
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((length += value.length) > PART_BYTES) { await reader.cancel(); throw new Unreadable(); }
    chunks.push(value);
  }
  const whole = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) { whole.set(chunk, at); at += chunk.length; }
  return whole;
}

/* ---- XML ---- */
type Element = { name: string; attrs: Record<string, string>; children: Element[]; text: string };
const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: "", parseTagValue: false, parseAttributeValue: false, trimValues: false, processEntities: false, ignoreDeclaration: true, ignorePiTags: true });
const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text: string) => text.replace(/&(?:#x([\da-f]{1,6})|#(\d{1,7})|(amp|lt|gt|quot|apos));/giu, (whole, hex, decimal, word) => {
  if (word) return named[word.toLowerCase()];
  const code = hex ? parseInt(hex, 16) : Number(decimal);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
});
function toElements(nodes: unknown[]): Element[] {
  return nodes.map(node => {
    const record = node as Record<string, unknown>, name = Object.keys(record).find(key => key !== ":@") ?? "";
    if (name === "#text") return { name, attrs: {}, children: [], text: decode(String(record[name])) };
    const attrs = Object.fromEntries(Object.entries((record[":@"] ?? {}) as Record<string, string>).map(([key, value]) => [key, decode(String(value))]));
    return { name, attrs, children: toElements(record[name] as unknown[]), text: "" };
  });
}
function parseXml(bytes: Uint8Array): Element {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  const text = new TextDecoder(utf16).decode(bytes);
  // Word never writes a document type, and one can define endless text.
  if (/<!(?:DOCTYPE|ENTITY)/iu.test(text) || XMLValidator.validate(text) !== true) throw new Unreadable();
  const root = toElements(parser.parse(text) as unknown[]).find(element => element.name !== "#text");
  if (!root) throw new Unreadable();
  return root;
}
const child = (element: Element | undefined, name: string) => element?.children.find(item => item.name === name);
const all = (element: Element | undefined, name: string) => element?.children.filter(item => item.name === name) ?? [];
const val = (element: Element | undefined) => element?.attrs["w:val"];
/** Word's on/off properties: present means on, unless the value says otherwise. Absent is undefined. */
const on = (element: Element | undefined) => element ? !["0", "false", "off", "none"].includes(val(element) ?? "1") : undefined;

/* ---- styles and numbering ---- */
type Look = { bold?: boolean; italic?: boolean; underline?: boolean; hidden?: boolean };
type Style = { level?: number; isTitle: boolean; isContents: boolean; numId?: string; ilvl?: number; look: Look };
function look(properties: Element | undefined): Look {
  // Hebrew and Arabic runs carry their own bold and italic settings.
  const rtl = on(child(properties, "w:rtl"));
  return { bold: on(child(properties, rtl ? "w:bCs" : "w:b")), italic: on(child(properties, rtl ? "w:iCs" : "w:i")), underline: on(child(properties, "w:u")), hidden: on(child(properties, "w:vanish")) };
}
const over = (base: Look, top: Look): Look => ({ bold: top.bold ?? base.bold, italic: top.italic ?? base.italic, underline: top.underline ?? base.underline, hidden: top.hidden ?? base.hidden });
const outline = (properties: Element | undefined) => { const level = Number(val(child(properties, "w:outlineLvl")) ?? NaN); return level >= 0 && level <= 8 ? level + 1 : undefined; };
function readStyles(root: Element | undefined) {
  const byId = new Map(all(root, "w:style").map(style => [style.attrs["w:styleId"], style])), done = new Map<string, Style>();
  const read = (id: string | undefined, depth = 0): Style => {
    const found = id === undefined ? undefined : byId.get(id);
    if (id === undefined || depth > 20) return { isTitle: false, isContents: false, look: {} };
    const kept = done.get(id);
    if (kept) return kept;
    // Some programs leave out the style sheet but still use Word's own style ids.
    const name = (val(child(found, "w:name")) ?? id.replace(/^Heading(\d)$/u, "heading $1")).toLowerCase();
    const parent = read(val(child(found, "w:basedOn")), depth + 1), paragraph = child(found, "w:pPr"), number = child(paragraph, "w:numPr");
    const heading = /^heading ([1-9])$/u.exec(name);
    const style: Style = {
      level: heading ? Number(heading[1]) : outline(paragraph) ?? parent.level, isTitle: name === "title" || parent.isTitle, isContents: /^toc (?:\d|heading)$/u.test(name) || parent.isContents,
      numId: val(child(number, "w:numId")) ?? parent.numId, ilvl: Number(val(child(number, "w:ilvl")) ?? parent.ilvl ?? 0), look: over(parent.look, look(child(found, "w:rPr"))),
    };
    done.set(id, style);
    return style;
  };
  return read;
}
type ListKind = { type: "bulletList" | "orderedList"; listStyle?: "decimal" | "lower-alpha" | "upper-alpha"; start: number };
function readNumbering(root: Element | undefined) {
  const abstracts = new Map(all(root, "w:abstractNum").map(item => [item.attrs["w:abstractNumId"], item])), nums = new Map(all(root, "w:num").map(item => [item.attrs["w:numId"], item]));
  return (numId: string, ilvl: number): ListKind | null => {
    if (numId === "0") return null;
    const num = nums.get(numId), at = (item: Element) => item.attrs["w:ilvl"] === String(ilvl);
    const override = all(num, "w:lvlOverride").find(at), level = child(override, "w:lvl") ?? all(abstracts.get(val(child(num, "w:abstractNumId")) ?? ""), "w:lvl").find(at);
    const format = val(child(level, "w:numFmt")) ?? "decimal", start = Number(val(child(override, "w:startOverride")) ?? val(child(level, "w:start")) ?? 1);
    if (format === "bullet") return { type: "bulletList", start: 1 };
    if (format === "none") return null;
    return { type: "orderedList", listStyle: format === "lowerLetter" ? "lower-alpha" : format === "upperLetter" ? "upper-alpha" : "decimal", start: start > 0 && start < 10_000 ? start : 1 };
  };
}

/* ---- text ---- */
const wrappers = new Set(["w:hyperlink", "w:ins", "w:moveTo", "w:smartTag", "w:sdt", "w:sdtContent", "w:customXml", "w:fldSimple", "w:bdo", "w:dir"]);
const same = (a: IntroNode["marks"], b: IntroNode["marks"]) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
function addText(content: IntroNode[], text: string, style: Look) {
  if (!text) return;
  const marks = [style.bold && "bold", style.italic && "italic", style.underline && "underline"].filter((mark): mark is string => Boolean(mark)).map(type => ({ type }));
  const last = content.at(-1);
  // Word splits one phrase into many pieces. Put equal neighbours back together.
  if (last?.type === "text" && same(last.marks, marks)) last.text += text;
  else content.push({ type: "text", text, ...(marks.length ? { marks } : {}) });
}

export async function readWordManuscript(bytes: Uint8Array): Promise<WordResult> {
  if (bytes.length > WORD_FILE_BYTES) return { error: `This file is larger than ${WORD_FILE_BYTES / 1_000_000} MB. Remove its pictures, or split it into smaller files.` };
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) return { error: "This is an older or password-protected Word file. Save it as .docx without a password, and try again." };
  try { return { manuscript: await read(bytes) }; }
  catch { return { error: unreadable }; }
}

async function read(bytes: Uint8Array): Promise<WordManuscript> {
  const parts = packageParts(bytes);
  const xml = async (name: string) => { const entry = parts.get(name); return entry && parseXml(await partBytes(bytes, entry)); };
  // The package names its main document. Other parts sit beside it.
  const main = all(await xml("_rels/.rels"), "Relationship").find(item => item.attrs.Type?.endsWith("/officeDocument"))?.attrs.Target?.replace(/^\//u, "") ?? "word/document.xml";
  const folder = main.slice(0, main.lastIndexOf("/") + 1);
  const [root, styleSheet, numberSheet, footnoteSheet, endnoteSheet, commentSheet] = await Promise.all([xml(main), ...["styles", "numbering", "footnotes", "endnotes", "comments"].map(name => xml(`${folder}${name}.xml`))]);
  const body = child(root, "w:body");
  if (!body) throw new Unreadable();
  const styleOf = readStyles(styleSheet), listOf = readNumbering(numberSheet);
  const left = { pictures: 0, symbols: 0, equations: 0, tables: 0, contents: false, changes: false, comments: all(commentSheet, "w:comment").length > 0, notes: 0 };
  const noteText = new Map<string, string>();

  function inline(element: Element, content: IntroNode[], base: Look, inNote = false) {
    for (const item of element.children) {
      if (item.name === "w:r") run(item, content, base, inNote);
      else if (item.name === "w:del" || item.name === "w:moveFrom") left.changes = true;
      else if (item.name === "m:oMath" || item.name === "m:oMathPara") left.equations++;
      else if (wrappers.has(item.name)) { if (item.name === "w:ins" || item.name === "w:moveTo") left.changes = true; inline(item, content, base, inNote); }
    }
  }
  function run(element: Element, content: IntroNode[], base: Look, inNote: boolean) {
    const properties = child(element, "w:rPr"), style = over(over(base, styleOf(val(child(properties, "w:rStyle"))).look), look(properties));
    if (style.hidden) return;
    for (const item of element.children) {
      if (item.name === "w:t") addText(content, item.children.map(text => text.text).join(""), style);
      else if (item.name === "w:tab" || item.name === "w:ptab") addText(content, "\t", style);
      else if (item.name === "w:noBreakHyphen") addText(content, "\u2011", style);
      else if (item.name === "w:softHyphen") addText(content, "\u00ad", style);
      else if (item.name === "w:cr" || (item.name === "w:br" && !["page", "column"].includes(item.attrs["w:type"] ?? ""))) content.push({ type: "hardBreak" });
      else if (item.name === "w:sym") left.symbols++;
      else if (["w:drawing", "w:pict", "w:object", "mc:AlternateContent"].includes(item.name)) left.pictures++;
      else if (!inNote && (item.name === "w:footnoteReference" || item.name === "w:endnoteReference")) {
        const note = noteText.get(`${item.name === "w:footnoteReference" ? "f" : "e"}${item.attrs["w:id"]}`);
        if (note) content.push({ type: footnoteNode, attrs: { body: note } }); else left.notes++;
      }
    }
  }
  /** Every paragraph inside, in order, through tables and content controls. */
  function* paragraphs(element: Element, inTable = false): Generator<{ paragraph: Element; inTable: boolean }> {
    for (const item of element.children) {
      if (item.name === "w:p") yield { paragraph: item, inTable };
      else if (item.name === "w:tbl") { left.tables++; yield* paragraphs(item, true); }
      else if (item.name === "w:tr" || item.name === "w:tc" || wrappers.has(item.name)) yield* paragraphs(item, inTable);
    }
  }
  for (const [key, sheet, name] of [["f", footnoteSheet, "w:footnote"], ["e", endnoteSheet, "w:endnote"]] as const) for (const note of all(sheet, name)) {
    if (note.attrs["w:type"] && note.attrs["w:type"] !== "normal") continue;
    const content = [...paragraphs(note)].map(({ paragraph }) => { const row: IntroNode[] = []; inline(paragraph, row, {}, true); return { type: "paragraph", content: row }; });
    noteText.set(`${key}${note.attrs["w:id"]}`, serializeFootnoteDocument({ type: "doc", content }));
  }

  const blocks: WordBlock[] = [], open: { ilvl: number; numId: string; kind: ListKind; list: IntroNode }[] = [], used = new Map<string, number>();
  let title = "";
  for (const { paragraph, inTable } of paragraphs(body)) {
    const properties = child(paragraph, "w:pPr"), style = styleOf(val(child(properties, "w:pStyle"))), content: IntroNode[] = [];
    // Word's own contents page: page numbers that would be wrong here.
    if (style.isContents) { left.contents = true; continue; }
    const level = inTable ? undefined : outline(properties) ?? style.level;
    // A heading or title style is bold by itself. Keep only emphasis the writer added.
    inline(paragraph, content, level || style.isTitle ? {} : style.look);
    if (!content.some(node => node.type !== "text" && node.type !== "hardBreak" || node.text?.trim())) { if (!inTable) open.length = 0; continue; }
    if (style.isTitle && !title && !blocks.length) {
      title = plain(content);
      if (title.length <= 200 && !content.some(node => node.type === footnoteNode)) continue;
    }
    const block: IntroNode = { type: "paragraph", content };
    const number = child(properties, "w:numPr"), numId = val(child(number, "w:numId")) ?? style.numId, ilvl = Number(val(child(number, "w:ilvl")) ?? style.ilvl ?? 0);
    const kind = level || inTable || numId === undefined ? null : listOf(numId, ilvl);
    if (!kind || numId === undefined) { open.length = 0; blocks.push(level ? { ...block, headingLevel: level } : block); continue; }
    while (open.length && (open.at(-1)!.ilvl > ilvl || (open.at(-1)!.ilvl === ilvl && (open.at(-1)!.numId !== numId || open.at(-1)!.kind.type !== kind.type)))) open.pop();
    const item: IntroNode = { type: "listItem", content: [block] }, counter = `${numId}:${ilvl}`;
    // An item one level up starts the lists below it again.
    for (const key of used.keys()) if (key.startsWith(`${numId}:`) && Number(key.split(":")[1]) > ilvl) used.delete(key);
    const position = (used.get(counter) ?? kind.start - 1) + 1;
    used.set(counter, position);
    if (open.at(-1)?.ilvl === ilvl) { open.at(-1)!.list.content!.push(item); continue; }
    // A numbered list that continues after a paragraph keeps its count.
    const list: IntroNode = { type: kind.type, ...(kind.type === "orderedList" ? { attrs: { listStyle: kind.listStyle, start: position } } : {}), content: [item] };
    const parent = open.at(-1);
    // Articles hold lists a few levels deep. Deeper items join the last level.
    if (parent && open.length >= 4) { parent.list.content!.push(item); continue; }
    if (parent) parent.list.content!.at(-1)!.content!.push(list); else blocks.push(list);
    open.push({ ilvl, numId, kind, list });
  }
  const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
  const notes = [
    left.pictures && `${many(left.pictures, "picture or text box was", "pictures or text boxes were")} left out.`,
    left.tables && `${many(left.tables, "table was", "tables were")} turned into plain paragraphs, one for each cell paragraph.`,
    left.equations && `${many(left.equations, "equation was", "equations were")} left out.`,
    left.symbols && `${many(left.symbols, "special symbol was", "special symbols were")} left out.`,
    left.notes && `${many(left.notes, "footnote had", "footnotes had")} no text and ${left.notes === 1 ? "was" : "were"} left out.`,
    left.contents && "The contents page was left out.",
    left.changes && "Tracked changes were accepted.",
    left.comments && "Comments were left out.",
  ].filter((note): note is string => Boolean(note));
  return { title, blocks, notes };
}

/* ---- articles ---- */
const plain = (content: IntroNode[]) => content.map(node => node.type === "text" ? node.text : node.type === "hardBreak" ? " " : "").join("").replace(/\s+/gu, " ").trim();
/** The highest heading level in the manuscript, and how many headings use it. */
export function mainHeadings(manuscript: WordManuscript): { level: number; count: number } {
  const levels = manuscript.blocks.flatMap(block => block.headingLevel ?? []), level = levels.length ? Math.min(...levels) : 0;
  return { level, count: levels.filter(item => item === level).length };
}
function finish(title: string, blocks: WordBlock[], topLevel: number, limit: number): WordArticle {
  const document: IntroNode = { type: "doc", content: blocks.map(({ headingLevel, ...block }) => headingLevel ? { ...block, type: "heading", attrs: { level: headingLevel <= topLevel ? 2 : 3 } } : block) };
  const footnotes: string[] = [];
  (function walk(node: IntroNode) { if (node.type === footnoteNode) footnotes.push(node.attrs?.body ?? ""); node.content?.forEach(walk); })(document);
  const made = inspectIntroDocument(JSON.stringify(document)), size = made.ok ? made.count : 0, shown = (count: number) => count.toLocaleString("en-US");
  const problem = footnotes.length > footnoteLimit ? `It has ${shown(footnotes.length)} footnotes. An article can hold ${footnoteLimit}.`
    : footnotes.some(note => note.length > footnoteBodyLimit) ? "One of its footnotes is too long."
    : !made.ok ? made.reason === "empty" ? "It has no text." : "It is too long for one article."
    : size > limit ? `It has ${shown(size)} characters. Your limit is ${shown(limit)}.` : null;
  return { title, document: made.ok ? made.document : document, count: size, footnotes: footnotes.length, problem };
}
/** One article for each main heading, or the whole manuscript as one. No text is dropped either way. */
export function wordArticles(manuscript: WordManuscript, options: { split: boolean; fileName: string; limit: number }): WordArticle[] {
  const { level } = mainHeadings(manuscript), fallback = (manuscript.title || options.fileName.replace(/\.docx$/iu, "").trim() || "Imported manuscript").slice(0, 200);
  if (!options.split || !level) return manuscript.blocks.length ? [finish(fallback, manuscript.blocks, level, options.limit)] : [];
  const groups: { title: string; blocks: WordBlock[] }[] = [];
  for (const block of manuscript.blocks) {
    if (block.headingLevel !== level) { if (!groups.length) groups.push({ title: fallback, blocks: [] }); groups.at(-1)!.blocks.push(block); continue; }
    const title = plain(block.content ?? []), notes = (block.content ?? []).filter(node => node.type === footnoteNode);
    // A very long heading stays whole in the text. A footnote on a heading moves to the first line.
    if (title.length > 200 || !title) groups.push({ title: title.slice(0, 199).trimEnd() + (title ? "…" : fallback.slice(0, 199)), blocks: [{ type: "paragraph", content: block.content }] });
    else groups.push({ title, blocks: notes.length ? [{ type: "paragraph", content: notes }] : [] });
  }
  for (const { blocks: rows } of groups) if (rows.length > 1 && rows[0].content?.every(node => node.type === footnoteNode) && rows[1].content && ["paragraph", "heading"].includes(rows[1].type)) {
    const [first, second] = rows.splice(0, 2);
    rows.unshift({ ...second, content: [...first.content!, ...second.content!] });
  }
  // A heading with nothing under it, such as a part title, keeps its words as its text.
  return groups.map(({ title, blocks }) => {
    const bare = blocks.every(block => block.content?.every(node => node.type === footnoteNode));
    return finish(title, bare ? [{ type: "paragraph", content: [{ type: "text", text: title }, ...blocks.flatMap(block => block.content ?? [])] }] : blocks, level + 1, options.limit);
  });
}
