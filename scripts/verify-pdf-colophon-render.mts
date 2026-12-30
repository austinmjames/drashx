import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {composeProjectPdf} from "../lib/project-export-pdf";
import {defaultsForExport} from "../lib/project-export-options";
import {sectionsForPrint} from "../lib/project-export-content";
import type {ExportData} from "../lib/project-export-data";
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"hbo"};
const data:ExportData={title:"Synthetic",matter:[],notices:[],chapters:[{book,number:1,verses:[{sourceId:1,label:"1",original:"בְּרֵאשִׁית",translation:"In the beginning",footnotes:[],notes:[{id:1,kind:"note",title:"Sample note",lemma:null,body:"Synthetic commentary.",commentary_footnotes:[]}]}]}]};
let count:number|undefined;
for(const label of ["default","colophon"] as const){
 const options={...defaultsForExport("Synthetic",[1]),drashxColophon:label==="colophon",verseLayout:"stacked" as const};
 const result=await composeProjectPdf(sectionsForPrint(data,options),options,true);
 assert(result.pdf);assert.deepEqual(result.findings,[]);if(count!==undefined)assert.equal(result.pageCount,count);count=result.pageCount;
 await writeFile((process.env.DRASHX_COLOPHON_TEST_DIR??"/tmp")+"/"+label+".pdf",result.pdf);
 console.log(label,result.pageCount);
}
