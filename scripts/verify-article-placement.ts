import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";

const book = { id: 1, title: "Genesis", osis: "Gen", chapterCount: 50, sort: 1, work: 1, language: "he" };
const fixture: ExportData = {
  title: "Article placement fixture", matter: [], notices: [],
  projectIntros: [{ title: "Front article title", body: "Front article body" }],
  chapters: [{
    book, number:1,
    bookIntros:[{ title:"Book article title", body:"Book article body" }],
    parshahArticleGroups:[{ title:"Bereshit", articles:[{ title:"Portion article title", body:"Portion article body" }] }],
    chapterIntros:[
      { title:"Do not print this title", hide_title:true, body:"Chapter first article body" },
      { title:"Chapter second article title", body:"Chapter second article body" },
    ],
    verses:[{label:"1", original:"", translation:"Verse body begins here", footnotes:[],
      notes:[{id:1, kind:"note", title:null, lemma:null, body:"Verse commentary begins here", commentary_footnotes:[]}]}],
  }, {
    book, number:2,
    chapterIntros:[{ title:"Articles only fixture", body:"Articles only body" }],
    verses:[],
  }],
};

async function main() {
  const inline = defaultsForExport(fixture.title, [book.id]);
  // The copyright page prints its credits or the author's rights, never a heading alone.
  const pages = (language: string, rights = "") => sectionsForPrint({ ...fixture, chapters: fixture.chapters.map(c => ({ ...c, book: { ...book, language } })) }, { ...inline, fields: { ...inline.fields, rights } }).filter(s => s.title === "Copyright").length;
  assert.deepEqual([pages("he"), pages("en"), pages("en", "All rights reserved")], [1, 0, 1]);
  assert.equal(inline.articlePlacement, "inline");
  const old = {...inline, articlePlacement:undefined};
  assert.deepEqual(parseExportOptions(old, [book], true), inline);
  assert.equal(parseExportOptions({...inline, articlePlacement:"bad"}, [book]), "Choose how to place articles.");
  const parsed = parseExportOptions({...inline, articlePlacement:"separate"}, [book]);
  assert.notEqual(typeof parsed, "string");
  if (typeof parsed === "string") throw new Error(parsed);
  assert.equal(parsed.articlePlacement,"separate");
  const disabled = sectionsForPrint(fixture,{...parsed,commentary:false});
  assert(!disabled.some(section => section.blocks.some(block => block.lead)));
  const separateSections = sectionsForPrint(fixture,parsed);
  assert(!separateSections.some(section => section.chapter === 2),"no empty scripture page after articles");

  const pdfPages = async (options: typeof inline) => {
    const result = await composeProjectPdf(sectionsForPrint(fixture,options), options, true);
    assert(result.pdf);
    const extracted = spawnSync("pdftotext", ["-layout","-","-"], {input:result.pdf,encoding:"utf8"});
    assert.equal(extracted.status,0);
    assert.doesNotMatch(extracted.stdout,/Do not print this title/);
    return extracted.stdout.split("\f");
  };
  const inlinePages = await pdfPages(inline);
  const inlinePage = inlinePages.find(page => page.includes("Verse commentary begins here"));
  assert(inlinePage);
  assert.match(inlinePage,/Genesis 1[\s\S]*Book article body[\s\S]*Bereshit[\s\S]*Portion article body[\s\S]*Chapter 1[\s\S]*Chapter first article body[\s\S]*Chapter second article title[\s\S]*Verse body begins here[\s\S]*Verse commentary begins here/);
  assert.equal((inlinePage.match(/Chapter 1/g) ?? []).length, 1);
  const separatePages = await pdfPages(parsed);
  const index = (needle: string) => {
    const found = separatePages.findIndex(page => page.includes(needle));
    assert(found >= 0, needle);
    return found;
  };
  const project = index("Front article body");
  const bookPage = index("Book article body");
  const portion = index("Portion article body");
  const chapter = index("Chapter first article body");
  const verse = index("Verse body begins here");
  assert(project < bookPage && bookPage < portion && portion < chapter && chapter < verse);
  assert.match(separatePages[project],/Project introduction[\s\S]*Front article title/);
  assert.match(separatePages[bookPage],/Genesis[\s\S]*Book article title/);
  assert.match(separatePages[portion],/Bereshit[\s\S]*Portion article title/);
  assert.match(separatePages[chapter],/Chapter 1[\s\S]*Chapter first article body[\s\S]*Chapter second article title/);
  assert.match(separatePages[verse],/Genesis 1[\s\S]*Verse commentary begins here/);
  assert.match(separatePages[index("Articles only body")],/Chapter 2/);
  assert(!separatePages.some(page=>page.includes("Genesis 2")));
  console.log("Verified PDF text, title visibility, headings, ordering, and physical page boundaries in both layouts.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
