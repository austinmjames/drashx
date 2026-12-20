/** Offline physical-page regression. Run: node --import tsx scripts/verify-facing-annotation-pdf.ts */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport, type ExportOptions } from "../lib/project-export-options";
import { composeProjectPdf } from "../lib/project-export-pdf";

const token = /\b(?:SourceVerse|EnglishVerse|TranslationFoot|CommentaryBody|CommentaryFoot|SidenoteBody|SidenoteFoot)\d{3}\b/g;
const annotation = /^(?:TranslationFoot|CommentaryBody|CommentaryFoot|SidenoteBody|SidenoteFoot)/;
const suffix = (i: number) => String(i).padStart(3, "0");
const verseCount = 44;
const book = {id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"he"};
const data:ExportData = {
  title:"Synthetic facing proof", notices:[], matter:[],
  chapters:[{book,number:1,verses:Array.from({length:verseCount},(_, index)=>{
    const label=String(index+1), id=suffix(index+1);
    return {
      label,
      original:`SourceVerse${id} בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית בראשית`,
      translation:`EnglishVerse${id} {{fn:1}} and a short translation.`,
      footnotes:[{sort_order:1,body:`TranslationFoot${id} file note.`}],
      notes:[
        {id:index*2+1,kind:"note",title:null,lemma:null,
          body:`CommentaryBody${id} {{fn:1}} Interpretation and context for this synthetic passage; a comparison of two alternate proposals.\n\nA separate second paragraph of analysis makes the facing spreads cross extra boundaries.`,
          commentary_footnotes:[{sort_order:1,body:`CommentaryFoot${id} print note.`}]},
        {id:index*2+2,kind:"sidenote",title:null,lemma:null,body:`SidenoteBody${id} {{fn:1}} Side explanation.`,
          commentary_footnotes:[{sort_order:1,body:`SidenoteFoot${id} boxed annotation note.`}]},
      ],
    };
  })}],
};

async function compose(options: ExportOptions) {
  const result=await composeProjectPdf(sectionsForPrint(data,options),options,true);
  const pdf = result.pdf;
  assert.ok(pdf, "Chromium should produce a PDF");
  assert.equal(pdf.toString("ascii",0,4), "%PDF");
  const out=spawnSync("pdftotext",["-bbox","-","-"],{input:pdf,encoding:"utf8",maxBuffer:16*1024*1024});
  assert.equal(out.status,0,"install pdftotext to inspect real physical pages");
  const pages=[...out.stdout.matchAll(/<page\b[^>]*>([\s\S]*?)<\/page>/g)].map(([,body])=>{
    const found=new Map<string,number>();
    for(const [, y, word] of body.matchAll(/<word xMin="[^"]+" yMin="([^"]+)" xMax="[^"]+" yMax="[^"]+">([^<]+)<\/word>/g)){
      const match=[...word.matchAll(token)];
      for (const [value] of match) {
        assert.ok(!found.has(value),`Duplicate ${value} on a physical page`);
        found.set(value,Number(y));
      }
    }
    return found;
  });
  assert.equal(pages.length,result.pageCount,"real physical page count matches paginator");
  return pages;
}

async function verifySpread(options: ExportOptions, kind: "all" | "no-sidenotes" | "no-commentary") {
  const pages=await compose(options);
  const contentPages=pages.map((page,index)=>({page,index})).filter(({page})=>page.size>0);
  assert.ok(contentPages.length>=6,"fixture should force several multi-page spreads");
  assert.equal(contentPages.length%2,0);
  const all=new Map<string,number>();
  const originalLeft=options.verseLayout==="original-left";
  for(let i=0;i<contentPages.length;i+=2) {
    const left=contentPages[i], right=contentPages[i+1];
    assert.equal((left.index+1)%2,0,"a bound left page must be physically even");
    assert.equal(right.index,left.index+1,"both halves must occupy adjacent physical pages");
    const annotations=(page: Map<string,number>)=>[...page.keys()].filter(word=>annotation.test(word)).sort();
    assert.deepEqual(annotations(left.page),annotations(right.page),`annotations drifted on spread ${left.index+1}`);
    for(const label of annotations(left.page)){
      assert.ok(Math.abs(left.page.get(label)!-right.page.get(label)!)<=1,`${label} vertical alignment drifted on spread ${left.index+1}`);
    }
    const source = originalLeft ? left.page : right.page;
    const translation = originalLeft ? right.page : left.page;
    assert.ok(![...source.keys()].some(word=>word.startsWith("EnglishVerse")));
    assert.ok(![...translation.keys()].some(word=>word.startsWith("SourceVerse")));
    assert.deepEqual([...source.keys()].filter(word=>word.startsWith("SourceVerse")).map(word=>word.slice(-3)).sort(),
      [...translation.keys()].filter(word=>word.startsWith("EnglishVerse")).map(word=>word.slice(-3)).sort(),"verses stayed paired at page boundaries");
    for(const page of [left.page,right.page]) for(const word of page.keys()) all.set(word,(all.get(word)??0)+1);
  }
  for(let i=1;i<=verseCount;i++){
    const id=suffix(i);
    assert.equal(all.get(`SourceVerse${id}`),1);
    assert.equal(all.get(`EnglishVerse${id}`),1);
    assert.equal(all.get(`TranslationFoot${id}`),2);
    for (const prefix of ["CommentaryBody","CommentaryFoot"]) assert.equal(all.get(prefix+id)??0,kind==="no-commentary"?0:2);
    for (const prefix of ["SidenoteBody","SidenoteFoot"]) assert.equal(all.get(prefix+id)??0,kind==="all"?2:0);
  }
  console.log(`${options.verseLayout} (${kind}): ${contentPages.length} physical pages stayed aligned, correct order and annotation settings.`);
}

async function main(){
  const base={...defaultsForExport("Synthetic facing proof",[1]),trim:0,commentaryColumns:1 as const,footnoteColumns:2 as const};
  await verifySpread({...base,verseLayout:"original-left"},"all");
  await verifySpread({...base,verseLayout:"translation-left"},"all");
  await verifySpread({...base,verseLayout:"translation-left",sidenotes:false},"no-sidenotes");
  await verifySpread({...base,verseLayout:"original-left",commentary:false},"no-commentary");
  const single=await compose({...base,verseLayout:"original-left",translation:false});
  const singleTokens=single.flatMap(page=>[...page.keys()]);
  for(let i=1;i<=verseCount;i++){
    const id=suffix(i);
    assert.equal(singleTokens.filter(word=>word===`SourceVerse${id}`).length,1);
    assert.equal(singleTokens.filter(word=>word===`CommentaryFoot${id}`).length,1);
  }
  assert.ok(!singleTokens.some(word=>word.startsWith("EnglishVerse")||word.startsWith("TranslationFoot")));
  console.log("Turning translation off restores single-page layout with no translation text or footnotes.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
