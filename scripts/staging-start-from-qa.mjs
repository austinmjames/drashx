import assert from "node:assert/strict";
import {createStagedQaProject} from "./staging-find-replace-qa.mjs";
import {verifyManualEditionMetadata} from "./staging-edition-metadata-qa.mjs";

// Opt-in only, exact deployment, synthetic writer. Needs Pro, import and named translations on, and complete 2 John.
// Each width makes two private projects of its own, "QA 670 source" and "QA 670 copy", and touches no other. They stay
// for the release owner to delete; their ids and addresses are in the log. (#670)
export async function verifyStagedStartFrom(page,origin,width,run,mark){
 const source=await createStagedQaProject(page,origin,width,run,"670 source",mark);
 await verifyManualEditionMetadata(page,origin,width,source,mark);
 const copy=await createStagedQaProject(page,origin,width,run,"670 copy",mark,()=>chooseStart(page,source.title));
 await verifyStartedProject(page,origin,width,source,copy,mark);
}
/** On New project: picks the one translation named after its own source project. */
export async function chooseStart(page,title){
 const main=page.getByRole("main"),start=main.getByRole("combobox",{name:"Start from",exact:true});
 await start.waitFor();await start.click();
 const option=page.getByRole("option").filter({hasText:title});await option.first().waitFor();
 assert.equal(await option.count(),1,"the source translation is not offered exactly once");
 await option.click();await main.getByText("Copies 1 verse.",{exact:true}).waitFor();
 assert(await fits(page));
}
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const verse=page=>page.locator('[id="2John.1.3"]');
export async function verifyStartedProject(page,origin,width,source,copy,mark){
 assert.notEqual(copy.slug,source.slug);
 const wording="Synthetic deliberate wording "+width;
 for(const {slug} of [copy,source]){
  mark(slug===copy.slug?"the copy has the verse, name and details":"the source is unchanged");
  await page.goto(`${origin}/projects/${slug}/commentary/2-john/1`);await verse(page).waitFor();
  assert((await verse(page).innerText()).includes(wording),"the wording is missing");
  assert.equal(await verse(page).locator("[data-edited-translation]").count(),1,"the hand-edited marker is missing");
  await page.goto(`${origin}/projects/${slug}?tab=settings`);
  const summary=page.getByRole("region",{name:"Edited translations"});
  await summary.getByRole("button",{name:"Edit New Testament edition details",exact:true}).waitFor();
  const text=await summary.innerText();assert(text.includes("MNT 2026"),"abbreviation or year missing");assert(text.includes(source.title),"translation name missing");
 }
 console.log(`${width}: project started from an own translation, verse, marker, name, abbreviation and year copied, source unchanged PASS; cleanup ${source.slug} and ${copy.slug}`);
}
