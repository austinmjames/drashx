/** Real Chromium export test. Run with: node --import tsx scripts/verify-kdp-pdf.ts */
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import { KDP_HARDCOVER_TRIMS, KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN, hardcoverPreset } from "../lib/print";

async function main() {
  const genesis = {id:1,title:"Genesis",chapterCount:50,sort:1,work:1,language:"he"};
  const matthew = {id:2,title:"Matthew",chapterCount:28,sort:2,work:2,language:"grc"};
  // These legacy block assertions exercise the explicitly supported stacked layout.
  const options = {...defaultsForExport("Test Book", [genesis.id, matthew.id]),verseLayout:"stacked" as const};
  const chapters: ExportData["chapters"] = [
    {book:genesis,number:1,verses:[{
      label:"1",original:"בְּרֵאשִׁית בָּרָא אֱלֹהִים",translation:"In the beginning {{fn:7}}.",
      footnotes:[{sort_order:7,body:"Translation note"}],
      notes:[{id:1,kind:"lemma",title:null,lemma:"Beginning",body:"Read בָּרָא here {{fn:8}}.",
        commentary_footnotes:[{sort_order:8,body:"Commentary note"}]}],
    }]},
    {book:matthew,number:1,verses:[{
      label:"1",original:"Βίβλος γενέσεως Ἰησοῦ Χριστοῦ",translation:"The genealogy.",
      footnotes:[],notes:[],
    }]},
  ];
  const data: ExportData = {
    title:"Test Book",chapters,notices:[],matter:[
      {id:1,section:"front",kind:"dedication",position:1,title:"Dedication",start_on_recto:true,
        content:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"For the reader."}]}]},
        project_page_footnotes:[]},
    ],
  };
  assert.equal(parseExportOptions({...options,original:false,commentary:false,translation:false},[genesis]),"Turn on at least one content option.");
  assert.equal(parseExportOptions({...options,range:"chapters",book:1,start:40,end:55},[genesis]),"Enter a valid first and last chapter.");
  assert.equal(parseExportOptions({...options,bookIds:[]},[genesis,matthew]), "Choose the books you want to export.");
  assert.equal(parseExportOptions({...options,bookIds:[999]},[genesis,matthew]), "Choose the books you want to export.");
  assert.deepEqual(parseExportOptions(options,[genesis,matthew]),options);
  let sections = sectionsForPrint(data, options);
  assert.equal(sections.length, 5);
  assert.ok(sections[3].blocks.some(b=>b.html.includes('dir="rtl"')));
  assert.ok(sections[3].blocks.some(b=>b.notes.includes("Translation note") && !b.html.includes("{{fn:7}}")));
  const noCommentary = sectionsForPrint(data,{...options,commentary:false,front:false});
  assert(!noCommentary[3].blocks.some(b=>b.html.includes("Beginning")));
  assert.equal(hardcoverPreset(3,"standard",151).gutterIn,.95);
  assert.equal(hardcoverPreset(3,"minimal",151).gutterIn,.5 + KDP_MINIMAL_GUTTER_INK_ALLOWANCE_IN);
  const report = await composeProjectPdf(sections,options);
  assert.equal(report.pdf,null,"warning does not release an out-of-range PDF");
  assert.match(report.warning ?? "", /needs at least 75/);
  for (let trim=0; trim<KDP_HARDCOVER_TRIMS.length;trim++) {
    const spec = KDP_HARDCOVER_TRIMS[trim];
    options.trim = trim;
    options.margins = trim % 2 ? "minimal" : "standard";
    sections = sectionsForPrint(data,options);
    const result = await composeProjectPdf(sections,options,true);
    assert.equal(result.pageCount,5);
    assert.ok(result.pdf?.subarray(0,4).toString()==="%PDF");
    const media = /\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/.exec(result.pdf.toString("latin1"));
    assert(media,"PDF has a media box");
    assert(Math.abs(Number(media[1])-spec.widthIn*72)<1.3 && Math.abs(Number(media[2])-spec.heightIn*72)<1.3,"PDF media box matches its trim");
    if (process.argv[2]) await writeFile(`${process.argv[2]}/drashx-kdp-${trim}.pdf`,result.pdf);
  }
  const long = [...Array(551)].map((_,index) => ({ title:`Chapter ${index + 1}`, chapter:index + 1, folio:"arabic" as const, startOnRecto:false, blocks:[{html:"<p>Long book fixture</p>",notes:[]}] }));
  const longResult = await composeProjectPdf(long,options,true);
  assert.equal(longResult.pageCount,551);
  assert.match(longResult.warning ?? "", /at most 550/);
  assert.ok(longResult.pdf?.subarray(0,4).toString()==="%PDF");
  const eligible = await composeProjectPdf(long.slice(0,75),options);
  assert.equal(eligible.pageCount,75);
  assert.equal(eligible.warning,null);
  assert.ok(eligible.pdf?.subarray(0,4).toString()==="%PDF");
  console.log("Actual Chromium PDF verified for all five KDP trims.");
}
main().catch(error=>{console.error(error); process.exitCode=1});
