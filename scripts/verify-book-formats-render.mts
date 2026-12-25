// Real-render proof for the printed contents and indexes, and for Word. Run by hand:
//   DRASHX_CHROMIUM_PATH=... npx tsx scripts/verify-book-formats-render.mts <output dir>
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { withBookApparatus } from "../lib/book-apparatus";
import { composeProjectEpub } from "../lib/epub-export";
import { sectionsForPrint } from "../lib/project-export-content";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { composeProjectWord } from "../lib/word-export";
import { bookData, bookOptions } from "./book-formats-fixture";

const out = process.argv[2];
if (!out) throw new Error("Give an output folder.");
const sections = withBookApparatus(sectionsForPrint(bookData, bookOptions), bookOptions);
const result = await composeProjectPdf(sections, bookOptions, true);
writeFileSync(join(out, "book.pdf"), result.pdf!);
writeFileSync(join(out, "book.docx"), await composeProjectWord(sections, bookOptions, "Synthetic"));
writeFileSync(join(out, "book.epub"), composeProjectEpub(sections, bookOptions, "Synthetic"));
const pages = execFileSync("pdftotext", ["-layout", join(out, "book.pdf"), "-"], { encoding: "utf8" }).split("\f");
const folio = (page: string) => page.trim().split("\n").at(-1)!.trim();
const contents = pages.find(page => /^\s*Contents\s*$/mu.test(page))!;
const listed = new Map([...contents.matchAll(/^\s*(\S.*?)[ ]{2,}([ivxl]+|\d+)\s*$/gmu)].map(match => [match[1], match[2]]));
console.log(Object.fromEntries(listed));
// Openers hide their folio, so check against pages that print one.
for (const title of ["Scripture index", "Subject index", "Author index"]) {
  const page = pages.find(text => text !== contents && new RegExp(`^\\s*${title}\\s*$`, "mu").test(text))!;
  assert.equal(listed.get(title), folio(page), `${title} page number`);
}
assert.equal(listed.size, 10);
console.log(pages.filter(page => /index\s*$/mu.test(page.split("\n").find(line => line.trim()) ?? "")).join("\n----\n"));
