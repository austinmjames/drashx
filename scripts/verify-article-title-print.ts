import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData, PrintIntro } from "../lib/project-export-data";

const article = (scope: string): PrintIntro => ({ title: `Hidden ${scope} heading`, hide_title: true, body: `Body of ${scope} article` });
const data: ExportData = { title: "Article fixture", notices: [], matter: [],
  projectIntros: [article("project"), { title: "Visible project heading", body: "Visible project body" }],
  chapters: [{
    book: { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" },
    number: 1, verses: [], bookIntros: [article("book")], chapterIntros: [article("chapter")],
    parshahArticleGroups: [{ title: "Bereshit", articles: [article("portion"), { title: "Visible portion heading", hide_title: false, body: "Visible portion body" }] }],
  }],
};
const options = { ...defaultsForExport(data.title), commentary: true };
const sections = sectionsForPrint(data,options);
const all = sections.map(section => [section.title,...section.blocks.map(b=>b.html)].join("\n")).join("\n");
for (const scope of ["project","book","chapter","portion"]) {
  assert.ok(all.includes(`Body of ${scope} article`), scope);
  assert.ok(!all.includes(`Hidden ${scope} heading`), scope);
}
assert.ok(all.includes("Visible project heading"));
assert.ok(all.includes("Visible portion heading"));
console.log("Hidden titles are excluded from every article scope, including running headers, while all bodies remain.");

async function verifyChromium() {
  const projectIntro = article("project");
  projectIntro.body = Array.from({ length: 140 }, (_, i) => `Retained body paragraph ${i + 1}.`).join("\n\n");
  const synthetic = { ...data, projectIntros: [projectIntro, data.projectIntros![1]] };
  const result = await composeProjectPdf(sectionsForPrint(synthetic, options), options, true);
  assert.ok(result.pdf && result.pageCount > 5, "fixture must exercise running headings across pages");
  const extracted = spawnSync("pdftotext", ["-", "-"], { input: result.pdf, encoding: "utf8" });
  assert.equal(extracted.status, 0, "install pdftotext for real-PDF checking");
  assert.match(extracted.stdout, /Retained body paragraph 140/i);
  assert.match(extracted.stdout, /Visible project heading/i);
  assert.doesNotMatch(extracted.stdout, /Hidden\s+(project|book|chapter|portion)\s+heading/i);
  console.log("Verified actual multi-page PDF text and running heads.");
}
if (process.argv.includes("--pdf")) verifyChromium().catch(error => { console.error(error); process.exitCode = 1; });
