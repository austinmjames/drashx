import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { groupEnglishExport } from "../lib/project-export-numbering";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { exportSourceChapter, exportLastChapter } from "../lib/verse-numbering";
import { canonicalProjectReferences } from "../lib/project-numbered-reference";
import { parseReference } from "../lib/references";
import type { PrintVerse } from "../lib/project-export-data";

const book = {id:1, osis:"Joel", title:"Joel", chapterCount:4, sort:1, work:1, language:"he"};
const mal = {...book,id:2,osis:"Mal",title:"Malachi",chapterCount:3};
const options = defaultsForExport("Versification fixture",[1]);
const route = (input: string) => canonicalProjectReferences(parseReference(input)!, "english").map(({chapter,verseStart,verseEnd}) => [chapter,verseStart,verseEnd]);
assert.deepEqual(route("Joel 2:28"), [[3,1,1]]);
assert.deepEqual(route("Joel 3"), [[4,1,1]]);
assert.deepEqual(route("Mal 4:1-2"), [[3,19,20]]);
assert.deepEqual(route("Gen 31:54-55"), [[31,54,54],[32,1,1]]);
assert.deepEqual(route("Num 26:1"), []);
assert.deepEqual(route("Matt 1:2"), [[1,2,2]]);
assert.equal(exportLastChapter("english","Joel",4),3);
assert.equal(exportLastChapter("english","Mal",3),4);
assert(exportSourceChapter("Joel",3,2,2));
assert(!exportSourceChapter("Joel",4,2,2));
assert(exportSourceChapter("Mal",3,4,4));
const range = {...options,range:"chapters",book:2,start:4,end:4};
assert.equal(parseExportOptions(range,[mal],false,"hebrew"), "Enter a valid first and last chapter.");
assert.notEqual(typeof parseExportOptions(range,[mal],false,"english"), "string");
assert.notEqual(typeof parseExportOptions({...range,numbering:"english"},[mal]), "string");
assert.equal(parseExportOptions({...range,numbering:"bad"},[mal]), "Choose a verse numbering.");

const verse=(label:string,translation:string):PrintVerse=>({label,original:"",translation,notes:[],footnotes:[]});
const spirit = verse("1","SPIRIT text");
const note={id:42,kind:"note",title:"",lemma:null,body:"PRESERVED COMMENTARY",commentary_footnotes:[]};
spirit.notes.push(note);
const raw=[
  {book,number:2,verses:[verse("27","FIRST text")]},
  {book,number:3,verses:[spirit,verse("2","SERVANTS text")],chapterIntros:[{title:"ARTICLE",body:"A project article."}]},
  {book,number:4,verses:[verse("1","AFTER text")]},
];
const printing=groupEnglishExport(raw,{start:2,end:2});
assert.equal(printing.chapters.length,1);
assert.equal(printing.chapters[0].number,2);
assert.deepEqual(printing.chapters[0].verses.map(v=>v.label),["27","28","29"]);
assert.equal(printing.chapters[0].verses[1].notes[0],note);
assert.equal(printing.chapters[0].chapterIntros?.[0].title,"ARTICLE");
assert.equal(raw[1].verses[0].label,"1","project anchors do not change");
const headings=groupEnglishExport([{book:{...book,osis:"Ps"},number:51,verses:[verse("1","Heading A"),verse("2","Heading B"),verse("3","First line")]}]);
assert.deepEqual(headings.chapters[0].verses.map(v=>v.label),["Heading","Heading","1"]);
const unresolved=groupEnglishExport([{book:{...book,osis:"Num"},number:26,verses:[verse("1","Unknown boundary")]}]);
assert.equal(unresolved.chapters[0].verses[0].label,"Hebrew 26:1");
assert.equal(unresolved.withheld,1);

async function pdf() {
  const printed=sectionsForPrint({title:"Fixture",chapters:printing.chapters,notices:[],matter:[]},options);
  const last=printed.at(-1)!;
  assert([...last.blocks,...(last.studyFacing?.rows.flatMap(row=>row.commentary)??[])].some(block=>block.html.includes("Joel 2:28")));
  const result=await composeProjectPdf(printed,options,true);
  assert(result.pdf);
  const dir=mkdtempSync(join(tmpdir(),"numbered-export-"));
  try {
    const file=join(dir,"example.pdf");
    writeFileSync(file,result.pdf);
    const text=execFileSync("pdftotext",[file,"-"],{encoding:"utf8"});
    for(const part of ["Joel 2","Joel 2:28","SPIRIT text","PRESERVED COMMENTARY","ARTICLE"]) assert(text.includes(part),part);
    assert(!text.includes("AFTER text"));
  } finally { rmSync(dir,{recursive:true,force:true}); }
  console.log("Chapter range conversion, project defaults and PDF content verified.");
}
void pdf().catch(error => {console.error(error);process.exitCode=1;});
