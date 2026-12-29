import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { defaultsForExport } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import { withBookApparatus } from "../lib/book-apparatus";
import { composeProjectPdf } from "../lib/project-export-pdf";
import type { ExportData } from "../lib/project-export-data";

async function main(){
 const book={id:29,title:"Job",osis:"Job",chapterCount:42,sort:29,work:1,language:"he"};
 const options={...defaultsForExport("Density proof",[29]),contentsPage:true,articlePlacement:"separate" as const};
 assert.equal(options.footnoteColumns,1);
 const expected:string[]=[];
 const token=(s:string)=>{expected.push(s);return s};
 let id=0;
 const data:ExportData={title:"Density proof",notices:[],matter:[],projectIntros:[{title:"Sample introduction A",body:"First illustrative article."},{title:"Sample introduction B",body:"Second illustrative article."}],chapters:Array.from({length:42},(_,i)=>{
   const n=i+1;
   return {book,number:n,verses:[{label:"1",original:"אִ֛ישׁ הָיָ֥ה בְאֶֽרֶץ־ע֖וּץ אִיּ֣וֹב שְׁמ֑וֹ",translation:token("VerseMarker"+n)+" A short text."+(n===1?" {{fn:1}}":""),footnotes:n===1?[{sort_order:1,body:token("SingleColumnFootnote")+" "+("An extended editorial note flows across the available full page width. ".repeat(4))}]:[],notes:Array.from({length:n===1?30:2},(_,j)=>({id:++id,kind:"commentary",title:null,lemma:null,body:token("NoteMarker"+n+"X"+j)+" "+("The commentary is long enough to test a natural break without dropping the rest. ".repeat(n===1?10:1)),commentary_footnotes:[]}))}]};
 })};
 const sections=withBookApparatus(sectionsForPrint(data,options),options);
 const toc=sections.find(s=>s.title==="Contents")!;
 assert.equal(toc.blocks.filter(b=>b.html.includes("Chapter ")).length,42);
 assert.equal(toc.blocks.filter(b=>b.html.includes("Sample introduction")).length,2);
 assert(toc.blocks.some(b=>b.lead?.includes("Scripture")));
 assert(toc.blocks.some(b=>b.lead?.includes("Articles")));
 const result=await composeProjectPdf(sections,options,true);
 assert(result.pdf);
 const text=execFileSync("pdftotext",["-layout","-","-"],{input:result.pdf,encoding:"utf8"});
 const pages=text.split("\f");
 for(const marker of expected)assert.equal([...text.matchAll(new RegExp("\\b"+marker+"\\b","g"))].length,1,marker+" printed once");
 // Forty-two small chapters no longer force eighty-four scripture pages.
 assert(result.pageCount<35,`unexpected ${result.pageCount} pages for mostly tiny chapters`);
 assert.equal(pages.filter(p=>/Chapter \d+\s+\d+/u.test(p)).length,1,"all 42 chapter locators fit together");
 assert(pages.some(p=>/Articles[\s\S]*Sample introduction A\s+[ivxl]+/u.test(p)&&!/Chapter \d+\s+\d+/u.test(p)),"articles have a separate contents page");
 for(let n=1;n<=42;n++){
   const entry=new RegExp("Chapter "+n+"\\s+(\\d+)\\s*$","mu").exec(text);
   assert(entry,`chapter ${n} has a printed locator`);
   const page=pages.find(p=>new RegExp("\\bVerseMarker"+n+"\\b").test(p))!;
   assert.equal(Number(page.trim().split("\n").at(-1)?.trim()),Number(entry[1]),"chapter locator points to the actual verse page");
 }
 assert.match(text,/Sample introduction A\s+[ivxl]+/u);
 assert.match(text,/Sample introduction B\s+[ivxl]+/u);
 assert(pages.some(p=>[...p.matchAll(/\bVerseMarker\d+\b/gu)].length>1),"a shared spread may cross chapter boundaries");
 assert(text.split("\n").every(line=>[...line.matchAll(/\bVerseMarker\d+\b/gu)].length<=1),"new chapter starts on its own line even when sharing a spread");
 console.log(`Density proof: ${result.pageCount} pages, all ${expected.length} markers once, actual chapter and article locators verified.`);
}
void main().catch(e=>{console.error(e);process.exitCode=1;});
