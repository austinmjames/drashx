import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { defaultsForExport, effectiveVerseLayout } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import { withBookApparatus } from "../lib/book-apparatus";
import { composeProjectPdf } from "../lib/project-export-pdf";
import type { ExportData } from "../lib/project-export-data";
async function main(){
  const opts={...defaultsForExport("Study proof",[1]),contentsPage:true,referenceIndex:true,subjectTerms:"Sabbath"};
  assert.equal(effectiveVerseLayout(opts),"study-facing");
  const data:ExportData={title:"Study proof",notices:[],matter:[],chapters:[{
    book:{id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"},number:1,verses:[
      {label:"1",original:"בְּרֵאשִׁית בָּרָא",translation:"First flowing verse {{fn:1}}.",footnotes:[{sort_order:1,body:"Unique translation footnote."}],notes:[
        {id:1,kind:"commentary",title:"First study annotation",lemma:null,body:"Sabbath study from Genesis 2:1-3. {{fn:1}}",commentary_footnotes:[{sort_order:1,body:"Unique commentary footnote on Genesis 1:1."}]},
      ]},
      {label:"2",original:"וְהָאָרֶץ הָיְתָה",translation:"Second flowing verse.",footnotes:[],notes:[
        {id:2,kind:"commentary",title:"Second study annotation",lemma:null,body:"Historical context for the second verse.",commentary_footnotes:[]},
      ]},
      {label:"3",original:"וַיֹּאמֶר אֱלֹהִים",translation:"Third flowing verse.",footnotes:[],notes:[]},
    ]
  }]};
  const sections=withBookApparatus(sectionsForPrint(data,opts),opts);
  const chapter=sections.find(s=>s.studyFacing)!;
  assert(chapter.studyFacing?.flowing);
  assert.equal(chapter.studyFacing.rows.length,3);
  assert.equal(chapter.studyFacing.rows[0].right.notes.length,0);
  const pdf=await composeProjectPdf(sections,opts,true);assert(pdf.pdf);
  const dir=await mkdtemp(join(tmpdir(),"study-facing-"));
  try {
    const path=join(dir,"proof.pdf");await writeFile(path,pdf.pdf);
    const text=execFileSync("pdftotext",["-raw",path,"-"],{encoding:"utf8"});
    const pages=text.split("\f");
    const left=pages.findIndex(p=>p.includes("First flowing verse"));
    const right=left+1;
    assert(left>=0&&left%2===1,"translation on even physical page");
    assert.match(pages[left],/First flowing verse[\s\S]*Second flowing verse[\s\S]*Third flowing verse/);
    assert.match(pages[left],/First flowing verse\s*a\s*\./);
    assert.match(pages[left],/a\s+Unique translation footnote/);
    assert.match(pages[right],/GENESIS/i);
    assert.match(pages[right],/[\u0590-\u05ff]/u);
    assert.doesNotMatch(pages[right],/First flowing verse/);
    for(const term of ["First study annotation","Second study annotation","Unique translation footnote","Unique commentary footnote"]){
      assert.equal(text.split(term).length-1,1,term+" must print exactly once");
    }
    assert.match(text,/Contents/);assert.match(text,/Scripture index/);assert.match(text,/Subject index/);
    assert.match(text,/Sabbath\s+\d+/);
    console.log("Study default: facing parity, flowing verses, unique commentary and translation/annotation footnotes, TOC and index locators verified.");
  }finally{await rm(dir,{recursive:true,force:true});}
}
void main().catch(error=>{console.error(error);process.exitCode=1});
