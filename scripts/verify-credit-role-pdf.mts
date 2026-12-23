/** Real physical PDF, synthetic text only. */
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {sectionsForPrint} from "../lib/project-export-content";
import {defaultsForExport,parseExportOptions} from "../lib/project-export-options";
import {composeProjectPdf} from "../lib/project-export-pdf";
import {creditRoleFromText} from "../lib/export-credits";
import type {ExportData} from "../lib/project-export-data";
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"};
const data:ExportData={title:"Synthetic credit role proof",notices:[],matter:[],chapters:[{book,number:1,verses:[{label:"1",original:"בְּרֵאשִׁית",translation:"In the beginning.",notes:[],footnotes:[]}]}]};
const options=defaultsForExport(data.title,[book.id]);
const parsed=parseExportOptions({...options,credits:[
 {name:"WriterAlpha",...creditRoleFromText("author",true)},
 {name:"CriticBeta",...creditRoleFromText(" Source   Critic ",true)},
 {name:"ContributorGamma",...creditRoleFromText("Contributor",true)},
 {name:"ReviewerDelta",...creditRoleFromText("Translator",true)},
]},[book]);
assert.notEqual(typeof parsed,"string");
if(typeof parsed==="string")throw new Error(parsed);
const result=await composeProjectPdf(sectionsForPrint(data,parsed),parsed,true);
assert(result.pdf&&result.pdf.toString("ascii",0,4)==="%PDF");
const output=spawnSync("pdftotext",["-layout","-","-"],{input:result.pdf,encoding:"utf8"});
assert.equal(output.status,0);
const text=output.stdout;
for (const label of ["WriterAlpha","Source Critic: CriticBeta","Contributor: ContributorGamma","Translator: ReviewerDelta"]) assert(text.includes(label),text);
assert(text.indexOf("WriterAlpha")<text.indexOf("CriticBeta")&&text.indexOf("CriticBeta")<text.indexOf("ContributorGamma")&&text.indexOf("ContributorGamma")<text.indexOf("ReviewerDelta"),text);
console.log("Actual PDF credit role spelling, contributor, translator and row order PASS");
