import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {defaultsForExport} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import {composeProjectPdf} from "../lib/project-export-pdf";
import {composeProjectWord} from "../lib/word-export";
import {composeProjectEpub} from "../lib/epub-export";
import type {ExportData} from "../lib/project-export-data";
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"hbo"};
const options={...defaultsForExport("Annotated proof",[1]),annotatedOnly:true,commentaryColumns:1 as const,front:false,back:false};
const data:ExportData={title:"Annotated proof",notices:[],matter:[],chapters:[{book,number:1,verses:[
 {sourceId:1,passageGroup:1,label:"1",original:"בְּרֵאשִׁית",translation:"FIRSTQUOTATION {{fn:1}}",footnotes:[{sort_order:1,body:"FIRSTFOOTNOTE"}],notes:[{id:11,kind:"note",title:"",lemma:null,body:Array.from({length:18},(_,i)=>"COMMENTARYITEM"+i+" "+("This commentary paragraph keeps its connection to the selected passage. ".repeat(6))).join("\n\n"),commentary_footnotes:[],end_verse_id:2}]},
 {sourceId:2,passageGroup:1,label:"2",original:"הָיְתָה",translation:"SECONDQUOTATION",notes:[],footnotes:[]},
 {sourceId:3,label:"3",original:"אוֹר",translation:"OMITTHIS",notes:[],footnotes:[]},
 {sourceId:4,passageGroup:4,label:"4",original:"טוֹב",translation:"LASTQUOTATION",footnotes:[],notes:[{id:12,kind:"note",title:"",lemma:null,body:"LASTCOMMENTARY",commentary_footnotes:[]}]}
]}]};
const sections=sectionsForPrint(data,options);
const result=await composeProjectPdf(sections,options,true);
assert(result.pdf,JSON.stringify(result.findings));
const text=execFileSync("pdftotext",["-layout","-","-"],{input:result.pdf,encoding:"utf8"});
const markers=["FIRSTQUOTATION","SECONDQUOTATION",...Array.from({length:18},(_,i)=>"COMMENTARYITEM"+i),"LASTQUOTATION","LASTCOMMENTARY"];
for(const marker of markers)assert.equal((text.match(new RegExp("\\b"+marker+"\\b","g"))??[]).length,1,marker);
for(let i=1;i<markers.length;i++)assert(text.indexOf(markers[i-1])<text.indexOf(markers[i]),markers[i]);
assert.equal((text.match(/FIRSTFOOTNOTE/g)??[]).length,1);
assert(!text.includes("OMITTHIS")&&result.pageCount>2);
const dir=mkdtempSync(join(tmpdir(),"inline-annotated-"));
try{
 writeFileSync(join(dir,"inline.docx"),await composeProjectWord(sections,options,data.title));
 writeFileSync(join(dir,"inline.epub"),composeProjectEpub(sections,options,data.title));
 const word=execFileSync("unzip",["-p",join(dir,"inline.docx"),"word/document.xml"],{encoding:"utf8"});
 const epub=execFileSync("unzip",["-p",join(dir,"inline.epub"),"EPUB/text/*.xhtml"],{encoding:"utf8"});
 assert.match(word,/w:pStyle w:val="ScriptureQuote"/);
 assert.match(epub,/class="inline-passage inline-passage-start"/);
 for(const file of [word,epub]){
  assert(!file.includes("OMITTHIS"));
  assert(file.indexOf("FIRSTQUOTATION")<file.indexOf("COMMENTARYITEM0")&&file.indexOf("COMMENTARYITEM17")<file.indexOf("LASTQUOTATION"));
 }
 if(process.env.DRASHX_INLINE_SAMPLE)writeFileSync(process.env.DRASHX_INLINE_SAMPLE,result.pdf);
}finally{rmSync(dir,{recursive:true,force:true});}
console.log("Actual PDF, Word and EPUB: inline passages, multi-page commentary and one occurrence of each selected marker passed.");
