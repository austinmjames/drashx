/** Actual print proof using three verses from each bundled, attributed source.
 * Run with Poppler and the normal PDF renderer; no hosted data or paid provider. */
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {defaultsForExport} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import {withBookApparatus} from "../lib/book-apparatus";
import {composeProjectPdf} from "../lib/project-export-pdf";
import type {ExportData,PrintChapter} from "../lib/project-export-data";
const chapter=(file:string,book:PrintChapter["book"],id:number):PrintChapter=>{
 const source=JSON.parse(readFileSync(file,"utf8"));
 return {book,number:1,verses:source.verses.filter((v:{chapter:number;number:number})=>v.chapter===1&&v.number<=3).map((v:{number:number;original:string;translation:string})=>({label:String(v.number),original:v.original,translation:v.translation+(v.number===1?" {{fn:1}}":""),footnotes:v.number===1?[{sort_order:1,body:"Mixed language footnote: שָׁלוֹם · Ἐν ἀρχῇ · שלום."}]:[],notes:[{id:id+v.number,kind:"commentary",title:"QA commentary "+id+"-"+v.number,lemma:null,body:"Text direction check: Hebrew שָׁלוֹם, Greek Ἐν ἀρχῇ, English begins here. This is a synthetic typography note.",commentary_footnotes:[]}]}))};
};
const he=chapter("data/texts/tanakh/genesis.json",{id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"},100);
const gr=chapter("data/texts/nt/john.json",{id:2,title:"John",osis:"John",chapterCount:21,sort:2,work:2,language:"grc"},200);
const data:ExportData={title:"Mixed script private typography QA",notices:[],matter:[],chapters:[he,gr]};
const options={...defaultsForExport(data.title,[1,2]),contentsPage:true};
const temp=mkdtempSync(join(tmpdir(),"mixed-script-pdf-"));
const hebrew=(text:string)=>[...text.normalize("NFD")].filter(c=>/[\u0590-\u05ff]/u.test(c)).sort().join("");
const greek=(text:string)=>[...text.normalize("NFD")].filter(c=>/[\p{Script=Greek}\p{M}]/u.test(c)).join("");
try{
 let previous="";
 for(let i=1;i<=2;i++){
  const result=await composeProjectPdf(withBookApparatus(sectionsForPrint(data,options),options),options,true);
  assert(result.pdf);
  const path=join(temp,"proof-"+i+".pdf");writeFileSync(path,result.pdf);
  const text=execFileSync("pdftotext",["-raw",path,"-"],{encoding:"utf8"});
  assert(!text.includes("\uFFFD"),"no replacement glyph");
  const pages=text.split("\f").filter(page=>page.trim());
  assert.equal(pages.length,result.pageCount);
  const leftHe=pages.findIndex(page=>page.includes(he.verses[0].translation.split(" {{")[0]));
  const leftGr=pages.findIndex(page=>page.includes(gr.verses[0].translation.split(" {{")[0]));
  assert(leftHe>=0&&leftHe%2===1&&leftGr>=0&&leftGr%2===1,"English facing pages on even physical pages");
  // Poppler's RTL extraction is visually ordered; compare every Hebrew letter
  // and combining mark, not extraction order. Visual reading order is checked separately.
  const originalHe=pages[leftHe+1].split(/1:2 QA commentary/u)[0];
  const originalGr=pages[leftGr+1].split(/1:2 QA commentary/u)[0];
  assert.equal(hebrew(originalHe),hebrew(he.verses.map(v=>v.original).join(" ")));
  assert.equal(greek(originalGr),greek(gr.verses.map(v=>v.original).join(" ")));
  assert.equal((text.match(/Mixed language footnote:/g)??[]).length,2);
  for(const n of [101,102,103,201,202,203]){
   const id=n>=200?200:100;
   assert.equal(text.split("QA commentary "+id+"-"+(n-id)).length-1,1);
  }
  const fontRows=execFileSync("pdffonts",[path],{encoding:"utf8"}).trim().split("\n").slice(2);
  assert(fontRows.length>=4&&fontRows.every(row=>/\byes\s+yes\s+yes\s+\d+\s+\d+\s*$/u.test(row)),"every font embedded, subset, with Unicode mapping");
  const info=execFileSync("pdfinfo",[path],{encoding:"utf8"});
  assert.match(info,/Page size:\s+504 x 720 pts/u);
  if(i===2)assert.equal(text,previous,"repeat export text and pagination identical");
  previous=text;
  console.log("Actual mixed-direction 7×10-inch PDF",i,":",result.pageCount,"pages; Hebrew marks, Greek text, paired folios, sources, footnotes and embedded fonts verified.");
 }
}finally{rmSync(temp,{force:true,recursive:true});}
