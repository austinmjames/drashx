import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { parseBookPage, formatBookPage } from "../lib/project-pages";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData, PrintMatter } from "../lib/project-export-data";
import { defaultsForExport } from "../lib/project-export-options";

const input = "## Heading\n\n[rtl] [he:שלום] **Hello** {{fn:1}}\n\n- First\n- Second";
const doc = parseBookPage(input);
assert.deepEqual(parseBookPage(formatBookPage(doc)), doc);
const page = (id: number, section: PrintMatter["section"], title: string, kind = "custom"): PrintMatter => ({
  id, section, position: id, title, kind, content: doc, start_on_recto: false,
  project_page_footnotes: [{ sort_order: 1, body: "Matter footnote" }],
});
const options = defaultsForExport("Fixture volume", [1]);
const data: ExportData = {
  title: "Fixture volume", notices: [],
  chapters: [{ book: { id: 1, title: "Genesis", chapterCount: 1, sort: 1, work: 1, language: "he" }, number: 1, verses: [{ label: "1", original: "בראשית", translation: "Fixture scripture", notes: [], footnotes: [] }] }],
  matter: [page(1, "front", "Before custom title"), page(2, "front", "Custom title", "title"), page(3, "front", "Dedication"), page(4, "back", "Appendix", "appendix")],
};
const sections = sectionsForPrint(data, options);
assert.deepEqual(sections.map(s => s.title), ["Before custom title", "Custom title", "Copyright", "Dedication", "Genesis", "Appendix"]);
assert.equal(sections[0].startOnRecto, false);
assert.match(sections[0].blocks.map(b => b.html).join(""), /dir="rtl".*lang="he".*<strong>Hello<\/strong>.*data-note=/);
assert.ok(sections[0].blocks.some(b => b.notes.includes("Matter footnote")));
assert.ok(sections[2].blocks.some(b => b.html.includes("CC BY 4.0")));

async function main() {
  const file = process.env.DRASHX_TEST_BOOK_PDF;
  if (file) {
    const { composeProjectPdf } = await import("../lib/project-export-pdf");
    const result = await composeProjectPdf(sections, options, true);
    assert.ok(result.pdf && result.pageCount >= sections.length);
    await writeFile(file, result.pdf);
  }
  console.log("Verified matter document, ordering, language and footnotes.");
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
