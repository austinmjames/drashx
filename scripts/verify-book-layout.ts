import assert from "node:assert/strict";
import { defaultsForExport, effectiveVerseLayout, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";

const book = { id: 1, title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he" };
const catalog = [book];
const current = defaultsForExport("Book proof",[1]);
assert.equal(effectiveVerseLayout(current),"study-facing");
const {verseLayout: _newLayout,...old}=current;
assert.equal(effectiveVerseLayout({...old,verseColumns:2}),"parallel");
assert.equal(effectiveVerseLayout(old),"stacked");
const parsed = parseExportOptions({...old,verseLayout:"translation-left"},catalog);
if(typeof parsed==="string")throw Error(parsed);
assert.equal(parsed.verseLayout,"translation-left");
assert.equal(parsed.verseColumns,1);
const englishOnly = parseExportOptions({...old,original:false,commentary:false,annotatedOnly:true,verseLayout:"original-left"},catalog);
if(typeof englishOnly==="string")throw Error(englishOnly);
assert.equal(englishOnly.verseLayout,undefined);
assert.equal(englishOnly.verseColumns,1);
assert.equal(englishOnly.annotatedOnly,false);
assert.equal(englishOnly.sidenotes,false);
assert.equal(typeof parseExportOptions({...old,verseLayout:"unknown"},catalog),"string");

const data:ExportData={title:"Book proof",notices:[],matter:[],chapters:[{
  book,number:1,verses:[
    {label:"1", original:"בראשית & test", translation:"English line {{fn:1}}",
      footnotes:[{sort_order:1,body:"English-side footnote"}],
      notes:[{id:4,kind:"note",title:"Verse commentary",lemma:null,body:"Commentary body {{fn:2}}",commentary_footnotes:[{sort_order:2,body:"Commentary-side footnote"}]}]},
    {label:"2",original:"עברית",translation:"",notes:[],footnotes:[]},
  ],
}]};
for(const layout of ["stacked","parallel"] as const){
  const section=sectionsForPrint(data,{...old,verseLayout:layout}).at(-1)!;
  assert.equal(section.facing,undefined);
  const original = section.blocks.find(x=>x.html.includes("בראשית"))!;
  assert.match(original.html,/lang="he" dir="rtl"/);
  assert.match(original.html,/lang="en" dir="ltr"/);
  assert.equal(original.html.includes('class="parallel"'),layout==="parallel");
}
for(const layout of ["original-left","translation-left"] as const){
  const section=sectionsForPrint(data,{...old,verseLayout:layout}).at(-1)!;
  const rows=section.facing?.rows ?? [];
  const originalSide=layout==="original-left"?"left":"right";
  const englishSide=originalSide==="left"?"right":"left";
  assert.equal(section.blocks.length,0);
  assert.match(rows[0][originalSide]?.html??"",/Original language/);
  assert.match(rows[0][englishSide]?.html??"",/English translation/);
  assert.match(rows[1][originalSide]?.html??"",/בראשית &amp; test/);
  assert.deepEqual(rows[1][originalSide]?.notes,["English-side footnote"]);
  assert.match(rows[1][originalSide]?.html??"",/<span class="verse-number">1<sup data-note="0"><\/sup><\/span>/);
  assert.deepEqual(rows[1][englishSide]?.notes,["English-side footnote"]);
  assert.match(rows[3][englishSide]?.html??"",/Commentary body/);
  assert.deepEqual(rows[3][originalSide],rows[3][englishSide]);
  assert.deepEqual(rows[3][englishSide]?.notes,["Commentary-side footnote"]);
  assert.equal(rows[4].verse,"2");
}
const study=sectionsForPrint(data,current).at(-1)!;
assert(study.studyFacing?.flowing);
assert.equal(study.studyFacing?.rows.length,2);
assert.match(study.studyFacing!.rows[0].left.html,/study-verse-num">1<\/sup>/);
assert.deepEqual(study.studyFacing!.rows[0].left.notes,["English-side footnote"]);
assert.deepEqual(study.studyFacing!.rows[0].right.notes,[]);
assert.match(study.studyFacing!.rows[0].commentary[0].html,/Commentary body/);
assert.deepEqual(study.studyFacing!.rows[0].commentary[0].notes,["Commentary-side footnote"]);
console.log("Book layout parsing, legacy compatibility, same-page and facing placement, direction and shared annotations passed.");
