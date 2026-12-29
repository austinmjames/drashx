import assert from "node:assert/strict";
import {readFile,writeFile} from "node:fs/promises";
import {noteDesk,ownVersion,restoreOwn,saved,tools,verifyPreflightAndHistory} from "./staging-dec29-qa.mjs";

// verifyStagedFootnotePdf (verify_footnote_pdf) stands alone and is described where it is. The rest of this file
// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic writer, and only when
// verify_dec29_rest is ticked. Needs staging-dec29-fixture.sql first and staging-dec29-cleanup.sql after: everything written
// here is in that fixture's disposable projects, or in the one project each width starts, which the cleanup deletes too. (#818)
const place=slug=>({slug,book:{slug:"genesis",title:"Genesis",names:["Genesis","Bereishit"]},osis:"Gen",chapter:1,verse:1});
const reminder=page=>page.getByRole("dialog",{name:"Build your project together",exact:true});
// The reminder waits for a quiet moment of 1.4 to 3 seconds.
const quiet=6000;

/** The saved avatar in the menu: small, the head only, and fetched once. Writes nothing. */
export async function verifyNavAvatar(page,origin,width,slug){
 const {say,see}=tools(page,width),asked=[],watch=r=>{const path=new URL(r.url()).pathname;if(/^\/avatars\/.*-nav2\.svg$/.test(path))asked.push(path);};
 page.on("request",watch);
 try{
  await page.goto(`${origin}/projects/${slug}?tab=people`);
  const nav=page.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}),profile=nav.getByRole(width<1280?"button":"link",{name:"Profile",exact:true}),image=profile.locator('[data-avatar="custom"]');
  await see(image,"the saved avatar in the menu");await image.evaluate(x=>x.decode());
  const box=await image.boundingBox();assert(box&&box.width===24&&box.height===24,`the menu avatar is ${box?.width} by ${box?.height}, not 24 by 24`);
  assert.match(await image.getAttribute("src"),/^\/avatars\/[a-z0-9]+-nav2\.svg$/,"the menu does not use the head-only picture");
  const target=await profile.boundingBox();assert(target&&(width>=1280||target.height>=43.5&&target.width>=43.5),"the Profile button is smaller than 44 px");
  assert.equal(asked.length,1,"the menu picture was fetched more than once");
  say("saved 24 px avatar in the menu PASS");
 }finally{page.off("request",watch);}
}

/** An older project with a few notes offers the next steps once, and never to someone who may only read. */
export async function verifyMilestone(page,origin,width,slug,viewer){
 const {say,see,fits,touch}=tools(page,width),dialog=reminder(page);
 await page.goto(`${origin}/projects/${slug}`);await see(dialog,"the reminder in a ten-day-old project with three notes (run the fixture again before a second run)",20000);
 await fits("the reminder");for(const button of await dialog.getByRole("button").all())await touch(button,"a reminder button");
 const invite=dialog.getByRole("button",{name:"Invite a collaborator",exact:true});await see(invite,"the invitation step");
 if(width<768){await dialog.getByRole("button",{name:"Not now",exact:true}).click();await dialog.waitFor({state:"detached"}).catch(()=>assert.fail("the reminder did not close"));}
 else{await invite.click();await page.waitForURL(url=>url.searchParams.get("tab")==="people").catch(()=>assert.fail("the invitation step did not open People"));await dialog.waitFor({state:"detached"});}
 await page.goto(`${origin}/projects/${slug}`);await see(page.getByRole("heading",{level:1}),"the project");await page.waitForTimeout(quiet);assert.equal(await dialog.count(),0,"the reminder came back after it was answered");
 await page.goto(`${origin}/projects/${viewer}`);await see(page.getByRole("heading",{level:1}),"the project the writer may only read");await page.waitForTimeout(quiet);assert.equal(await dialog.count(),0,"someone who may only read got the owner’s reminder");
 say("next steps offered to the owner once, and not to a reader PASS");
}

/** A chapter opened by its address stays put while the one before it loads. Writes nothing. */
export async function verifyChapterJump(page,origin,width,slug){
 const {say,see}=tools(page,width),fresh=await page.context().newPage();fresh.setDefaultTimeout(16000);
 try{
  await fresh.addInitScript(()=>{window.qaBlank=0;let shown=false;const watch=()=>{const x=document.querySelector("[data-reader-content]");if(x&&shown&&!x.getClientRects().length)window.qaBlank++;if(x?.getClientRects().length)shown=true;requestAnimationFrame(watch);};watch();});
  const path=`/projects/${slug}/commentary/genesis/2`;await fresh.goto(origin+path);
  const opened=fresh.locator('[data-reader-chapter][data-chapter="2"]');await see(opened,"Genesis 2 in the project");
  await see(fresh.locator('[data-reader-chapter][data-chapter="1"]'),"the chapter before it");await fresh.locator('[data-reader-loading="prev"]').waitFor({state:"detached"});await fresh.waitForTimeout(800);
  assert.equal(new URL(fresh.url()).pathname,path,"the address changed to another chapter");
  const top=await opened.evaluate(x=>x.getBoundingClientRect().top);assert(top>-40&&top<400,`the opened chapter moved to ${Math.round(top)} px`);
  assert.equal(await fresh.evaluate(()=>window.qaBlank),0,"the reader went blank while loading");
  say("a chapter opened directly stays in place PASS");
 }finally{await fresh.close();}
}

