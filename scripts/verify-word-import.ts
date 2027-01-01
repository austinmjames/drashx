// Word manuscript import (#167). Synthetic files only, built here.
import assert from "node:assert/strict";
import { introDocumentText, introFootnotes, type IntroNode } from "../lib/chapter-intro-document";
import { composeProjectWord } from "../lib/word-export";
import { mainHeadings, readWordManuscript, wordArticles, type WordManuscript } from "../lib/word-import";
import { writeZip, type ZipEntry } from "../lib/zip-writer";
import { bookOptions } from "./book-formats-fixture";

const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (runs: string, props = "") => `<w:p>${props ? `<w:pPr>${props}</w:pPr>` : ""}${runs}</w:p>`;
const r = (text: string, props = "") => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ""}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const heading = (text: string, level = 1, extra = "") => p(r(text) + extra, `<w:pStyle w:val="H${level}"/>`);
const item = (text: string, num: number, level = 0) => p(r(text), `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${num}"/></w:numPr>`);
const styles = `<w:styles ${ns}><w:style w:styleId="H1"><w:name w:val="heading 1"/><w:rPr><w:b/></w:rPr></w:style><w:style w:styleId="H2"><w:name w:val="Heading 2"/></w:style><w:style w:styleId="H3"><w:name w:val="heading 3"/></w:style>
<w:style w:styleId="Mine"><w:name w:val="My chapter"/><w:basedOn w:val="H1"/></w:style><w:style w:styleId="T"><w:name w:val="Title"/></w:style><w:style w:styleId="C"><w:name w:val="toc 1"/></w:style><w:style w:styleId="Em"><w:name w:val="Emphasis"/><w:rPr><w:i/></w:rPr></w:style></w:styles>`;
const level = (n: number, format: string, start = 1) => `<w:lvl w:ilvl="${n}"><w:start w:val="${start}"/><w:numFmt w:val="${format}"/></w:lvl>`;
const numbering = `<w:numbering ${ns}><w:abstractNum w:abstractNumId="1">${level(0, "bullet")}${level(1, "lowerLetter")}</w:abstractNum><w:abstractNum w:abstractNumId="2">${level(0, "decimal", 3)}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num></w:numbering>`;
const note = (id: number, runs: string) => `<w:footnote w:id="${id}">${p(runs)}</w:footnote>`;
const footnotes = `<w:footnotes ${ns}><w:footnote w:type="separator" w:id="0">${p("")}</w:footnote>${note(1, r("See ") + r("Ich und Du", "<w:i/>"))}${note(2, r("On the heading"))}</w:footnotes>`;
const ref = (id: number) => `<w:r><w:footnoteReference w:id="${id}"/></w:r>`;
const file = (body: string, more: ZipEntry[] = [], sheet = styles) => new Uint8Array(writeZip([{ path: "word/document.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${ns}><w:body>${body}<w:sectPr/></w:body></w:document>` }, { path: "word/styles.xml", data: sheet }, { path: "word/numbering.xml", data: numbering }, { path: "word/footnotes.xml", data: footnotes }, ...more]));
async function open(bytes: Uint8Array): Promise<WordManuscript> { const result = await readWordManuscript(bytes); assert.equal(result.error, undefined, result.error); return result.manuscript!; }
const split = (manuscript: WordManuscript, limit = 50_000) => wordArticles(manuscript, { split: true, fileName: "My draft.docx", limit });
const find = (node: IntroNode, type: string): IntroNode[] => [...(node.type === type ? [node] : []), ...(node.content ?? []).flatMap(next => find(next, type))];

async function main() {
  const hebrew = "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים", greek = "Ἐν ἀρχῇ ἦν ὁ λόγος";
  const book = await open(file([
    p(r("Notes on Genesis"), '<w:pStyle w:val="T"/>'), p(r("Contents"), '<w:pStyle w:val="C"/>'), p(r("A word before.")),
    heading("Light", 1, ref(2)), p(r("It be") + r("gan ") + r("bright", "<w:b/>") + r(" &amp; &lt;clear&gt; &#x5D0;") + ref(1)), p(r(hebrew, "<w:rtl/><w:bCs/>")), p(r(greek, '<w:rStyle w:val="Em"/>')),
    heading("Smaller", 2), heading("Smallest", 3), item("one", 1), item("inner", 1, 1), item("two", 1), item("third", 2), p(r("between")), item("fourth", 2),
    p(r("My own style"), '<w:pStyle w:val="Mine"/>'), p(`<w:del>${"<w:r><w:delText>gone</w:delText></w:r>"}</w:del><w:ins>${r("kept")}</w:ins>` + r("secret", "<w:vanish/>") + '<w:hyperlink>' + r(" linked") + "</w:hyperlink><w:r><w:br/><w:t>next line</w:t></w:r>"),
    `<w:tbl><w:tr><w:tc>${p(r("cell A"))}</w:tc><w:tc>${p(r("cell B"))}</w:tc></w:tr></w:tbl>`, p('<w:r><w:drawing/></w:r>'), heading("Part Two"),
  ].join("")));
  assert.equal(book.title, "Notes on Genesis");
  assert.deepEqual(mainHeadings(book), { level: 1, count: 3 });
  assert.deepEqual(book.notes, ["1 picture or text box was left out.", "The contents page was left out.", "Tracked changes were accepted."]);
  const articles = split(book), [before, light, mine, part] = articles;
  assert.deepEqual(articles.map(article => [article.title, article.problem]), [["Notes on Genesis", null], ["Light", null], ["My own style", null], ["Part Two", null]]);
  assert.equal(introDocumentText(before.document), "A word before.");
  // The heading's footnote moves to the first line; split runs are joined; entities and marks are read.
  assert.deepEqual(introFootnotes(light.document).map(row => row.body), ["On the heading", "{{dx-footnote:v1}}See *Ich und Du*"]);
  const first = light.document.content![0].content!.filter(node => node.type === "text");
  assert.deepEqual(first, [{ type: "text", text: "It began " }, { type: "text", text: "bright", marks: [{ type: "bold" }] }, { type: "text", text: " & <clear> א" }]);
  assert.deepEqual(light.document.content![1].content, [{ type: "text", text: hebrew, marks: [{ type: "bold" }] }], "Hebrew points and order are unchanged");
  assert.deepEqual(light.document.content![2].content, [{ type: "text", text: greek, marks: [{ type: "italic" }] }]);
  assert.deepEqual(find(light.document, "heading").map(node => node.attrs?.level), [2, 3]);
  const [bullets, letters] = [find(light.document, "bulletList"), find(light.document, "orderedList")];
  assert.equal(bullets.length, 1); assert.equal(bullets[0].content!.length, 2);
  assert.deepEqual(letters.map(list => list.attrs), [{ listStyle: "lower-alpha", start: 1 }, { listStyle: "decimal", start: 3 }, { listStyle: "decimal", start: 4 }], "a list goes on counting after a paragraph");
  assert.equal(introDocumentText(mine.document), "kept linked\nnext line\ncell A\ncell B");
  assert.equal(introDocumentText(part.document), "Part Two", "a bare heading keeps its words");

  // Tables stay tables, with the same cells in every row (#167).
  const cell = (text: string, props = "", run = "") => `<w:tc>${props ? `<w:tcPr>${props}</w:tcPr>` : ""}${p(text ? r(text, run) : "")}</w:tc>`;
  const row = (cells: string, props = "") => `<w:tr>${props ? `<w:trPr>${props}</w:trPr>` : ""}${cells}</w:tr>`, tbl = (...rows: string[]) => `<w:tbl><w:tblPr/>${rows.join("")}</w:tbl>`;
  const grid = (node: IntroNode) => node.content!.map(line => line.content!.map(box => `${box.type === "tableHeader" ? "#" : ""}${introDocumentText(box)}`));
  const read = async (...parts: string[]) => { const manuscript = await open(file(parts.join(""))), [article] = wordArticles(manuscript, { split: false, fileName: "t.docx", limit: 50_000 }); assert.equal(article.problem, null); return { notes: manuscript.notes, types: article.document.content!.map(block => block.type), tables: find(article.document, "table").map(grid), article }; };
  const merged = await read(item("a", 2), tbl(row(cell("Book", '<w:gridSpan w:val="2"/>') + cell("Year"), "<w:tblHeader/>"), row(cell(hebrew, "", "<w:rtl/>") + cell("", "<w:vMerge/>")), row(`<w:tc>${p(r("one") + ref(1))}${p("")}${p(r("two"))}</w:tc>` + cell("2") + cell("3")), row(cell("removed"), "<w:del/>")), item("b", 2));
  assert.deepEqual(merged.tables, [[["#Book", "#", "#Year"], [hebrew, "", ""], ["one\ntwo", "2", "3"]]]);
  assert.deepEqual([merged.types, merged.article.footnotes, merged.notes], [["orderedList", "table", "orderedList"], 1, ["Tracked changes were accepted."]]);
  assert.equal(merged.article.document.content![2].attrs!.start, 4, "a list goes on counting after a table");
  const bold = row(cell("A", "", "<w:b/>") + cell("B", "", "<w:b/>")), plainRow = row(cell("1") + cell("2"));
  assert.deepEqual((await read(tbl(bold, plainRow))).tables, [[["#A", "#B"], ["1", "2"]]], "a bold first row is the heading row");
  assert.deepEqual((await read(tbl(plainRow, bold))).tables, [[["1", "2"], ["A", "B"]]]);
  const boxed = await read(tbl(row(`<w:tc>${heading("In a box")}${p(r("text"))}</w:tc>`)), tbl(row(cell("") + cell(""))), p(r("after")));
  assert.deepEqual([boxed.types, boxed.tables], [["heading", "paragraph", "paragraph"], []], "a box is its text, and an empty table is nothing");
  const inner = await read(tbl(row(`<w:tc>${tbl(row(cell("x") + cell("y")))}${p("")}</w:tc>` + cell("z"))));
  assert.deepEqual(inner.tables, [[["x\ny", "z"]]], "a table in a cell becomes its paragraphs");
  // Nothing deleted with tracked changes comes back from a table inside a table, or from a note.
  const gone = (text: string) => row(cell(text) + cell("PRIVATE"), '<w:del w:id="7"/>'), cut = (text: string) => cell(text, '<w:cellDel w:id="8"/>');
  const nested = tbl(gone("PRIVATE"), row(cell("kept") + cut("PRIVATE")));
  for (const [name, parts, tables] of [
    ["two cells", tbl(row(`<w:tc>${nested}${p(r("visible"))}</w:tc>` + cell("other"))), [[["kept\nvisible", "other"]]]],
    ["a box", tbl(row(`<w:tc>${nested}${p(r("visible"))}</w:tc>`)), []],
    ["a box in a box", tbl(row(`<w:tc>${tbl(gone("PRIVATE"), row(`<w:tc>${nested}</w:tc>`))}</w:tc>` + cell("other"))), [[["kept", "other"]]]],
    ["a one-cell table in a cell", tbl(row(`<w:tc>${tbl(row(cell("PRIVATE"), "<w:del/>"))}${p(r("visible"))}</w:tc>` + cell("other"))), [[["visible", "other"]]]],
    ["a deleted row with a note", tbl(row(`<w:tc>${tbl(row(`<w:tc>${p(r("PRIVATE") + ref(1))}</w:tc>`, "<w:del/>"))}</w:tc>` + cell("other"))), [[["", "other"]]]],
  ] as [string, string, string[][][]][]) {
    const found = await read(parts, p(r("after")));
    assert(!JSON.stringify(found.article.document).includes("PRIVATE"), name); assert.deepEqual(found.tables, tables, name);
    assert.equal(found.article.footnotes, 0, name); assert.deepEqual(found.notes, ["Tracked changes were accepted."], name);
  }
  const endnoted = await open(file(p(r("text") + '<w:r><w:endnoteReference w:id="5"/></w:r>'), [{ path: "word/endnotes.xml", data: `<w:endnotes ${ns}><w:endnote w:id="5">${tbl(row(`<w:tc>${nested}${p(r("seen"))}</w:tc>`))}</w:endnote></w:endnotes>` }]));
  const ending = JSON.stringify(endnoted.blocks); assert(ending.includes("seen") && ending.includes("kept") && !ending.includes("PRIVATE"), ending); assert.deepEqual(endnoted.notes, ["Tracked changes were accepted."]);
  const nine = Array.from({ length: 9 }, (_, i) => cell(String(i))).join("");
  const wide = await read(tbl(row(nine)));
  assert.deepEqual([wide.types.length, wide.notes], [9, ["1 table has more than 8 columns and became plain paragraphs, one for each cell paragraph."]]);
  assert.deepEqual((await read(tbl(row(cell("a", '<w:gridSpan w:val="9"/>') + cell("b"))))).tables, [[["a", "b"]]], "columns with nothing in them do not count");
  const tall = await read(tbl(...Array.from({ length: 101 }, (_, i) => row(cell(`r${i}`) + cell("")))));
  assert.deepEqual([tall.tables.map(rows => rows.length), tall.tables[2], tall.notes], [[50, 50, 1], [["r100", ""]], ["1 table has more than 50 rows and became several tables."]]);

  const whole = wordArticles(book, { split: false, fileName: "My draft.docx", limit: 50_000 });
  assert.equal(whole.length, 1); assert.deepEqual(find(whole[0].document, "heading").map(node => node.attrs?.level), [2, 3, 3, 2, 2]);
  // Limits are explained, never met by cutting text.
  assert.equal(split(book, 5)[0].problem, "It has 14 characters. Your limit is 5.");
  const noted = split(await open(file(heading("Many") + p(r("x") + ref(1).repeat(101)))));
  assert.equal(noted[0].problem, "It has 101 footnotes. An article can hold 100.");
  const long = "word ".repeat(60).trim(), longHeading = split(await open(file(heading(long) + p(r("text")))));
  assert(longHeading[0].title.length <= 200 && introDocumentText(longHeading[0].document).startsWith(long));
  // No headings, no title: the file name.
  assert.deepEqual(split(await open(file(p(r("Only text"))))).map(article => article.title), ["My draft"]);
  assert.deepEqual(split(await open(file(""))), []);
  // Known style ids work without a style sheet.
  assert.equal(split(await open(file(p(r("Chapter"), '<w:pStyle w:val="Heading1"/>') + p(r("text")), [], `<w:styles ${ns}/>`)))[0].title, "Chapter");
  // A file DrashX exported can come back.
  const exported = await open(new Uint8Array(await composeProjectWord([{ title: "One", folio: "arabic", startOnRecto: false, blocks: [{ html: "<h1>One</h1>", notes: [] }, { html: `<p>${hebrew}</p>`, notes: [] }] }], bookOptions, "Synthetic")));
  assert(split(exported).some(article => introDocumentText(article.document).includes(hebrew)));

  // Files that are not safe or not Word are refused in plain words.
  const good = file(p(r("text"))), refuse = async (bytes: Uint8Array, why: string) => { const { error } = await readWordManuscript(bytes); assert(error?.endsWith("."), why); };
  await refuse(new Uint8Array(), "empty"); await refuse(new TextEncoder().encode("not a zip"), "text"); await refuse(good.slice(0, good.length - 30), "cut short");
  await refuse(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), "old format"); await refuse(new Uint8Array(20_000_001), "too large");
  await refuse(new Uint8Array(writeZip([{ path: "word/other.xml", data: "<a/>" }])), "no document");
  await refuse(new Uint8Array(writeZip([{ path: "word/document.xml", data: `<!DOCTYPE a [<!ENTITY x "y">]><w:document ${ns}><w:body>${p(r("&x;"))}</w:body></w:document>` }])), "document type");
  await refuse(new Uint8Array(writeZip([{ path: "word/document.xml", data: `<w:document ${ns}><w:body><w:p></w:body>` }])), "broken XML");
  await refuse(new Uint8Array(writeZip([{ path: "word/document.xml", data: Buffer.alloc(41_000_000, 32) }])), "a small file that unpacks to a huge one");
  console.log("Word import: headings, lists, marks, footnotes, Hebrew and Greek, limits, tracked changes and refused files checked.");
}
main().catch(error => { console.error(error); process.exit(1); });
