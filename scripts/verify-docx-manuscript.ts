import assert from "node:assert/strict";
import { articlesFromParagraphs, importDocxManuscript, manuscriptParagraphs } from "../lib/docx-manuscript";

const xml = `<?xml version="1.0"?><w:document><w:body>
<w:p><w:r><w:t>Opening</w:t></w:r></w:p>
<w:p><w:r><w:t>בראשית &amp; λόγος</w:t></w:r></w:p>
<w:p><w:r><w:t>CHAPTER TWO</w:t></w:r></w:p>
<w:p><w:r><w:t>Second article text.</w:t></w:r></w:p>
</w:body></w:document>`;

assert.deepEqual(manuscriptParagraphs(xml), ["Opening", "בראשית & λόγος", "CHAPTER TWO", "Second article text."]);
assert.deepEqual(articlesFromParagraphs(manuscriptParagraphs(xml)), [
  { title: "Opening", body: "בראשית & λόγος" },
  { title: "CHAPTER TWO", body: "Second article text." },
]);

function storedZip(name: string, contents: string) {
  const data = Buffer.from(contents);
  const nameBytes = Buffer.from(name);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(data.length, 22);
  header.writeUInt16LE(nameBytes.length, 26);
  return Buffer.concat([header, nameBytes, data]);
}

const imported = importDocxManuscript(storedZip("word/document.xml", xml));
assert.equal(imported?.[0]?.body, "בראשית & λόγος");
assert.equal(importDocxManuscript(Buffer.from("not a zip")), null);
console.log("Word manuscript import keeps Hebrew and Greek paragraph text.");