/** A new project that starts at one chapter. The cleanup deletes it: the app itself cannot. */
export async function verifyStarter(page,origin,width,run){
 const {say,see,fits}=tools(page,width),title=`QA 818 starter ${run.replace("-"," ")} ${width}`;
 await page.goto(origin+"/projects/new");const name=page.getByLabel("Project name",{exact:true});await see(name,"the new project form");await name.fill(title);
 await page.getByRole("button",{name:"Choose a chapter",exact:true}).click();const dialog=page.getByRole("dialog",{name:"Choose a starting chapter",exact:true}),search=dialog.getByRole("searchbox",{name:"Find a book or chapter"});
 await see(search,"the chapter picker");await search.fill("Genesis 51");await see(dialog.getByText(/No matching chapter/),"the empty result for a chapter that does not exist");
 await search.fill("Genesis 2");const choice=dialog.getByRole("button",{name:"Genesis 2",exact:true});await see(choice,"Genesis 2");await fits("the chapter picker");await choice.click();
 await see(page.getByRole("button",{name:"Genesis 2",exact:true}),"the chosen chapter");assert.equal(await name.inputValue(),title,"choosing a chapter lost the project name");
 await page.getByRole("button",{name:"Create project",exact:true}).click();
 await page.waitForURL(url=>url.pathname===`/projects/qa-818-starter-${run}-${width}/commentary/genesis/2`,{timeout:30000}).catch(()=>assert.fail("the new project did not open at Genesis 2"));
 await see(page.getByRole("button",{name:/^Open commentary for .*2:1$/}),"Genesis 2:1 in the new project");
 const slug=new URL(page.url()).pathname.split("/")[2];assert.equal(await page.getByRole("link",{name:"Invite collaborators",exact:true}).first().getAttribute("href").catch(()=>null),`/projects/${slug}?tab=people&openInvite=1#project-invites`,"the invitation link of a new project");await fits("the new project");
 await page.goto(`${origin}/projects/${slug}`);await see(page.getByRole("heading",{level:1}),"the new project’s page");await page.waitForTimeout(quiet);assert.equal(await reminder(page).count(),0,"a project made a moment ago already got the reminder");
 say("project started at Genesis 2, with no early reminder PASS");
}

/** Restoring is refused when the note changed after the version was opened, and offered to nobody who may only read. */
export async function verifyHistoryLimits(page,origin,width,title,slug,viewer){
 const {say,see,fits}=tools(page,width),desk=noteDesk(page,origin,width,title,place(slug)),history=on=>`${origin}/projects/${on}/tools/history?book=genesis&chapter=1`;
 const versions=on=>on.getByRole("region",{name:"Earlier versions"});
 const first=`Oldest ${title}`,second=`Middle ${title}`,third=`Newest ${title}`;
 const pane=await desk.open();await pane.getByRole("button",{name:"Add commentary",exact:true}).first().click();const heading=pane.getByLabel("Title",{exact:true});await see(heading,"the title of a new note");await heading.fill(title);await desk.write(pane,first);
 await desk.act(await desk.open(),"Edit commentary");await desk.write(await paneOf(page,width),second);
 const other=await page.context().newPage();other.setDefaultTimeout(16000);
 try{
  await other.goto(history(slug));const version=await ownVersion(versions(other),1,[first],[second],"this run’s earlier version in a second tab");
  await desk.act(await desk.open(),"Edit commentary");await desk.write(await paneOf(page,width),third);
  await restoreOwn(other,version,see);
  await see(version.row.getByText("This entry changed after you opened this version. Nothing was replaced."),"the refusal of an outdated restore");
  await see(desk.note(await desk.open()).filter({hasText:third}),"the newer wording, still there after the refusal");
 }finally{await other.close();}
 await page.goto(history(viewer));
 if(await versions(page).waitFor({timeout:12000}).then(()=>true,()=>false)){
  const {row}=await ownVersion(versions(page),3,["Before, synthetic note 3"],["After, synthetic note 3"],"the fixture’s earlier version");await see(row.getByText("Only its author or a project admin can restore this."),"why a reader cannot restore");assert.equal(await row.getByRole("button",{name:"Restore version"}).count(),0,"a reader is offered Restore version");await fits("version history for a reader");
  say("outdated restore refused, and a reader can look but not restore PASS");
 }else{
  await see(page.getByRole("heading",{name:"Page not found",exact:true}),"version history or its missing page for a reader");
  say("outdated restore refused, and version history closed to a reader PASS");
 }
}
const paneOf=async(page,width)=>width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});

