import assert from "node:assert/strict";
import {inflateRawSync} from "node:zlib";
import {safeReason} from "./staging-qa-reason.mjs";

// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic writer, and only when
// verify_release is ticked. It writes to one approved disposable project and touches no other. The first saved edit
// locks that project's base translation for good, so later widths and runs read the lock instead of setting it.
// The map and timeline are removed again; the project itself stays for the release owner to delete. (#768)
export const releaseProject="qa-dxt-core-release-20261227";
const dxt=/DXT|DrashX Translation/;

/** One stored or deflated file from a .docx. */
export function docxPart(bytes,name){
 for(let at=bytes.lastIndexOf(Buffer.from([0x50,0x4b,5,6])),i=bytes.readUInt32LE(at+16),n=bytes.readUInt16LE(at+10);n--;){
  const size=bytes.readUInt32LE(i+20),nameLength=bytes.readUInt16LE(i+28),start=bytes.readUInt32LE(i+42);
  if(bytes.toString("utf8",i+46,i+46+nameLength)===name){
   const body=start+30+bytes.readUInt16LE(start+26)+bytes.readUInt16LE(start+28),raw=bytes.subarray(body,body+size);
   return bytes.readUInt16LE(i+10)?inflateRawSync(raw):raw;
  }
  i+=46+nameLength+bytes.readUInt16LE(i+30)+bytes.readUInt16LE(i+32);
 }
 return null;
}

