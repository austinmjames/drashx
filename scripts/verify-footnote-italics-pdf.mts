/** Generate actual isolated Chromium PDF: node --import tsx scripts/verify-footnote-italics-pdf.mts [output.pdf] */
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { serializeFootnoteDocument } from "../lib/footnote-format";
import { sectionsForPrint } from "../lib/project-export-content";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { defaultsForExport } from "../lib/project-export-options";
import type { ExportData } from "../lib/project-export-data";

const body=serializeFootnoteDocument({type:"doc",content:[{type:"paragraph",content:[
  {type:"text",text:"See "},{type:"text",text:"Printed Title",marks:[{type:"italic"}]},
  {type:"text",text:" and שָׁלוֹם."},
]}]});
const book={id:1,title:"Genesis",chapterCount:50,sort:1,work:1,language:"he"};
const data:ExportData={title:"Footnote italic test",chapters:[{book,number:1,verses:[{
  label:"1",original:"בְּרֵאשִׁית",translation:"Translation {{fn:1}}",
  footnotes:[{sort_order:1,body}],
  notes:[{id:1,kind:"lemma",title:null,lemma:"Beginning",body:"Commentary {{fn:2}}",
    commentary_footnotes:[{sort_order:2,body}]}],
}]}],matter:[],notices:[],projectIntros:[{title:"Article",body:"Article text",body_doc:{type:"doc",content:[{type:"paragraph",content:[
  {type:"text",text:"Article text"},{type:"footnoteReference",attrs:{number:1,body}},
]}]}}]};
const options={...defaultsForExport(data.title,[1]),translation:true,commentary:true};
const sections=sectionsForPrint(data,options);
const notes=sections.flatMap(section=>section.blocks.flatMap(block=>block.notes));
assert.equal(notes.length,3);
assert(notes.every(note=>note.includes("<em>Printed Title</em>")&&!note.includes("dx-footnote")));
const result=await composeProjectPdf(sections,options,true);
assert(result.pdf?.subarray(0,4).toString()==="%PDF");
assert.match(result.pdf.toString("latin1"),/NotoSerif[^\s/]*Italic/);
if(process.argv[2])await writeFile(process.argv[2],result.pdf);
console.log("Actual PDF: translation, commentary and article italic footnotes, embedded italic font, page count",result.pageCount);