/** Downloads the PDF the export page offers. */
async function savedPdf(page,main,what){
 const link=main.getByRole("link",{name:/Download (standard|KDP hardcover) PDF/}).first(),[saved]=await Promise.all([page.waitForEvent("download",{timeout:30000}).catch(()=>assert.fail(`${what} did not download`)),link.click()]);
 const bytes=await readFile(await saved.path());assert(bytes.subarray(0,5).toString()==="%PDF-"&&bytes.subarray(-64).includes("%%EOF"),`${what} is not a complete PDF`);
 // Page objects are not compressed in Chromium's PDFs.
 return {bytes,pages:(bytes.toString("latin1").match(/\/Type\s*\/Page\b/g)??[]).length};
}
/** Writes one note with a long footnote, then follows it through the warning into a downloaded PDF. The caller removes the note. */
async function longFootnotePdf(page,width,desk,title,credits){
 const {say,see}=tools(page,width),{main}=desk;
 const pane=await desk.open();await pane.getByRole("button",{name:"Add commentary",exact:true}).first().click();const heading=pane.getByLabel("Title",{exact:true});await see(heading,"the title of a new note");await heading.fill(title);
 const editor=pane.locator("[data-dx-authoring-editor]");await see(editor,"the commentary editor");await editor.getByRole("textbox",{name:"Commentary",exact:true}).fill(`Long footnote ${title}`);
 await editor.getByRole("button",{name:"Add footnote",exact:true}).click();const ask=page.getByRole("dialog",{name:"Add footnote",exact:true});await see(ask,"the footnote window");
 await ask.getByRole("textbox").fill("Plain synthetic words for measuring a long footnote. ".repeat(100).trim());await ask.getByRole("button",{name:"Save footnote",exact:true}).click();await ask.waitFor({state:"hidden"});
 await saved(page,()=>editor.getByRole("button",{name:"Save commentary",exact:true}).click());await see(desk.note(pane).filter({hasText:"Long footnote"}),"the saved note with its footnote");
 await desk.preview(credits);await see(main.getByText("These footnotes fill more than a quarter of the page.",{exact:false}),"the warning about the long footnote");await see(main.getByRole("listitem").getByRole("link",{name:/Genesis 1:1\b|Bereishit 1:1\b/}),"the place of the long footnote");
 const plain=await savedPdf(page,main,"the PDF");assert(plain.pages>0,"the PDF has no pages");
 say(`long footnote warned about, PDF downloaded, ${plain.pages} pages PASS`);
 if(process.env.DRASHX_QA_KEEP_PDF)await writeFile(`${process.env.DRASHX_QA_KEEP_PDF}-note-${width}.pdf`,plain.bytes);
 return plain;
}
/** A long footnote and a map in a real PDF: warned about, downloaded, and longer than the same chapter without the map. */
export async function verifyFullPdf(page,origin,width,title,slug){
 const {say,see,fits}=tools(page,width),desk=noteDesk(page,origin,width,title,place(slug)),{home,main,pick}=desk;
 const plain=await longFootnotePdf(page,width,desk,title);
 // Project maps have switches of their own, on the deployment and in the database.
 await page.goto(home+"/maps");const add=main.getByRole("button",{name:"New map",exact:true}),missing=page.getByRole("heading",{name:"Page not found",exact:true});await see(add.or(missing),"project maps or its missing page");
 if(await missing.isVisible()){say("map in the PDF NOT CHECKED, project maps are switched off on staging");return;}
 await add.click();await main.getByLabel("Map title").fill(title);await main.getByRole("searchbox",{name:"Find a place"}).fill("Capernaum");
 await main.getByRole("button",{name:"Add all shown candidates",exact:true}).click();await main.getByRole("button",{name:"Save map",exact:true}).click();await see(main.getByText("Map saved",{exact:true}),"the saved map");
 await desk.preview();await main.getByRole("button",{name:/^Book Layout/}).click();const box=page.getByRole("group",{name:"Maps and timelines"});await box.getByRole("checkbox",{name:new RegExp(title+".*Map$")}).check().catch(()=>assert.fail("the map is not offered for export"));
 await pick(box.getByRole("combobox",{name:"Map size"}),"Full page","the size of the map");
 await main.getByRole("button",{name:"Build preview",exact:true}).click();await main.getByRole("status").filter({hasText:/PDF preview ready/}).waitFor({state:"detached",timeout:8000}).catch(()=>{});await see(main.getByRole("status").filter({hasText:/PDF preview ready/}),"the PDF preview with the map",60000);await fits("the export page");
 const mapped=await savedPdf(page,main,"the PDF with the map");if(process.env.DRASHX_QA_KEEP_PDF)await writeFile(`${process.env.DRASHX_QA_KEEP_PDF}-${width}.pdf`,mapped.bytes);
 assert(mapped.pages>plain.pages,`the map added no page (${plain.pages}, then ${mapped.pages})`);
 say(`map on its own page in the PDF, ${mapped.pages} pages PASS`);
}

