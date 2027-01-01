import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { composeProjectWord } from "../lib/word-export";
import { composeProjectEpub } from "../lib/epub-export";
import { articlePeers, type ManagerArticle } from "../lib/article-manager";
import { sectionsForPrint, type PrintSection } from "../lib/project-export-content";
import type { ExportData, PrintChapter, PrintIntro } from "../lib/project-export-data";
import { groupEnglishExport } from "../lib/project-export-numbering";
import { defaultsForExport, hasPrintableChapter } from "../lib/project-export-options";
import { referenceIndexSourceFromExport } from "../lib/scripture-reference-index";

// #220: articles at the end print after their chapter, portion, book or project, and nowhere else.
const genesis = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" };
const piece = (body: string, at_end = false): PrintIntro => ({ title: `${body} title`, body, at_end });
const verse = (label: string) => ({ label, original: "", translation: `Verse ${label} text`, footnotes: [], notes: [] });
const data: ExportData = {
  title: "Ends", matter: [], notices: [],
  projectIntros: [piece("Preface"), piece("Appendix", true), piece("Afterword", true)],
  chapters: [
    { book: genesis, number: 1, bookIntros: [piece("BookStart")], chapterIntros: [piece("ChapterStart")], verses: [verse("1")], endArticles: [{ scope: "chapter", title: "Chapter 1", articles: [piece("ChapterEnd", true)] }] },
    { book: genesis, number: 2, verses: [verse("2")], endArticles: [
      { scope: "parashah", title: "Bereshit", articles: [piece("PortionEnd", true)] },
      { scope: "book", title: "Genesis", articles: [piece("BookEnd", true)] },
    ] },
  ],
};
const html = (sections: PrintSection[]) => JSON.stringify(sections);
const order = (text: string, words: string[]) => {
  const places = words.map(word => text.indexOf(`>${word}<`));
  assert(places.every((at, i) => at >= 0 && (!i || at > places[i - 1])), `${words.join(" ")} → ${places.join(" ")}`);
  for (const word of words) assert.equal(text.split(`>${word}<`).length, 2, `${word} prints once`);
};
const expected = ["Preface", "BookStart", "ChapterStart", "ChapterEnd", "PortionEnd", "BookEnd", "Appendix", "Afterword"];
const defaults = defaultsForExport(data.title, [genesis.id]);
for (const articlePlacement of ["inline", "separate"] as const) for (const layout of ["study-facing", "stacked", "original-left"] as const) {
  const sections = sectionsForPrint(data, { ...defaults, articlePlacement, verseLayout: layout });
  order(html(sections), expected);
  assert(html(sections).indexOf("Verse 1 text") < html(sections).indexOf(">ChapterEnd<"));
  assert(html(sections).indexOf("Verse 2 text") < html(sections).indexOf(">PortionEnd<"));
  const last = sections.at(-1)!;
  assert.deepEqual([last.title, last.folio, last.tocArticles?.map(item => item.label)], ["Project articles", "arabic", ["Appendix title", "Afterword title"]]);
  // Every article, wherever it prints, has its own place in the contents.
  const marks = sections.flatMap(section => section.tocArticles ?? []).map(item => item.mark);
  assert.deepEqual([marks.length, new Set(marks).size], [8, 8]);
}
// Inline endings stay on the chapter's own page; separate ones start their own.
const shared = sectionsForPrint(data, { ...defaults, verseLayout: "stacked", articlePlacement: "inline" }), apart = sectionsForPrint(data, { ...defaults, verseLayout: "stacked", articlePlacement: "separate" });
assert(shared.some(section => section.chapter === 1 && html([section]).includes(">ChapterEnd<")));
assert(!apart.some(section => section.chapter && html([section]).includes(">ChapterEnd<")));

// A chapter with nothing but an ending article still prints.
const only: PrintChapter = { book: genesis, number: 3, verses: [], endArticles: [{ scope: "chapter", title: "Chapter 3", articles: [piece("Alone", true)] }] };
assert.equal(hasPrintableChapter(only, { commentary: true, original: true, translation: true }), true);
order(html(sectionsForPrint({ ...data, projectIntros: [], chapters: [only] }, defaults)), ["Alone"]);

// English numbering keeps each ending after its own last chapter.
const grouped = groupEnglishExport(data.chapters).chapters;
assert.deepEqual(grouped.map(chapter => [chapter.number, (chapter.endArticles ?? []).map(group => group.scope)]), [[1, ["chapter"]], [2, ["parashah", "book"]]]);

