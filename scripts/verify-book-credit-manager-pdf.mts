/** Real PDF assembly from the actual isolated SQL projection, no real manuscript. */
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {decodeCreditCatalog,restoreContributorCredits,resolveCurrentCredits} from "../lib/publication-credits";
import {defaultsForExport} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import {composeProjectPdf} from "../lib/project-export-pdf";
import type {ExportData} from "../lib/project-export-data";
const path=process.env.DRASHX_CREDIT_MANAGER_PDF_FIXTURE;assert(path);
const raw:unknown[]=JSON.parse(await readFile(path,"utf8"));
const approved=decodeCreditCatalog(raw[0]),uncredited=decodeCreditCatalog(raw[1]);assert(approved?.enabled&&uncredited?.enabled);
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"};
const data:ExportData={title:"Synthetic credits",notices:[],matter:[],chapters:[{book,number:1,verses:[{label:"1",original:"בְּרֵאשִׁית",translation:"In the beginning.",notes:[],footnotes:[]}]}]};
const initial=defaultsForExport(data.title,[book.id]);
const withCredit=restoreContributorCredits(initial,approved);
assert.equal(typeof resolveCurrentCredits(withCredit,uncredited,true),"string","Old preview cannot print a withdrawn credit");
for(const [index,catalog] of [approved,uncredited].entries()){
 const restored=restoreContributorCredits(index?withCredit:initial,catalog);
 const options=resolveCurrentCredits(restored,catalog,true);assert(typeof options!=="string",String(options));
 const out=await composeProjectPdf(sectionsForPrint(data,options),options,true);assert.equal(out.pdf?.toString("ascii",0,4),"%PDF");
 const text=spawnSync("pdftotext",["-layout","-","-"],{input:out.pdf,encoding:"utf8"});assert.equal(text.status,0);
 assert.equal(text.stdout.includes("Revised future"),index===0);assert.equal(text.stdout.includes("New role"),index===0);
}
console.log("Actual PDF saved credit name/role printed, explicit Uncredited omitted, stale preview rejected PASS");
