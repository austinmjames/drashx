import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {sectionsForPrint} from "../lib/project-export-content";
import {defaultsForExport} from "../lib/project-export-options";
import {WritingScopeNotice,writingScopeCopy} from "../app/components/writing-scope-notice";

for(const kind of ["manuscript","discussion","export"] as const){
 const markup=renderToStaticMarkup(<WritingScopeNotice kind={kind} id="scope"/>);
 assert(markup.includes('id="scope"')&&markup.includes('data-writing-scope="'+kind+'"'));
 assert(markup.includes(writingScopeCopy[kind]));
}
assert.match(writingScopeCopy.manuscript,/May appear in selected book exports/);
assert.match(writingScopeCopy.manuscript,/Saving does not publish it online/);
assert.match(writingScopeCopy.discussion,/Visible to project members.*Never included in book exports or public shares/);
assert.match(writingScopeCopy.export,/discussion notes and replies are excluded from PDF, Word and EPUB/);
const chapter="app/projects/[slug]/commentary/[book]/[chapter]/";
for(const file of ["reply-composer.tsx","commentary-reply.tsx","introductions/intro-article.tsx"]){
 const text=readFileSync(chapter+file,"utf8");
 assert(text.includes('kind="discussion"')&&text.includes('aria-describedby={scopeId}'),file);
}
const articles=readFileSync(chapter+"introductions/intro-article.tsx","utf8");
assert.match(articles,/aria-label="Project discussion"/);
assert(!articles.includes('aria-label="Private notes"'));
const data=readFileSync("lib/project-export-data.ts","utf8");
assert(!/project_commentary_discussions|chapter_intro_notes/.test(data),"discussion tables must never be loaded by book export");
// Every book format uses the same projected printable sections. Even if a
// database adapter returned extra discussion fields, those cannot enter them.
const fixtureChapter={book:{id:1,title:"Genesis",chapterCount:1,sort:1,work:1,language:"he"},number:1,
 chapterIntros:[{title:"Article title",body:"ARTICLE-MANUSCRIPT",chapter_intro_notes:[{body:"PRIVATE-ARTICLE-DISCUSSION"}]}],
 verses:[{label:"1",original:"בראשית",translation:"In the beginning",notes:[{id:1,kind:"note",title:null,lemma:null,body:"COMMENTARY-MANUSCRIPT",commentary_footnotes:[],project_commentary_discussions:[{body:"PRIVATE-COMMENTARY-REPLY"}]}],footnotes:[]}]};
const fixture={title:"Scope proof",chapters:[fixtureChapter],matter:[],notices:[],discussion:"PRIVATE-PROJECT-DISCUSSION"};
const printable=JSON.stringify(sectionsForPrint(fixture,defaultsForExport("Scope proof",[1])));
assert(printable.includes("ARTICLE-MANUSCRIPT")&&printable.includes("COMMENTARY-MANUSCRIPT"),"manuscript text is included when selected");
assert(!printable.includes("PRIVATE-ARTICLE-DISCUSSION")&&!printable.includes("PRIVATE-COMMENTARY-REPLY")&&!printable.includes("PRIVATE-PROJECT-DISCUSSION"),"discussion data never enters the shared printable projection");
const route=readFileSync("app/projects/[slug]/export/pdf/route.ts","utf8");
assert(route.includes('sectionsForPrint(project,flowing)')&&route.includes('sectionsForPrint(project,options)'),"PDF, Word and EPUB share printable projection");
console.log("Manuscript and discussion audience/export descriptions and book export data exclusion PASS");
