// Offline actual-print proof. Render every page-count band with mixed original scripts.
// Use a local PDF raster/ink-bound checker to verify the actual pages, not only CSS.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { composeProjectPdf } from "../lib/project-export-pdf";
import { defaultsForExport } from "../lib/project-export-options";
import type { PrintSection } from "../lib/project-export-content";
async function main() {
 const out=process.argv[2];if(!out)throw Error("Specify a local output directory");
 const options={...defaultsForExport("Synthetic print ink proof",[1]),trim:3,margins:"minimal" as const};
 for(const count of [75,151,301,501]){
  const sections:PrintSection[]=Array.from({length:count},(_,i)=>({
   title:`Proof ${i+1}`,folio:"arabic",startOnRecto:false,
   blocks:[{html:`<p><bdi lang="he" dir="rtl">בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת</bdi> English and <bdi lang="grc" dir="ltr">Ἐν ἀρχῇ ἦν ὁ λόγος</bdi>.</p><p dir="rtl" lang="he">בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת שָׁמַיִם</p><p dir="ltr" lang="grc">Ἐν ἀρχῇ ἦν ὁ λόγος· ἡ δὲ γῆ ἦν.</p><p><bdi lang="he" dir="rtl">וַיֹּאמֶר</bdi> <bdi lang="grc" dir="ltr">τῇ</bdi> KDPINK${i+1}.</p>`,notes:[]}]
  }));
  const result=await composeProjectPdf(sections,options);
  assert.equal(result.pageCount,count);assert.equal(result.warning,null);assert(result.pdf);
  await writeFile(`${out}/gutter-ink-${count}.pdf`,result.pdf);
  console.log(`Actual ${count}-page mixed-script proof written`);
 }
}
main().catch(e=>{console.error(e);process.exitCode=1});
