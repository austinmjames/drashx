import assert from "node:assert/strict";
import {writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join} from "node:path";import {tmpdir} from "node:os";
import {defaultsForExport} from "../lib/project-export-options";
import {trimExportVerses} from "../lib/project-export-numbering";
import {sectionsForPrint} from "../lib/project-export-content";
import {composeProjectPdf} from "../lib/project-export-pdf";
import {composeProjectWord} from "../lib/word-export";
import {composeProjectEpub} from "../lib/epub-export";
import {writeScriptureExchange} from "../lib/scripture-exchange";
import type {PrintChapter,ExportData} from "../lib/project-export-data";
const book={id:1,osis:"Gen",title:"Genesis",chapterCount:50,sort:1,work:1,language:"he"};
const mark=(c:number,v:number)=>"QAEXPORT"+c+"X"+String(v).padStart(2,"0")+"MARK";
const ch=(number:number,count:number):PrintChapter=>({book,number,verses:Array.from({length:count},(_,i)=>({label:String(i+1),original:"אב",translation:mark(number,i+1),notes:[],footnotes:[]}))});
const options={...defaultsForExport("QA range",[1]),range:"chapters" as const,book:1,start:1,end:2,startVerse:30,endVerse:2,original:false,translation:true,commentary:false,annotatedOnly:false,contentsPage:false};
const chapters=trimExportVerses([ch(1,31),ch(2,25)],options);
const data:ExportData={title:"QA range",notices:[],matter:[],chapters};
const sections=sectionsForPrint(data,options);
const dir=mkdtempSync(join(tmpdir(),"dxrange-"));
const expected=[mark(1,30),mark(1,31),mark(2,1),mark(2,2)];const absent=[mark(1,29),mark(1,1),mark(2,3),mark(2,25)];
const check=(name:string,s:string)=>{for(const a of expected)assert(s.includes(a),name+" missing "+a);for(const a of absent)assert(!s.includes(a),name+" leaked "+a);console.log(name,"cross-chapter exact four markers PASS")};
try{
const pdf=await composeProjectPdf(sections,options,true);assert(pdf.pdf);const path=join(dir,"range.pdf");writeFileSync(path,pdf.pdf);check("PDF",execFileSync("pdftotext",["-raw",path,"-"],{encoding:"utf8"}));
const docx=join(dir,"range.docx");writeFileSync(docx,await composeProjectWord(sections,options,data.title));check("DOCX",execFileSync("unzip",["-p",docx,"word/document.xml"],{encoding:"utf8"}));
const epub=join(dir,"range.epub");writeFileSync(epub,composeProjectEpub(sections,options,data.title));check("EPUB",execFileSync("unzip",["-p",epub],{encoding:"utf8"}));
for(const f of ["usfm","usx"] as const)check(f,writeScriptureExchange(chapters,f,data.title).text);
}finally{rmSync(dir,{recursive:true,force:true})}
