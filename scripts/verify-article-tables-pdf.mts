/** A long table in a real PDF (#284): every row, headings on each page, footnotes once. Synthetic text only. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { inspectIntroDocument } from "../lib/chapter-intro-document";
import type { ExportData } from "../lib/project-export-data";
import { sectionsForPrint } from "../lib/project-export-content";
import { defaultsForExport } from "../lib/project-export-options";
import { composeProjectPdf } from "../lib/project-export-pdf";

const cell = (type: string, text: string, note?: string) => ({ type, content: [{ type: "paragraph", content: [{ type: "text", text }, ...(note ? [{ type: "footnoteReference", attrs: { number: 1, body: note } }] : [])] }] });
const words = "A longer explanation that has to wrap inside its own column without leaving the page. ";
const rows = Array.from({ length: 49 }, (_, i) => ({ type: "tableRow", content: [cell("tableCell", `Row${i + 1}x`), cell("tableCell", "בְּרֵאשִׁית בָּרָא", i === 30 ? "RowNote" : undefined), cell("tableCell", "Ἐν ἀρχῇ ἦν ὁ λόγος"), cell("tableCell", words)] }));
const parsed = inspectIntroDocument(JSON.stringify({ type: "doc", content: [
  { type: "paragraph", content: [{ type: "text", text: "BeforeTable" }] },
  { type: "table", content: [{ type: "tableRow", content: ["Number", "Hebrew", "Greek", "Meaning"].map((text, i) => cell("tableHeader", `Head${text}`, i ? undefined : "HeadNote")) }, ...rows] },
  { type: "paragraph", content: [{ type: "text", text: "AfterTable" }] },
] }));
assert(parsed.ok);
const book = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" };
const data: ExportData = { title: "Tables", notices: [], matter: [], projectIntros: [{ title: "Tables", body: parsed.body, body_doc: parsed.document }], chapters: [{ book, number: 1, verses: [{ label: "1", original: "בְּרֵאשִׁית", translation: "In the beginning", footnotes: [], notes: [] }] }] };
for (const trim of [0, 3]) {
  const options = { ...defaultsForExport("Tables", [1]), trim };
  const result = await composeProjectPdf(sectionsForPrint(data, options), options, true);
  assert(result.pdf);
  if (process.env.DRASHX_TABLE_PDF) writeFileSync(`${process.env.DRASHX_TABLE_PDF}-${trim}.pdf`, result.pdf);
  const text = spawnSync("pdftotext", ["-layout", "-", "-"], { input: result.pdf, encoding: "utf8", maxBuffer: 10_000_000 }).stdout;
  const pages = text.split("\f").filter(page => /Row\d+x/u.test(page));
  assert(pages.length > 2, "the table spans pages");
  for (const page of pages) assert.equal(page.match(/HeadNum/gu)?.length, 1, "headings repeat once on each page");
  assert.deepEqual([...text.matchAll(/Row(\d+)x/gu)].map(match => Number(match[1])), Array.from({ length: 49 }, (_, i) => i + 1), "every row prints once, in order");
  assert.equal(text.match(/HeadNote/gu)?.length, 1); assert.equal(text.match(/RowNote/gu)?.length, 1);
  assert.match(text, /BeforeTable[\s\S]*AfterTable/u);
  console.log(`Trim ${trim}: ${pages.length} table pages PASS`);
}
const tall = structuredClone(data);
tall.projectIntros![0].body_doc = { type: "doc", content: [{ type: "table", content: [{ type: "tableRow", content: [cell("tableCell", "TallRow"), cell("tableCell", words.repeat(120))] }, { type: "tableRow", content: [cell("tableCell", "LastRow"), cell("tableCell", "end")] }] }] };
const options = defaultsForExport("Tables", [1]), refused = await composeProjectPdf(sectionsForPrint(tall, options), options, true);
assert.equal(refused.pdf, null);
assert.deepEqual(refused.findings.filter(finding => finding.kind === "overflow").map(finding => finding.start?.slice(0, 7)), ["TallRow"], "a row taller than a page is named");
console.log("A row taller than a page is reported PASS");
