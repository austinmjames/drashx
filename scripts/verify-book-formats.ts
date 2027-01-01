// Contents page, indexes, Word and EPUB packages (#193, #195, #196, #197, #198). Synthetic data only.
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { XMLValidator } from "fast-xml-parser";
import { parseIndexTerms, withBookApparatus } from "../lib/book-apparatus";
import { composeProjectEpub } from "../lib/epub-export";
import { parseMarkup } from "../lib/print-markup";
import { sectionsForPrint } from "../lib/project-export-content";
import { parseExportOptions } from "../lib/project-export-options";
import { composeProjectWord } from "../lib/word-export";
import { writeZip } from "../lib/zip-writer";
import { bookData, bookOptions } from "./book-formats-fixture";

// Reads through the central directory, as real readers do.
function unzip(file: Buffer) {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const out = new Map<string, Buffer>();
  for (let i = 0, at = file.readUInt32LE(end + 16); i < file.readUInt16LE(end + 10); i++) {
    const nameLength = file.readUInt16LE(at + 28), offset = file.readUInt32LE(at + 42), size = file.readUInt32LE(at + 20);
    const start = offset + 30 + file.readUInt16LE(offset + 26);
    const raw = file.subarray(start, start + size);
    out.set(file.toString("ascii", at + 46, at + 46 + nameLength), file.readUInt16LE(at + 10) ? inflateRawSync(raw) : raw);
    at += 46 + nameLength;
  }
  return out;
}
const wellFormed = (name: string, data: string) => assert.equal(XMLValidator.validate(data), true, `${name} is well-formed XML`);