/** `run` is the workflow run, `mark` names the step for the log if something fails. */
export async function verifyStagedRelease(page,origin,width,run,mark){
 assert.match(String(run??""),/^\d{1,20}(-\d{1,3})?$/,"a workflow run is needed to name what this writes");
 const title=`QA ${run} ${width}`,home=`${origin}/projects/${releaseProject}`,main=page.getByRole("main"),say=text=>console.log(`${width}: ${text}`);
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"the page is wider than the screen");
 /** Waits, and says in fixed words what never came: the workflow log holds nothing else about the page. */
 const see=async(target,what,timeout)=>{await target.first().waitFor(timeout?{timeout}:{}).catch(()=>assert.fail(`${what} did not appear`));};
 const pick=async(select,name,what="a choice")=>{await see(select,`the menu for ${what}`);await select.click();const option=page.getByRole("option",{name});await see(option,`${what} in its menu`);await option.first().click();};
 const options=async()=>{
  const menu=page.getByRole("button",{name:"Page options",exact:true}).filter({visible:true}),direct=page.getByRole("button",{name:"Reader options",exact:true}).filter({visible:true});
  await menu.or(direct).first().waitFor();if(!await direct.count())await menu.first().click();
  await direct.first().click();const pane=page.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();return pane;
 };

 mark("find the approved project");
 await page.goto(home);const heading=main.getByRole("heading",{level:1}).first();await heading.waitFor();const projectTitle=(await heading.innerText()).trim();assert(projectTitle,"the approved project has no title");

 mark("source edition and its footnotes");
 await page.goto(origin+"/read/mark/1?resume=0");await page.locator('[id="Mark.1.1"]').waitFor();
 const edition=(await options()).getByRole("combobox",{name:"Translation edition"});await edition.waitFor();await pick(edition,dxt);
 await page.waitForURL(url=>/^\/read\/mark\/1\/edition\/[a-z0-9-]+$/.test(url.pathname));
 const notes=page.getByText(/^Footnotes \(\d+\)$/);await notes.first().waitFor();await notes.first().click();await fits();
 say("Mark 1 opens as its own edition with footnotes PASS");

 mark("project base translation");
 const reader=home+"/commentary/genesis/1",verse=number=>page.locator(`article[id='Gen.1.${number}']`);
 const text=async number=>(await verse(number).locator(".scripture-en").first().innerText()).trim();
 await page.goto(reader);await verse(1).waitFor();
 const pane=await options(),base=pane.getByRole("combobox",{name:"Base translation",exact:true});
 const open=await base.waitFor({timeout:8000}).then(()=>true,()=>false);
 if(open){await pick(base,dxt);for(let i=0;i<40&&!dxt.test(await base.innerText());i++)await page.waitForTimeout(250);assert(dxt.test(await base.innerText()),"the DXT base was not kept");await page.waitForTimeout(1500);}
 await page.keyboard.press("Escape");await pane.waitFor({state:"hidden"});await page.reload();await verse(1).waitFor();
 const sourceNotes=page.getByText(/^DXT 2026 source notes/);
 say(open?"chose the DXT base before any edit PASS":"base already locked by an earlier width or run, choice not repeated");

 mark("hand edit and first-edit lock");
 const words=`Synthetic edit ${title}`,edit=verse(1).getByRole("button",{name:/^Edit translation for .*1:1$/});
 if(await edit.count()&&width>=768){await verse(1).hover();await edit.click();}else await edit.press("Enter");
 const field=page.getByRole("textbox",{name:"English translation",exact:true}),naming=page.getByRole("dialog",{name:/^Name this edited translation$|first edit locks this project/i});
 await field.or(naming).first().waitFor();
 if(await naming.isVisible()){const name=naming.getByRole("textbox",{name:"Edited translation name"});if(await name.count())await name.fill("QA DXT edited");await naming.getByRole("button",{name:"Continue editing",exact:true}).click();await field.waitFor();}
 else assert(!open,"the first edit did not ask for a name");
 await field.fill(words);await page.getByRole("button",{name:"Save translation",exact:true}).click();await page.getByText("Translation saved.",{exact:true}).first().waitFor();await verse(1).getByText(words,{exact:true}).first().waitFor();
 await page.reload();await verse(1).getByText(words,{exact:true}).first().waitFor();
 const locked=await options();await page.waitForTimeout(2500);assert.equal(await base.count(),0,"the base can still be changed after an edit");
 await page.keyboard.press("Escape");await locked.waitFor({state:"hidden"});await fits();
 const second=await text(2);assert(second&&second!==words,"verse 2 has no text");
 say(`edit saved and kept, the base is locked, source notes on this chapter: ${await sourceNotes.count()} PASS`);

 mark("source notes in the project");
 await page.goto(home+"/commentary/mark/1");await see(page.locator("article[id='Mark.1.1']"),"Mark 1:1 in the project");
 const markNotes=page.locator("article[id='Mark.1.1']").getByText(/^DXT 2026 source notes/);await see(markNotes,"the DXT source notes of Mark 1:1");await markNotes.click();await fits();
 say("DXT source notes open on Mark 1:1 in the project PASS");

 // A failure here still lets the timeline, map and exports be checked. It is thrown again at the end.
 let replaceFailure=null;
 mark("Find & Replace on the inherited text");
 try{
 const word=second.match(/[A-Za-z]{4,}/gu)?.at(-1);assert(word,"verse 2 has no word to find");
 const results=main.getByRole("region",{name:"Matches",exact:true}),row=results.getByRole("listitem").filter({has:page.getByRole("link",{name:/ 1:2 · translation$/})});
 const tool=async()=>{await page.goto(home+"/find-replace");await see(main.getByRole("textbox",{name:"Find",exact:true}),"the Find & Replace page");};
 await tool();await pick(main.getByRole("combobox",{name:"Translation",exact:true}),/^(?!New Testament)/,"a translation other than the New Testament");await pick(main.getByRole("combobox",{name:"Book",exact:true}),/^(Genesis|Bereishit)/,"Genesis");
 await main.getByRole("textbox",{name:"Find",exact:true}).fill(word);await main.getByRole("textbox",{name:"Replace with",exact:true}).fill("qareplaced");
 await main.getByRole("button",{name:"Preview matches",exact:true}).click();
 const incomplete=main.getByText(/could not be verified/),refused=main.getByText(/^(Cannot preview this manuscript|Incomplete preview|The matches could not be loaded|Find & Replace unavailable|Preview changed)/);
 await see(row.or(incomplete).or(refused),"a match in Genesis 1:2",60000);assert.equal(await refused.count(),0,"the preview was refused");
 if(await incomplete.count())say("Find & Replace NOT CHECKED: this Genesis is incomplete on staging, and the page said so");
 else{
  await row.first().getByRole("checkbox").check();const ticked=await results.getByRole("checkbox",{checked:true}).count();assert.equal(ticked,1,"more than verse 2 is chosen");
  const act=main.getByRole("button",{name:/^Replace \d+$/}),label=await act.innerText();await act.click();await page.getByRole("dialog").getByRole("button",{name:label.trim(),exact:true}).click();
  await see(main.getByText(/^\d+ replacements? applied\.$/),"the replacement notice");
  await page.goto(reader);await verse(2).waitFor();assert(/qareplaced/i.test(await text(2)),"the reader does not show the replacement");
  await tool();await main.getByRole("button",{name:/^Undo last replacement/}).click();await see(main.getByText("Replacement undone.",{exact:true}),"the Undo notice");
  await page.goto(reader);await verse(2).waitFor();assert.equal(await text(2),second,"Undo did not bring back the inherited text");
  say("replaced and undone in inherited text PASS");
 }
 }catch(error){replaceFailure=error;console.error(`${width}: Find & Replace FAILED, ${safeReason(error)}. The rest is still checked.`);}

 let made=[];
 const removeAll=async()=>{
  if(made.includes("timeline")){await page.goto(home+"/timelines");await main.getByRole("button",{name:title,exact:true}).click();await main.getByRole("button",{name:"Remove timeline",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:/^(Remove|Delete)/}).click();await main.getByRole("button",{name:title,exact:true}).waitFor({state:"detached"});made=made.filter(x=>x!=="timeline");}
  if(made.includes("map")){await page.goto(home+"/maps");const maps=main.getByRole("combobox",{name:"Map",exact:true});await maps.waitFor();if(!(await maps.innerText()).includes(title))await pick(maps,title);await main.getByRole("button",{name:"Delete",exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:"Delete map",exact:true}).click();await main.getByText("Map deleted",{exact:true}).waitFor();made=made.filter(x=>x!=="map");}
 };
 try{
  mark("add events to a timeline");
  await page.goto(home+"/timelines");await main.getByRole("button",{name:"New timeline",exact:true}).click();await main.getByLabel("Timeline title").fill(title);await main.getByRole("button",{name:"Create timeline",exact:true}).click();
  await main.getByRole("heading",{name:title,exact:true}).waitFor();made.push("timeline");
  await page.goto(origin+"/research/maps-timelines?view=timeline");
  const dialog=page.getByRole("dialog",{name:"Add to project"}),everything=page.getByRole("searchbox").filter({visible:true});
  for(const name of ["Death of Sarah","Birth of Isaac"]){
   await everything.last().fill(name);const add=page.getByRole("button",{name:`Add ${name} to project`,exact:true});await add.click();await dialog.waitFor();
   const project=dialog.getByRole("combobox",{name:"Project"}),timeline=dialog.getByRole("combobox",{name:"Timeline"});await project.waitFor();
   if((await project.innerText()).trim()!==projectTitle){await project.click();await page.getByRole("option",{name:projectTitle,exact:true}).click();}
   await timeline.waitFor();if(!(await timeline.innerText()).includes(title))await pick(timeline,title);
   assert.equal((await project.innerText()).trim(),projectTitle,"not the approved project");await dialog.getByRole("button",{name:"Add event",exact:true}).click();await dialog.waitFor({state:"detached"});
  }
  await page.goto(home+"/timelines");await main.getByRole("button",{name:title,exact:true}).click();for(const name of ["Death of Sarah","Birth of Isaac"])await main.getByRole("heading",{name,exact:true}).waitFor();await fits();
  say("two researched events added to a project timeline PASS");

  mark("save a map");
  await page.goto(home+"/maps");await main.getByRole("button",{name:"New map",exact:true}).click();await main.getByLabel("Map title").fill(title);
  await main.getByRole("searchbox",{name:"Find a place"}).fill("Capernaum");await main.getByRole("button",{name:"Add all shown candidates",exact:true}).click();
  await main.getByRole("button",{name:"Names on map",exact:true}).click();await main.getByRole("button",{name:"Save map",exact:true}).click();await main.getByText("Map saved",{exact:true}).waitFor();made.push("map");await fits();
  say("map made and saved PASS");

  mark("choose the map and timeline for export");
  await page.goto(home+"/export");await pick(main.getByRole("combobox",{name:"Export range"}),"Chapter range","a chapter range");await pick(main.getByRole("combobox",{name:"Book",exact:true}),/^Genesis|^Bereishit/,"Genesis to export");
  await main.getByLabel("First chapter").fill("1");await main.getByLabel("Last chapter").fill("1");
  await main.getByRole("button",{name:/^Book Layout/}).click();
  const box=page.getByRole("group",{name:"Maps and timelines"});for(const kind of [/Map$/,/Timeline$/])await box.getByRole("checkbox",{name:new RegExp(title+".*"+kind.source)}).check().catch(()=>assert.fail("the map or timeline is not offered for export"));
  await pick(box.getByRole("combobox",{name:"Map size"}),"Full page");await pick(box.getByRole("combobox",{name:"Timeline detail"}),"Full details");
  await page.locator('input[type=radio][value="both"]').check({force:true});await page.locator('input[type=radio][value="study-facing"]').check({force:true});await fits();
  const download=async(name,intent)=>{
   assert.equal(await main.getByText(/^Ask contributors to approve their Credit/).count(),0,"an unapproved credit blocks exports in this project");
   for(let tries=0;;tries++){
    const [answer]=await Promise.all([page.waitForResponse(r=>r.url()===home+"/export/pdf"&&r.request().method()==="POST",{timeout:60000}).catch(()=>null),main.getByRole("button",{name,exact:true}).click()]);
    if(answer?.ok()){assert.equal(answer.request().postDataJSON().intent,intent);return {headers:answer.headers(),bytes:await answer.body()};}
    if(tries===2)throw Error(`${name} answered ${answer?.status()??"nothing"}`);await page.waitForTimeout(6000);
   }
  };
  mark("Study Edition PDF");
  const pdf=await download("Build preview","preview");assert.equal(pdf.bytes.subarray(0,5).toString(),"%PDF-");const pages=Number(pdf.headers["x-drashx-pages"]);assert(pages>=4,"too few pages");
  say(`Study Edition PDF with map and timeline, ${pages} pages PASS`);
  mark("Word file and source credit");
  const word=await download("Download Word","docx"),body=docxPart(word.bytes,"word/document.xml").toString("utf8").replace(/<[^>]+>/gu," ").replace(/\s+/gu," ");
  for(const there of [title,"Death of Sarah","Birth of Isaac","Map and timeline sources",words])assert(body.includes(there),`the Word file lacks ${there}`);
  assert(dxt.test(body),"the Word file does not credit the DXT edition");assert(docxPart(word.bytes,"word/media/image1.png"),"the Word file has no map");
  say("Word file holds the edit, map, timeline, sources and edition credit PASS");
 }finally{
  if(made.length){const left=made.join(" and ");await removeAll().then(()=>say(`${left} removed PASS`),()=>console.error(`${width}: synthetic ${left} "${title}" may remain in ${releaseProject}`));}
 }
 await page.goto(home+"/maps");await main.waitFor();assert.equal(await main.getByText(title,{exact:true}).count(),0,"the map was not removed");
 if(replaceFailure){mark("Find & Replace on the inherited text");throw replaceFailure;}
 say(`synthetic project ${releaseProject} may be deleted by the release owner`);
}
