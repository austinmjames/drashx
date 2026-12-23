/** Real PDF proof using the supported max-length article; synthetic text only. */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {sectionsForPrint} from "../lib/project-export-content";
import {defaultsForExport} from "../lib/project-export-options";
import {composeProjectPdf} from "../lib/project-export-pdf";
import {inspectIntroDocument} from "../lib/chapter-intro-document";
import type {ExportData} from "../lib/project-export-data";
const prefix="Synthetic long article paragraph with Hebrew שָׁלוֹם and Greek λόγος. ";
const end=" FinalArticleMarker282";
const count=(s:string)=>[...s].length;
const target=150000;
let text=prefix.repeat(Math.floor((target-count(end))/count(prefix)));
text+="a".repeat(target-count(end)-count(text))+end;
// Exact main-text length with paragraph separators: preserve whole source words.
const content=[];let remaining=text;
while(remaining.length>500){
 const cut=remaining.lastIndexOf(" ",500);
 if(cut<1)throw Error("Fixture word too long");
 content.push({type:"paragraph",content:[{type:"text",text:remaining.slice(0,cut)}]});
 remaining=remaining.slice(cut+1);
}
content.push({type:"paragraph",content:[{type:"text",text:remaining}]});
const parsed=inspectIntroDocument(JSON.stringify({type:"doc",content}));
assert(parsed.ok);assert.equal(parsed.count,150000);
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"};
const data:ExportData={title:"Synthetic long article",notices:[],matter:[],projectIntros:[{title:"Length proof",body:parsed.body,body_doc:parsed.document}],chapters:[{book,number:1,verses:[{label:"1",original:"בְּרֵאשִׁית",translation:"In the beginning.",notes:[],footnotes:[]}]}]};
const options={...defaultsForExport(data.title,[1]),commentary:true};
const result=await composeProjectPdf(sectionsForPrint(data,options),options,true);
assert(result.pdf?.toString("ascii",0,4)==="%PDF");assert(result.pageCount>30);
const extracted=spawnSync("pdftotext",["-","-"],{input:result.pdf,encoding:"utf8",maxBuffer:10_000_000});
assert.equal(extracted.status,0);assert.match(extracted.stdout,/FinalArticleMarker282/);
assert.match(extracted.stdout,/Synthetic long article paragraph/);
console.log("Actual 150,000-character formatted article PDF, final marker retained, pages:",result.pageCount);