/** Signed in. Every part runs even if an earlier one failed; returns [part, error] for each failure. */
export async function verifyStagedDec29Rest(page,origin,width,run){
 assert.match(String(run??""),/^\d{1,20}-\d{1,3}$/,"a workflow run is needed to name what this writes");
 const slug=`qa-818-${width}`,viewer="qa-818-viewer",title=part=>`QA818${part} ${run} ${width}`,failures=[],{see}=tools(page,width);
 await page.goto(`${origin}/projects/${slug}?tab=people`);await see(page.getByRole("heading",{level:1,name:`QA 818 ${width}`}),"the disposable project (run staging-dec29-fixture.sql first)");
 for(const [name,check] of [
  ["menu avatar",()=>verifyNavAvatar(page,origin,width,slug)],["project next steps",()=>verifyMilestone(page,origin,width,slug,viewer)],["chapter jump",()=>verifyChapterJump(page,origin,width,slug)],["starting chapter",()=>verifyStarter(page,origin,width,run)],
  ["history restore",()=>verifyPreflightAndHistory(page,origin,width,title("a"),place(slug))],["history limits",()=>verifyHistoryLimits(page,origin,width,title("b"),slug,viewer)],["full PDF",()=>verifyFullPdf(page,origin,width,title("c"),slug)],
 ])await Promise.resolve().then(check).then(more=>failures.push(...(more??[])),error=>failures.push([name,error]));
 return failures;
}

/** Only the long footnote PDF, in the standard synthetic project. Needs no switch and no fixture, and changes nothing that was there. */
export async function verifyStagedFootnotePdf(page,origin,width,run,slug="staging-reader-qa"){
 assert.match(String(run??""),/^\d{1,20}-\d{1,3}$/,"a workflow run is needed to name what this writes");
 const {say,see}=tools(page,width),title=`QA818 PDF ${run} ${width}`,desk=noteDesk(page,origin,width,title,place(slug)),{main}=desk,failures=[];
 // The other notes at this verse, word for word. Loading them can follow the panel, so this waits until they stop changing.
 const others=async()=>{
  const pane=await desk.open();assert.equal(new URL(page.url()).pathname,`/projects/${slug}/commentary/genesis/1`,"this is not the synthetic project");
  let was,now=null;for(let i=0;i<12&&(i<4||was!==now);i++){was=now;await page.waitForTimeout(500);now=JSON.stringify((await pane.locator("[data-commentary-card]").allInnerTexts()).map(x=>x.replace(/\s+/g," ").trim()).sort());}
  assert.equal(was,now,"the notes at this verse did not settle");return now;
 };
 // Leaves unapproved credits out of this one build. Nothing is saved: the page keeps this until it is left.
 const credits=async()=>{
  const pending=main.getByText(/^Ask contributors to approve their Credit/);if(!await pending.count())return;
  await main.getByRole("button",{name:/^Credits/}).click();const rows=main.getByRole("list",{name:"Credits in print order"}).getByRole("listitem");await see(rows.first(),"the credits");
  assert(await main.getByRole("button",{name:"Add Credit"}).isVisible(),"the test account does not own this project");
  for(let left=await rows.count();left>0&&await pending.count();left--){const row=rows.filter({hasText:"Pending approved credit"}).first();await row.getByRole("button",{name:/^Remove credit \d+$/}).click();await page.waitForTimeout(200);}
 };
 const before=await others();assert(!before.includes(title),"a note of this run is already there");
 try{await longFootnotePdf(page,width,desk,title,credits);}catch(error){failures.push(["long footnote PDF",error]);}
 // Whatever happened above, nothing of this run may stay. A note left behind fails the run.
 try{
  await others();const left=await desk.note(await desk.open()).count();assert(left<2,"more than one note carries this run’s name, so none was removed");
  if(left)await desk.remove();
  assert.equal(await others()===before,true,"the notes at this verse are not what they were");say("synthetic commentary removed, the other notes at this verse are unchanged");
 }catch(error){failures.push([`removing "${title}" from ${slug}`,error]);}
 return failures;
}