// A book containing only an afterword must remain printable with English numbering.
const bookOnly: PrintChapter = { book: genesis, number: 50, verses: [], endArticles: [{ scope: "book", title: "Genesis", articles: [piece("OnlyBookEnd", true)] }] };
const bookOnlyGrouped = groupEnglishExport([bookOnly]).chapters;
assert.equal(bookOnlyGrouped.length, 1, "English numbering must not drop a standalone book afterword");
order(html(sectionsForPrint({ ...data, projectIntros: [], chapters: bookOnlyGrouped }, defaults)), ["OnlyBookEnd"]);

// A canonical chapter can straddle two English chapters. Its ending belongs after its last printed text.
const malachi = { ...genesis, id: 2, title: "Malachi", osis: "Mal", chapterCount: 3 };
const spanning: PrintChapter = { book: malachi, number: 3, verses: [verse("18"), verse("19")], endArticles: [{ scope: "chapter", title: "Chapter 3", articles: [piece("SpanningEnd", true)] }] };
const spanningEnglish = groupEnglishExport([spanning]).chapters;
assert.deepEqual(spanningEnglish.map(c => [c.number, c.endArticles?.length ?? 0]), [[3,0],[4,1]], "afterword follows the final English bucket of the source chapter");

// The index of references reads them too.
assert.equal(referenceIndexSourceFromExport(data).articles?.length, 8);

// Up and down work within the beginning or the end, and older rows without a placement count as the beginning.
const row = (id: number, at_end?: boolean | null): ManagerArticle => ({ id, title: null, scope: "project", book_id: null, chapter_id: null, section_id: null, position: id, at_end, chapters: null, sections: null });
const rows = [row(1), row(2, null), row(3, false), row(4, true), row(5, true)];
assert.deepEqual([articlePeers(rows, rows[0]), articlePeers(rows, rows[3])].map(list => list.map(item => item.id)), [[1, 2, 3], [4, 5]]);
console.log("Articles at the end print once, in order, in every layout.");

// Real exported files, not just the print-section model. Each marker is body text, never a TOC label.
async function renderedExports() {
  const sample = structuredClone(data);
  const markers = ["Preface", "BookStart", "ChapterStart", "Verse 1 text", "ChapterEnd", "Verse 2 text", "PortionEnd", "BookEnd", "Appendix", "Afterword"];
  for (const a of [...sample.projectIntros!, ...sample.chapters.flatMap(c => [...(c.bookIntros ?? []), ...(c.chapterIntros ?? []), ...(c.endArticles ?? []).flatMap(g => g.articles)])]) a.title = "Section heading";
  const check = (text:string, format:string) => {
    const positions = markers.map(marker => text.indexOf(marker));
    assert(positions.every((at,i) => at >= 0 && (!i || at > positions[i-1])), format + ": " + positions.join(","));
    for (const marker of markers) assert.equal(text.split(marker).length,2,format + " repeats " + marker);
  };
  for (const articlePlacement of ["inline","separate"] as const) {
    const options = {...defaults, verseLayout:"stacked" as const, articlePlacement, original:false, translation:true};
    const sections = sectionsForPrint(sample,options);
    const result = await composeProjectPdf(sections,options,true);
    assert(result.pdf);
    const plain = execFileSync("pdftotext",["-","-"],{input:result.pdf,encoding:"utf8"});
    check(plain,"PDF "+articlePlacement);
    const dir = mkdtempSync(join(tmpdir(),"article-placement-"));
    try {
      const docx=join(dir,"export.docx"), epub=join(dir,"export.epub");
      writeFileSync(docx,await composeProjectWord(sections,options,sample.title));
      writeFileSync(epub,composeProjectEpub(sections,options,sample.title));
      check(execFileSync("unzip",["-p",docx,"word/document.xml"],{encoding:"utf8"}),"DOCX "+articlePlacement);
      check(execFileSync("unzip",["-p",epub,"EPUB/text/*.xhtml"],{encoding:"utf8"}),"EPUB "+articlePlacement);
    } finally { rmSync(dir,{recursive:true,force:true}); }
  }
  console.log("Real PDF, DOCX and EPUB preserve scoped article order and unique text.");
}
void renderedExports().catch(error => { console.error(error); process.exitCode=1; });