async function main() {
  // Options: older presets are unchanged, invalid values are refused.
  const books = [{ id: 1, title: "Genesis", chapterCount: 50, sort: 1, work: 1, language: "he" }, { id: 2, title: "Matthew", chapterCount: 28, sort: 2, work: 2, language: "grc" }];
  const { contentsPage: _c, referenceIndex: _r, subjectTerms: _s, authorTerms: _a, ...older } = bookOptions;
  void [_c, _r, _s, _a];
  assert.deepEqual(parseExportOptions(older, books), older);
  assert.deepEqual(parseExportOptions(bookOptions, books), bookOptions);
  assert.equal(typeof parseExportOptions({ ...bookOptions, contentsPage: "yes" }, books), "string");
  assert.equal(typeof parseExportOptions({ ...bookOptions, subjectTerms: "x".repeat(8001) }, books), "string");

  const plain = sectionsForPrint(bookData, bookOptions);
  assert.deepEqual(withBookApparatus(plain, {}), plain, "nothing is added unless chosen");
  const sections = withBookApparatus(plain, bookOptions);
  const titled = (title: string) => sections.find(section => section.title === title)!;
  const rows = (title: string) => titled(title).blocks.slice(1).map(block => /<span>(.*?)<\/span>/u.exec(block.html)![1]);
  assert.equal(sections.findIndex(section => section.title === "Contents"), 2, "contents follow the title and copyright pages");
  assert.deepEqual(rows("Contents"), ["Dedication", "Project introduction", "Genesis", "Genesis 1", "Genesis 2", "Matthew", "Matthew 1", "Scripture index", "Subject index", "Author index"]);
  assert.deepEqual(rows("Scripture index"), ["Genesis 1:31-2:3", "Genesis 2:1-3", "Genesis 5:1", "Exodus 20:8", "John 1:1"], "canonical order; footnotes count, verse headings do not");
  assert.deepEqual(rows("Subject index"), ["Rest", "Sabbath"], "aliases merge, pointed Hebrew matches, unused terms are left out");
  assert.deepEqual(rows("Author index"), ["Buber, Martin"]);
  assert.deepEqual(parseIndexTerms(" A ; b;; \n\na\nC"), [{ label: "A", aliases: ["A", "b"] }, { label: "C", aliases: ["C"] }]);
  assert.deepEqual(rows("Subject index").length, 2);
  // Sub-terms sit under their own term and list only what mentions both.
  const subs = parseIndexTerms("- Loose\nSabbath; Shabbat\n- rest\n– Sabbath theme\n- REST\nRest\nsabbath\n- again");
  assert.deepEqual(subs.map(term => [term.label, term.parent]), [["Loose", undefined], ["Sabbath", undefined], ["rest", 1], ["Sabbath theme", 1], ["Rest", undefined], ["again", 1]]);
  const nested = withBookApparatus(plain, { subjectTerms: "Sabbath; Shabbat\n- theme\n- again\n- Buber\nMatthew\n- again" }).at(-1)!;
  assert.deepEqual(nested.blocks.slice(1).map(block => /depth-(\d)"><span>(.*?)<\/span>/u.exec(block.html)!.slice(1)), [["1", "Sabbath"], ["2", "again"], ["2", "theme"]], "a sub-term elsewhere in the book is not listed");
  const nestedWord = unzip(await composeProjectWord(withBookApparatus(plain, { subjectTerms: "Sabbath; Shabbat\n- again" }), bookOptions, "Synthetic")).get("word/document.xml")!.toString();
  assert.match(nestedWord, /<w:ind w:left="360"\/><\/w:pPr><w:r><w:t xml:space="preserve">again: Genesis 2/u);
  // Terms are literal text, never patterns, and never match inside words.
  const odd = withBookApparatus(plain, { subjectTerms: "Rea\n(.*)\nplainly" });
  assert.deepEqual(odd.at(-1)!.blocks.slice(1).map(b => /<span>(.*?)<\/span>/u.exec(b.html)![1]), ["plainly"]);

  assert.deepEqual(parseMarkup('a &amp; b<br><p class="x">c<em>d</em></p>'), ["a & b", { tag: "br", attrs: {}, children: [] }, { tag: "p", attrs: { class: "x" }, children: ["c", { tag: "em", attrs: {}, children: ["d"] }] }]);
  assert.throws(() => writeZip([{ path: "../x", data: "" }]));

  const map = { title: "Map", folio: "arabic" as const, startOnRecto: true, blocks: [{ html: '<h1>Map</h1>', notes: [] }, { html: '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Levant &amp; coast" viewBox="0 0 40 20"><rect width="100%" height="100%" fill="#e9e9e9"/><path d="M0 0L9 9" stroke="#999"/></svg>', notes: [] }] };
  const word = unzip(await composeProjectWord([...sections, map], bookOptions, "Synthetic"));
  for (const [name, data] of word) if (!name.endsWith(".png")) wellFormed(name, data.toString());
  const document = word.get("word/document.xml")!.toString(), notes = word.get("word/footnotes.xml")!.toString();
  const references = [...document.matchAll(/w:footnoteReference w:id="(\d+)"/gu)].map(match => match[1]);
  assert.deepEqual(references, ["1", "2"]);
  assert.match(notes, /w:id="1".*Compare John 1:1\..*w:id="2".*Commentary /u);
  assert.match(document.replace(/<[^>]+>/gu, ""), /John 1:1: Genesis 1/u, "index rows separate the entry from its places");
  assert.match(notes, /<w:i\/><w:iCs\/><\/w:rPr><w:t xml:space="preserve">note</u);
  assert.match(document, /<w:rtl\/><w:lang w:bidi="he-IL"\/><\/w:rPr><w:t xml:space="preserve">בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים</u, "cantillation survives byte for byte");
  assert.match(document, /&amp; more &lt;plainly&gt;/u);
  assert.match(document, /<w:pStyle w:val="Quote"\/>/u);
  assert.match(document, /r:embed="rImage1"/u);
  assert.deepEqual([...word.get("word/media/image1.png")!.subarray(1, 4)], [...Buffer.from("PNG")]);
  assert.match(word.get("word/numbering.xml")!.toString(), /<w:start w:val="3"\/>/u);

  const file = composeProjectEpub([...sections, map], bookOptions, "Synthetic", new Date(0));
  assert.equal(file.toString("ascii", 30, 58), "mimetypeapplication/epub+zip", "mimetype is first and stored");
  assert.deepEqual(file, composeProjectEpub([...sections, map], bookOptions, "Synthetic", new Date(0)), "deterministic");
  const epub = unzip(file);
  const ids = new Map<string, Set<string>>();
  for (const [name, data] of epub) if (/\.(xhtml|opf|xml)$/u.test(name)) { wellFormed(name, data.toString()); ids.set(name, new Set([...data.toString().matchAll(/ id="([^"]+)"/gu)].map(match => match[1]))); }
  // Every internal link resolves to a packaged file and an existing anchor.
  let links = 0;
  for (const [name, data] of epub) if (name.endsWith(".xhtml")) for (const [, href] of data.toString().matchAll(/<a [^>]*href="([^"]+)"/gu)) {
    const url = new URL(href, `https://x/${name}`), target = url.pathname.slice(1);
    assert(epub.has(target), `${name} links to ${href}`);
    if (url.hash) assert(ids.get(target)!.has(url.hash.slice(1)), `${name} anchor ${href}`);
    links++;
  }
  assert(links > 20);
  const opf = epub.get("EPUB/package.opf")!.toString();
  assert.match(opf, /<dc:language>he<\/dc:language>/u);
  assert.match(opf, /properties="svg"/u);

  // Tables (#284) stay tables: headings, mixed directions, empty cells and footnotes.
  const cell = (type: string, text: string, note?: string) => ({ type, content: [{ type: "paragraph", ...(text ? { content: [{ type: "text", text }, ...(note ? [{ type: "footnoteReference", attrs: { number: 1, body: note } }] : [])] } : {}) }] });
  const tableRow = (...content: unknown[]) => ({ type: "tableRow", content });
  const tables = { type: "doc", content: [
    { type: "table", content: [tableRow(cell("tableHeader", "Word"), cell("tableHeader", "Meaning")), tableRow(cell("tableCell", "בְּרֵאשִׁית"), cell("tableCell", "In the beginning", "A table note")), tableRow(cell("tableCell", "λόγος"), cell("tableCell", ""))] },
    { type: "table", content: [tableRow(cell("tableCell", "אחד"), cell("tableCell", "שנים"))] },
  ] };
  const tabled = sectionsForPrint({ ...bookData, projectIntros: [{ title: "Tables", body: "", body_doc: tables }] }, bookOptions);
  const tableWord = unzip(await composeProjectWord(tabled, bookOptions, "Synthetic")), tableDocument = tableWord.get("word/document.xml")!.toString();
  wellFormed("tables in Word", tableDocument);
  assert.equal(tableDocument.match(/<w:tbl>/gu)?.length, 2);
  assert.equal(tableDocument.match(/<w:tblHeader\/>/gu)?.length, 1);
  assert.equal(tableDocument.match(/<w:bidiVisual\/>/gu)?.length, 1, "only the all-Hebrew table runs from the right");
  assert.equal(tableDocument.match(/<w:tc>/gu)?.length, 8);
  assert.doesNotMatch(tableDocument, /<\/w:tcPr><\/w:tc>/u, "an empty cell still holds a paragraph");
  assert.match(tableDocument, /<w:b\/><w:bCs\/><\/w:rPr><w:t xml:space="preserve">Meaning</u);
  assert.match(tableWord.get("word/footnotes.xml")!.toString(), /A table note/u);
  const tablePages = [...unzip(composeProjectEpub(tabled, bookOptions, "Synthetic", new Date(0)))].filter(([name]) => name.endsWith(".xhtml"));
  for (const [name, data] of tablePages) wellFormed(name, data.toString());
  assert.match(tablePages.map(([, data]) => data.toString()).join(""), /<table class="article-table"><thead><tr><th scope="col"><p class="prose">Word<\/p><\/th>/u);

  for (const files of [word, epub]) for (const [name, data] of files) assert(!data.toString().includes("SECRET"), `${name} has no private fields`);
  console.log("Book formats verified.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
