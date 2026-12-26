import assert from "node:assert/strict";
import {createStagedQaProject} from "./staging-find-replace-qa.mjs";

// Opt-in only, exact deployment, synthetic writer. Requires complete native II John.
export async function verifyStagedEditionMetadata(page,origin,width,run,mark){
 const bulk=await createStagedQaProject(page,origin,width,run,"672 bulk",mark);
 await verifyBulkEditionMetadata(page,origin,width,bulk,mark);
 const manual=await createStagedQaProject(page,origin,width,run,"672 manual",mark);
 await verifyManualEditionMetadata(page,origin,width,manual,mark);
}
const fields=async(scope,abbr,year)=>{
 const expand=scope.getByRole("button",{name:"Expand edition details",exact:true});
 if(await expand.isVisible())await expand.click();
 await scope.getByRole("textbox",{name:"Abbreviation",exact:true}).fill(abbr);
 await scope.getByRole("textbox",{name:"Edition year",exact:true}).fill(year);
};
const fits=page=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
const verse=page=>page.locator('[id="2John.1.3"]');
const secondJohn=/^(II|2|Second) John$/;
async function reviewReader(page,path,word,marked){
 await page.goto(path+"/commentary/2-john/1");
 const row=verse(page);await row.waitFor();
 assert((await row.innerText()).includes(word),"effective wording is missing");
 assert.equal(await row.locator("[data-edited-translation]").count()>0,marked);
 assert(await fits(page));
}
async function editMetadata(page,path,title,mark){
 const open=async()=>{await page.goto(path+"?tab=settings");await page.getByRole("button",{name:"Edit New Testament edition details",exact:true}).waitFor();};
 const edit=page.getByRole("button",{name:"Edit New Testament edition details",exact:true});
 const copy=page.getByRole("button",{name:/^Copy edition citation for /});
 const summary=page.getByRole("region",{name:"Edited translations"});
 mark("settings cancel and resave");
 await open();assert((await summary.innerText()).includes("MNT 2026"));
 await edit.click();await fields(page,"DISCARD","2025");await summary.getByRole("button",{name:"Cancel",exact:true}).click();
 await open();assert((await summary.innerText()).includes("MNT 2026"));assert(!(await summary.innerText()).includes("DISCARD"));
 await edit.click();await fields(page,"MNT","2027");await summary.getByRole("button",{name:"Save details",exact:true}).click();
 await page.getByText("Edition details saved.",{exact:true}).first().waitFor();await open();
 assert((await summary.innerText()).includes("MNT 2027"));assert((await summary.innerText()).includes(title));
 mark("copy compact private citation");
 await page.context().grantPermissions(["clipboard-read","clipboard-write"],{origin:new URL(path).origin});
 await copy.click();await page.getByText("Edition citation copied.",{exact:true}).first().waitFor();
 assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),"MNT 2027 · New Testament");
}
async function clearMetadata(page,path,title,mark){
 mark("explicit clear");
 await page.goto(path+"?tab=settings");
 const edit=page.getByRole("button",{name:"Edit New Testament edition details",exact:true}),summary=page.getByRole("region",{name:"Edited translations"});
 await edit.click();await fields(page,"","");
 await summary.getByRole("button",{name:"Save details",exact:true}).click();await page.getByText("Edition details saved.",{exact:true}).first().waitFor();
 await page.reload();await summary.getByText("Optional edition details",{exact:true}).waitFor();
 const text=await summary.innerText();assert(text.includes(title));assert(!text.includes("MNT 2027"));assert(await fits(page));
}
export async function verifyBulkEditionMetadata(page,origin,width,{slug,title},mark){
 const path=origin+"/projects/"+slug,main=page.getByRole("main");
 const edition=main.getByRole("combobox",{name:"Translation",exact:true}),name=main.getByRole("textbox",{name:"Translation name",exact:true});
 const tool=async()=>{await page.goto(path+"/find-replace");await edition.waitFor();};
 const choose=async(pattern)=>{await edition.click();await page.getByRole("option",{name:pattern}).click();};
 const newEdition=/^New Testament.*\(new\)$/;
 const preview=async()=>{
  await main.getByRole("combobox",{name:"Book",exact:true}).click();await page.getByRole("option",{name:secondJohn}).click();
  await main.getByRole("textbox",{name:"Find",exact:true}).fill("Jesus");await main.getByRole("textbox",{name:"Replace with",exact:true}).fill("Yeshua");
  await main.getByRole("button",{name:"Preview matches",exact:true}).click();await main.getByRole("heading",{name:"2 matches",exact:true}).waitFor();
  await main.getByRole("button",{name:"Select all",exact:true}).click();await name.fill(title);
 };
 mark("first bulk edition cancel");
 await tool();await choose(newEdition);await preview();await fields(main,"MNT","0");
 assert(await main.getByRole("button",{name:"Replace 2",exact:true}).isDisabled());
 await fields(main,"MNT","2026");await main.getByRole("button",{name:"Replace 2",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Cancel",exact:true}).click();
 await tool();await choose(newEdition);assert.equal(await main.getByRole("button",{name:/^Undo last replacement/}).count(),0);
 mark("first bulk edition save");
 await preview();await fields(main,"MNT","2026");await main.getByRole("button",{name:"Replace 2",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Replace 2",exact:true}).click();
 await main.getByText("2 replacements applied.",{exact:true}).waitFor();
 await reviewReader(page,path,"Yeshua",false);
 mark("bulk Undo retains edition details");
 await tool();await main.getByRole("button",{name:/^Undo last replacement/}).click();await main.getByText("Replacement undone.",{exact:true}).waitFor();
 await reviewReader(page,path,"Jesus",false);
 await editMetadata(page,path,title,mark);
 mark("compact selector, full accessible name");
 await tool();const full="New Testament · "+title+" (MNT 2027)";
 await choose(full);
 assert.equal((await edition.innerText()).trim(),"New Testament · MNT 2027");
 const descriptions=(await edition.getAttribute("aria-describedby")??"").split(/\s+/).filter(Boolean);
 const described=await page.evaluate(ids=>ids.map(id=>document.getElementById(id)?.textContent??"").join(" "),descriptions);
 assert(described.includes(full),"the closed control lost the accessible full label");
 await clearMetadata(page,path,title,mark);
 console.log(width+": bulk first optional details, cancel, reader/Undo, retained details, settings edit/cancel/clear, citation and compact/full selector PASS; cleanup "+slug);
}
export async function verifyManualEditionMetadata(page,origin,width,{slug,title},mark){
 const path=origin+"/projects/"+slug;
 mark("first manual naming");
 await page.goto(path+"/commentary/2-john/1");const row=verse(page);await row.waitFor();
 // Use the reader's real verse anchor and supported edit deep link. The existing
 // #671 helper already verifies the touch affordance; this test isolates first
 // naming/metadata from transient mobile reader geometry.
 const anchor=row.locator('xpath=ancestor::*[@data-reading-verse="3"][1]').locator('[id^="verse-"]:not([id^="verse-number-"])');
 await anchor.waitFor({state:"attached"});
 const id=(await anchor.getAttribute("id"))?.slice(6);
 assert.match(id??"",/^\d+$/,"expected native verse id from this disposable project's reader");
 await page.goto(path+"/commentary/2-john/1?edit="+id);
 const dialog=page.getByRole("dialog",{name:"Name this edited translation",exact:true});await dialog.waitFor();
 assert.equal(await dialog.getByRole("textbox",{name:"Abbreviation",exact:true}).isVisible(),false);
 await dialog.getByRole("textbox",{name:"Edited translation name",exact:true}).fill(title);
 await fields(dialog,"MNT","0");assert(await dialog.getByRole("button",{name:"Continue editing",exact:true}).isDisabled());
 await fields(dialog,"MNT","2026");await dialog.getByRole("button",{name:"Continue editing",exact:true}).click();
 const wording="Synthetic deliberate wording "+width;
 const editor=page.getByRole("region",{name:"Translation editor",exact:true});
 await editor.getByRole("textbox",{name:"English translation",exact:true}).fill(wording);
 await editor.getByRole("button",{name:"Save translation",exact:true}).click();await page.getByText("Translation saved.",{exact:true}).first().waitFor();
 await reviewReader(page,path,wording,true);
 await page.goto(path+"?tab=settings");
 const summary=page.getByRole("region",{name:"Edited translations"});await summary.getByRole("button",{name:"Edit New Testament edition details",exact:true}).waitFor();
 assert((await summary.innerText()).includes("MNT 2026"));assert((await summary.innerText()).includes(title));
 console.log(width+": first manual optional edition details and hand-edited reader marker PASS; cleanup "+slug);
}
