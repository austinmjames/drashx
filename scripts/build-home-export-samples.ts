import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport, type ExportOptions } from "../lib/project-export-options";
import { composeProjectPdf } from "../lib/project-export-pdf";

async function main(){
const dest = process.argv[2];
assert(dest, "Choose a local output directory");
await mkdir(dest, {recursive:true});
const title = "The Opening of Genesis";
const data: ExportData = {
  title,
  matter: [],
  notices: [],
  chapters: [{
    book: {id:1, title:"Genesis", osis:"Gen", chapterCount:50, sort:1, work:1, language:"he"},
    number:1,
    verses: [{
      label:"1", original:"בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ",
      translation:"In the beginning God created the heaven and the earth.",
      notes:[
        { id:1, kind:"commentary", title:"The heavens and the earth", lemma:null,
          body:"The opening verse names the heavens and the earth together. The next verse narrows attention to the earth.",
          commentary_footnotes:[] },
        { id:2, kind:"sidenote", title:"Reading note", lemma:null,
          body:"Read the first verse alongside the description that follows before comparing other creation accounts.",
          commentary_footnotes:[] }
      ],
      footnotes:[],
    }],
    chapterIntros:[{
      title:"Before the first day",
      body:"The opening lines of Genesis move from the heavens and the earth to the waters and, then, to light. This short reading guide follows that change in focus.",
    }],
  }],
};
const defaults=defaultsForExport(title,[1]);
const layouts: [string, ExportOptions][] = [
  ["parallel-text", {...defaults,verseColumns:2,commentaryColumns:2}],
  ["separate-article", {...defaults,original:false,articlePlacement:"separate",commentaryColumns:1}],
];
for(const [id,options] of layouts){
  const sections=sectionsForPrint(data,options);
  const result=await composeProjectPdf(sections,options,true);
  assert(result.pdf?.subarray(0,4).toString()==="%PDF");
  await writeFile(join(dest,id+".pdf"),result.pdf);
  console.log(id,result.pageCount);
}

}
void main().catch(error=>{console.error(error);process.exitCode=1;});
