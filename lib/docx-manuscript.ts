import { inflateRawSync } from "node:zlib";

export type ManuscriptArticle = { title: string; body: string };

const maxBytes = 2_000_000;

function readU16(buffer: Buffer, offset: number) {
  return buffer.readUInt16LE(offset);
}
function readU32(buffer: Buffer, offset: number) {
  return buffer.readUInt32LE(offset);
}

/** Read one stored or deflated zip entry. Other compression methods are rejected. */
export function readZipEntry(archive: Buffer, entryName: string): Buffer | null {
  let offset = 0;
  while (offset + 30 <= archive.length) {
    if (readU32(archive, offset) !== 0x04034b50) break;
    const method = readU16(archive, offset + 8);
    const compressed = readU32(archive, offset + 18);
    const nameLength = readU16(archive, offset + 26);
    const extraLength = readU16(archive, offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    const dataEnd = dataStart + compressed;
    if (dataEnd > archive.length) return null;
    const name = archive.subarray(nameStart, nameStart + nameLength).toString("utf8");
    if (name === entryName) {
      const payload = archive.subarray(dataStart, dataEnd);
      if (method === 0) return Buffer.from(payload);
      if (method === 8) return inflateRawSync(payload);
      return null;
    }
    offset = dataEnd;
  }
  return null;
}

function decodeXml(text: string) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

export function manuscriptParagraphs(documentXml: string): string[] {
  return documentXml
    .split(/<\/w:p>/)
    .map((paragraph) => [...paragraph.matchAll(/<w:t\b[^>]*>([^<]*)<\/w:t>/g)].map((match) => decodeXml(match[1])).join(""))
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** A short first paragraph becomes the title. Later blank-line groups become separate articles. */
export function articlesFromParagraphs(paragraphs: readonly string[]): ManuscriptArticle[] {
  if (!paragraphs.length) return [];
  const articles: ManuscriptArticle[] = [];
  let title = paragraphs[0].length <= 200 ? paragraphs[0] : "Imported manuscript";
  let body: string[] = paragraphs[0].length <= 200 ? [] : [paragraphs[0]];
  for (const paragraph of paragraphs.slice(paragraphs[0].length <= 200 ? 1 : 0)) {
    if (paragraph.length <= 80 && body.length > 0 && paragraph === paragraph.toUpperCase() && /[A-Z\u0590-\u05FF]/.test(paragraph)) {
      articles.push({ title, body: body.join("\n\n") });
      title = paragraph.slice(0, 200);
      body = [];
      continue;
    }
    body.push(paragraph);
  }
  if (body.length || !articles.length) articles.push({ title, body: body.join("\n\n") || title });
  return articles.filter((article) => article.body.length > 0 && article.body.length <= 20_000).slice(0, 40);
}

export function importDocxManuscript(archive: Buffer): ManuscriptArticle[] | null {
  if (archive.length < 4 || archive.length > maxBytes || archive.subarray(0, 2).toString("utf8") !== "PK") return null;
  const xml = readZipEntry(archive, "word/document.xml");
  if (!xml) return null;
  return articlesFromParagraphs(manuscriptParagraphs(xml.toString("utf8")));
}
