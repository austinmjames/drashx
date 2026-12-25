// Paragraph styles in exports (#163). Synthetic data only.
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { composeProjectEpub } from "../lib/epub-export";
import { changeParagraphStyle, DEFAULT_PARAGRAPH_STYLES, paragraphStyleCss, PARAGRAPH_SIZES, parseParagraphStyles, POINTS_PER_REM } from "../lib/export-paragraph-styles";
import { PARAGRAPH_KINDS } from "../lib/paragraph-style-presets";
import { sectionsForPrint } from "../lib/project-export-content";
import { parseExportOptions } from "../lib/project-export-options";
import { applyLayout, layoutSettings, parseDocument } from "../lib/project-tools";
import { composeProjectWord } from "../lib/word-export";
import { bookData, bookOptions } from "./book-formats-fixture";

const books = [{ id: 1, title: "Genesis", chapterCount: 50, sort: 1, work: 1, language: "he" }, { id: 2, title: "Matthew", chapterCount: 28, sort: 2, work: 2, language: "grc" }];
function part(file: Buffer, wanted: string) {
  for (let i = 0, at = file.readUInt32LE(file.length - 6); i < file.readUInt16LE(file.length - 12); i++) {
    const length = file.readUInt16LE(at + 28), offset = file.readUInt32LE(at + 42);
    if (file.toString("utf8", at + 46, at + 46 + length) === wanted) {
      const start = offset + 30 + file.readUInt16LE(offset + 26), raw = file.subarray(start, start + file.readUInt32LE(at + 20));
      return (file.readUInt16LE(at + 10) ? inflateRawSync(raw) : raw).toString();
    }
    at += 46 + length + file.readUInt16LE(at + 30) + file.readUInt16LE(at + 32);
  }
  throw new Error(`Missing ${wanted}`);
}
const outline = (text: string) => text.replace(/<[^>]*>/gu, "");

async function main() {
  // Defaults are never stored, and every offered size passes the shared validator.
  assert.equal(changeParagraphStyle(undefined, "body", {}), undefined);
  for (const kind of PARAGRAPH_KINDS) for (const size of PARAGRAPH_SIZES[kind]) {
    const styles = changeParagraphStyle(undefined, kind, { fontSizeRem: size / POINTS_PER_REM, italic: true });
    assert.equal(styles?.length, 1, `${kind} ${size}`);
    assert.deepEqual(parseParagraphStyles(JSON.parse(JSON.stringify(styles))), styles);
    assert.equal(changeParagraphStyle(styles, kind, DEFAULT_PARAGRAPH_STYLES[kind]), undefined, "reset removes it");
  }
  const body = changeParagraphStyle(undefined, "body", { fontSizeRem: 1, indentEm: 1.5, align: "justify" })!;
  const all = changeParagraphStyle(changeParagraphStyle(body, "quote", { italic: true }), "heading", { align: "center", fontWeight: 400 })!;
  assert.deepEqual(all.map(style => style.kind), ["heading", "body", "quote"]);
  for (const bad of ["x", {}, [body[0], body[0]], [{ ...body[0], fontSizeRem: 9 }], [{ ...body[0], align: "left" }], [{ ...body[0], id: "other" }], [{ ...body[0], colorToken: "--x" }], [{ ...body[0], fontWeight: 500 }], [{ ...body[0], isDefault: false }], Array(4).fill(body[0])]) assert.equal(parseParagraphStyles(bad), null);

  // Saved settings: older ones are unchanged, bad ones are refused, templates carry and clear styles.
  const styled = { ...bookOptions, paragraphStyles: all };
  assert.deepEqual(parseExportOptions(bookOptions, books), bookOptions);
  assert.deepEqual(parseExportOptions(styled, books), styled);
  assert.equal(parseExportOptions({ ...styled, paragraphStyles: [{}] }, books), "Choose valid paragraph styles.");
  const template = { id: "a", name: "Styled", settings: layoutSettings(styled) };
  assert.deepEqual(parseDocument("layouts", { canEdit: true, revision: 1, body: [template] })?.body, [template]);
  assert.deepEqual(applyLayout(bookOptions, template.settings).paragraphStyles, all);
  assert.equal(applyLayout(styled, layoutSettings(bookOptions)).paragraphStyles, undefined);

  // Styles change appearance only, and an export without them has no extra rules.
  assert.equal(paragraphStyleCss(undefined, "pt"), "");
  assert.doesNotMatch(paragraphStyleCss(all, "pt"), /NaN|undefined|#|url|left|right/u);
  assert.doesNotMatch(paragraphStyleCss(all, "em"), /\dpt/u, "ebooks keep the reader's own text size");
  assert.match(paragraphStyleCss(body, "pt"), /^\.prose\{font-size:12pt;.*text-indent:1\.5em;.*text-align:justify\}li \.prose\{text-indent:0\}\nblockquote \.prose\{font-size:10\.5pt/u, "quotes and lists keep their own look");
  const sections = sectionsForPrint(bookData, bookOptions);
  assert(!sections.some(section => section.blocks.some(block => /class="verse"/u.test(block.html) && /class="prose"/u.test(block.html))), "scripture is never styled as prose");
  const [plainWord, word] = [await composeProjectWord(sections, bookOptions, "S"), await composeProjectWord(sections, styled, "S")];
  assert.equal(part(plainWord, "word/document.xml"), part(word, "word/document.xml"), "the text is byte for byte the same");
  const wordStyles = part(word, "word/styles.xml"), plainStyles = part(plainWord, "word/styles.xml");
  const style = (xml: string, id: string) => new RegExp(`w:styleId="${id}">.*?</w:style>`, "u").exec(xml)![0];
  assert.match(style(wordStyles, "BodyText"), /<w:ind w:firstLine="360"\/><w:jc w:val="both"\/><\/w:pPr><w:rPr>.*<w:sz w:val="24"\/>/u);
  assert.match(style(wordStyles, "Heading2"), /<w:keepNext\/><w:spacing [^>]*\/><w:ind [^>]*\/><w:jc w:val="center"\/><w:outlineLvl w:val="1"\/>.*<w:b w:val="0"\/>/u);
  assert.match(style(wordStyles, "Quote"), /<w:i\/><w:iCs\/>/u);
  assert.match(style(plainStyles, "BodyText"), /<w:pPr><\/w:pPr><w:rPr><\/w:rPr>/u);
  for (const id of ["Normal", "Heading1", "FootnoteText"]) assert.equal(style(wordStyles, id), style(plainStyles, id), id);
  const epub = composeProjectEpub(sections, styled, "S", new Date(0)), plainEpub = composeProjectEpub(sections, bookOptions, "S", new Date(0));
  const css = /href="([^"]+\.css)"/u.exec(part(epub, "EPUB/package.opf"))![1];
  assert.equal(part(epub, `EPUB/${css}`), part(plainEpub, `EPUB/${css}`) + paragraphStyleCss(all, "em"));
  assert(outline(part(epub, "EPUB/nav.xhtml")).includes("Genesis"));
  console.log("Export paragraph styles verified.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
