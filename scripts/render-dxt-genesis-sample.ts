import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport, type ExportOptions } from "../lib/project-export-options";
import { withBookApparatus } from "../lib/book-apparatus";
import { composeProjectPdf } from "../lib/project-export-pdf";

async function main() {
  const dest = process.argv[2];
  assert(dest, "Choose the private sample directory");
  const data = JSON.parse(await readFile(join(dest,"genesis-export.json"),"utf8")) as ExportData;
  assert.equal(data.chapters.length,50);
  assert.equal(data.chapters.reduce((a,c)=>a+c.verses.length,0),1533);
  const stacked=process.argv[3]==="stacked";
  const defaults = defaultsForExport(data.title,[1]);
  const options: ExportOptions = {
    ...defaults,verseLayout:stacked?"stacked":"study-facing",verseColumns:1,commentaryColumns:2,footnoteColumns:2,
    contentsPage:true, fields:{...defaults.fields,title:"Genesis",subtitle:"A DrashX Study Edition",translator:"DrashX Translation (DXT)",edition:"2026",publisher:"DrashX",year:"2026",rights:"Private editorial sample. DXT translation supplied as public domain."}
  };
  const sections=sectionsForPrint(data,options);
  // The current live exporter always cites the standard JPS base when Hebrew
  // is present. This explicitly DXT-only private sample must not imply that it
  // uses the JPS wording; retain Hebrew attribution and explicit DXT credit.
  const copyright=sections.find(section=>section.title==="Copyright");
  assert(copyright,"Expected copyright section");
  assert(copyright.blocks.some(block=>block.html.includes("Open Scriptures Hebrew Bible")));
  assert(copyright.blocks.some(block=>block.html.includes("DrashX Translation (DXT), 2026")));
  const oldCount=copyright.blocks.length;
  copyright.blocks=copyright.blocks.filter(block=>!block.html.includes("Base English for the Hebrew Bible: JPS 1917"));
  assert.equal(copyright.blocks.length,oldCount-1);
  if(stacked){
    for(const section of sections){
      if(!section.chapter)continue;
      const rows: NonNullable<typeof section.studyRows>=[];
      const opening: typeof section.blocks=[];
      for(const block of section.blocks){
        if(block.html.startsWith('<div class="verse">'))rows.push({verse:block,commentary:[]});
        else if(rows.length)rows.at(-1)!.commentary.push(block);
        else opening.push(block);
      }
      for(const row of rows){
        const blocks=row.commentary;
        if(blocks[0]?.html.startsWith('<h4 class="reference">')&&blocks[1]){
          blocks[1].html=blocks[0].html+blocks[1].html;blocks.shift();
        }
      }
      section.blocks=opening;section.studyRows=rows;
    }
    assert.equal(sections.reduce((count,section)=>count+(section.studyRows?.length??0),0),1533);
  }else{
    assert.equal(sections.reduce((count,section)=>count+(section.studyFacing?.rows.length??0),0),1533);
  }
  const result=await composeProjectPdf(withBookApparatus(sections,options),options,true);
  assert(result.pdf?.subarray(0,4).toString()==="%PDF");
  await writeFile(join(dest,stacked?"genesis-study-edition-stacked.pdf":"genesis-study-edition-flowing.pdf"),result.pdf);
  console.log(JSON.stringify({pages:result.pageCount,warning:result.warning}));
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
