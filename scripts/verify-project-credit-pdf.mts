/** Uses the real isolated SQL projections emitted by verify-project-credit-choices.mjs. */
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {decodeCreditCatalog,restoreContributorCredits,resolveCurrentCredits} from "../lib/publication-credits";
import {defaultsForExport} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import {composeProjectPdf} from "../lib/project-export-pdf";
import type {ExportData} from "../lib/project-export-data";
const fixture=process.env.DRASHX_PROJECT_CREDIT_PDF_FIXTURE;
assert(fixture,"Set isolated SQL fixture output path");
const raw:unknown[]=JSON.parse(await readFile(fixture,"utf8"));
assert.equal(raw.length,2);
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"};
for(const [index,entry] of raw.entries()){
 const catalog=decodeCreditCatalog(entry);assert(catalog?.enabled);
 const wanted=index===0?"First Book Pen":"Second Book Pen",other=index===0?"Second Book Pen":"First Book Pen";
 const data:ExportData={title:"Synthetic scoped credit proof "+index,notices:[],matter:[],chapters:[{book,number:1,verses:[{label:"1",original:"בְּרֵאשִׁית",translation:"In the beginning.",notes:[],footnotes:[]}]}]};
 const restored=restoreContributorCredits(defaultsForExport(data.title,[book.id]),catalog);
 const resolved=resolveCurrentCredits(restored,catalog,true);
 assert(typeof resolved!=="string",String(resolved));
 const result=await composeProjectPdf(sectionsForPrint(data,resolved),resolved,true);
 assert(result.pdf&&result.pdf.toString("ascii",0,4)==="%PDF");
 const output=spawnSync("pdftotext",["-layout","-","-"],{input:result.pdf,encoding:"utf8"});
 assert.equal(output.status,0);assert(output.stdout.includes(wanted));assert(output.stdout.includes("Free Default"));assert(!output.stdout.includes(other));
}
console.log("Actual PDF project-specific pen name isolation, global fallback and SQL projection parity PASS");
