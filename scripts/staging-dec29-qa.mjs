import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic writer, and only when
// verify_dec29 is ticked. It writes one private notebook note and one commentary note per width, both named after the
// workflow run, and removes both. No setting is switched on or off. (#818)
const runName=/^\d{1,20}(-\d{1,3})?$/;

export function tools(page,width){
 return {
  say:text=>console.log(`${width}: ${text}`),
  /** Waits, and says in fixed words what never came: the workflow log holds nothing else about the page. */
  see:async(target,what,timeout)=>{await target.first().waitFor(timeout?{timeout}:{}).catch(()=>assert.fail(`${what} did not appear`));},
  fits:async where=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${where} is wider than the screen`),
  touch:async(target,what)=>{const box=await target.first().boundingBox();assert(box&&box.width>=43.5&&box.height>=43.5,`${what} is smaller than 44 px`);},
 };
}

/** The Job sample on the home page, as a guest. Writes nothing. */
export async function verifyStagedJobPreview(page,origin,width){
 const {say,see,fits}=tools(page,width),loaded=new Set(),watch=r=>{const path=new URL(r.url()).pathname;if(/\/marketing\/.*\/pages\//.test(path))loaded.add(path);};
 page.on("request",watch);
 try{
  await page.goto(origin+"/");const book=page.getByRole("figure",{name:"Interactive Job Study Edition sample"});await see(book,"the Job sample");await book.scrollIntoViewIfNeeded();
  const next=book.getByRole("button",{name:"Next book preview"}),prev=book.getByRole("button",{name:"Previous book preview"});
  const at=async(text,what)=>see(book.getByRole("status").filter({hasText:text}),what);
  const shown=async what=>{
   for(const img of await book.locator("img").all())if(await img.isVisible())await img.scrollIntoViewIfNeeded();
   await page.waitForFunction(()=>[...document.querySelectorAll('figure[aria-label="Interactive Job Study Edition sample"] img')].filter(x=>x.getClientRects().length).every(x=>x.complete&&x.naturalWidth>0)).catch(()=>assert.fail(`a picture of ${what} did not load`));
  };
  await at("3 of 5","the commentary spread");assert(loaded.size<=2,"more than the first spread was loaded at once");await shown("the commentary spread");
  if(width<640){
   await book.getByRole("button",{name:"Hebrew",exact:true}).click();await see(book.getByRole("img",{name:/Hebrew page/}),"the Hebrew page");
   await book.getByRole("button",{name:"English",exact:true}).click();await see(book.getByRole("img",{name:/English page/}),"the English page");
  }
  await next.click();await at("4 of 5","the map and timeline spread");
  if(width<640)for(const side of ["Timeline","Map"]){await book.getByRole("button",{name:side,exact:true}).click();await see(book.getByRole("img",{name:new RegExp(side+" page")}),`the ${side} page`);}
  await shown("the map and timeline");
  await next.click();await at("5 of 5","the back cover");assert(await next.isDisabled(),"the last page still offers a next page");
  await book.getByRole("button",{name:"Front cover",exact:true}).click();await at("1 of 5","the front cover");assert(await prev.isDisabled(),"the first page still offers a previous page");
  await book.getByLabel("Book preview; use left or right arrow to turn").focus();await page.keyboard.press("ArrowRight");await at("2 of 5","the opening after the arrow key");await shown("the opening");
  await fits("the home page");
  assert.equal(await book.getByRole("link",{name:/\bPDF\b|Download sample/i}).count(),0,"the sample offers a download");
  say("Job sample turns, loads its pictures and fits PASS");
 }finally{page.off("request",watch);}
}

/** Strong's numbers, words in three scripts, and an empty result. Writes nothing. */
export async function verifyStrongs(page,origin,width){
 const {say,see,fits}=tools(page,width);
 await page.goto(origin+"/research/resources");const link=page.getByRole("main").getByRole("link",{name:/^Strong’s concordance/});await see(link,"Strong’s in Resources");await link.first().click();
 await page.waitForURL(url=>url.pathname==="/search/concordance").catch(()=>assert.fail("Strong’s did not open"));
 const input=page.getByRole("searchbox",{name:/^Strong’s number/}),find=async text=>{await input.fill(text);await input.press("Enter");};await see(input,"the Strong’s search field");
 await find("H7225");await see(page.getByRole("heading",{name:"H7225 · Hebrew Bible"}),"H7225");await see(page.getByRole("main").getByRole("link",{name:/^Genesis 1:1/}),"Genesis 1:1 under H7225");await fits("H7225");
 await find("G3056");await see(page.getByRole("heading",{name:"G3056 · Greek New Testament"}),"G3056");await see(page.getByRole("main").getByRole("link",{name:/^John 1:1/}).or(page.getByRole("main").locator('a[href^="/read/"]')),"verses under G3056");await fits("G3056");
 await find("ראשית");await see(page.getByRole("heading",{name:"Best matches"}),"matches for a Hebrew word");await see(page.getByRole("link",{name:/H7225/}),"H7225 for its Hebrew word");await see(page.locator('bdi[lang="he"][dir="rtl"]'),"right-to-left Hebrew");
 await find("logos");await see(page.getByRole("link",{name:/G3056/}),"G3056 for logos");await see(page.locator('bdi[lang="grc"][dir="ltr"]'),"left-to-right Greek");await fits("the word matches");
 await find("xyzzyqzx");await see(page.getByText("No matches",{exact:true}),"the empty result");await fits("the empty result");
 say("Strong’s numbers, Hebrew and Greek words, and no match PASS");
}

/** One private note: written, found, downloaded and deleted. */
export async function verifyNotebooks(page,origin,width,title){
 const {say,see,fits,touch}=tools(page,width),body=`בְּרֵאשִׁית Ἐν ἀρχῇ ${title}`,home=origin+"/account/notebooks";let made=false;
 const search=async text=>{await page.getByRole("searchbox",{name:"Find a note"}).fill(text);await page.getByRole("search",{name:"Private notebooks"}).getByRole("button",{name:"Search",exact:true}).click();};
 const row=page.getByRole("button",{name:new RegExp(title)}),field=page.getByLabel("Research note",{exact:true}),dialog=page.getByRole("dialog");
 const remove=async()=>{
  await page.goto(home);await see(page.getByRole("heading",{name:"Private notebooks",exact:true}),"Private notebooks");await search(title);await see(row,"the note to delete");await row.first().click();await see(field,"the note to delete");
  await page.getByRole("button",{name:"Delete note",exact:true}).click();await dialog.getByRole("button",{name:"Delete note",exact:true}).click();await see(page.getByText(/No matching notes|No notes yet/),"the empty list after deleting");
 };
 try{
  await page.goto(origin+"/research/resources");const link=page.getByRole("main").getByRole("link",{name:/Private notebooks/});await see(link,"Private notebooks in Resources");await link.first().click();
  await see(page.getByRole("heading",{name:"Private notebooks",exact:true}),"Private notebooks");await page.getByRole("button",{name:"New note",exact:true}).click();
  await page.getByLabel("Notebook",{exact:true}).fill("QA");await page.getByLabel("Title",{exact:true}).fill(title);await page.getByLabel("Passage or source (optional)",{exact:true}).fill("Job 1:1");await field.fill(body);await fits("the note form");
  await page.getByRole("button",{name:"Cancel",exact:true}).click();await see(page.getByRole("dialog",{name:"Discard unsaved changes?"}),"the warning before losing a note");
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();assert(await field.inputValue()===body,"the unsaved note was lost");
  const save=page.getByRole("button",{name:"Save note",exact:true});await touch(save,"Save note");made=true;await save.click();await see(row,"the saved note");
  await page.reload();await search("no such note "+title);await see(page.getByText(/No matching notes/),"the empty search");
  await search(title);await see(row,"the note in the search");await row.first().click();await see(field,"the reopened note");assert(await field.inputValue()===body,"the note came back changed");await fits("the note");
  const [file]=await Promise.all([page.waitForEvent("download").catch(()=>assert.fail("the note did not download")),page.getByRole("button",{name:"Download a text copy of this note"}).click()]);
  assert((await readFile(await file.path(),"utf8")).includes(body),"the downloaded note is incomplete");
  await remove();made=false;
  const context=page.context(),cookies=await context.cookies();
  try{await context.clearCookies();await page.goto(home);await page.waitForURL(url=>url.pathname==="/login").catch(()=>assert.fail("a guest can open Private notebooks"));}finally{await context.addCookies(cookies);}
  say("private note saved, found, downloaded, deleted, and closed to guests PASS");
 }finally{if(made)await remove().then(()=>say("private note removed after a failure"),()=>console.error(`${width}: private note "${title}" may remain in the synthetic account`));}
}

/** What a server action was called with, or null for any other request. */
const actionInput=request=>{if(request.method()!=="POST"||!request.headers()["next-action"])return null;try{const input=JSON.parse(request.postData()??"");return Array.isArray(input)?input:null;}catch{return null;}};
/**
 * The one version at this verse whose earlier wording holds all of `was` and whose current wording holds all of `now`.
 * Every version is opened and compared, which only reads. `id` is the one its own compare request asked for.
 */
export async function ownVersion(list,verse,was,now,what){
 const rows=list.locator("li").filter({hasText:"Commentary, changed"}).filter({hasText:new RegExp(`(Verse |:)${verse}(?!\\d)`)}),found=[];
 await rows.first().waitFor().catch(()=>assert.fail(`${what} did not appear`));const count=await rows.count();assert(count<=30,"too many earlier versions to look through");
 for(let i=0;i<count;i++){
  const row=rows.nth(i);assert(!await row.locator("details").evaluate(x=>x.open),"a version was already open");
  // compareRevision(project, version)
  const [asked]=await Promise.all([list.page().waitForRequest(q=>actionInput(q)?.length===2).catch(()=>assert.fail(`${what} was not asked for`)),row.locator("summary").click()]),id=actionInput(asked)[1];assert(Number.isSafeInteger(id)&&id>0,"a version was compared without its id");
  await row.getByRole("status",{name:"Loading this version"}).waitFor({state:"detached"});await row.locator("del, ins").or(row.getByText(/^(This matches the current wording|Only the formatting or settings changed)\.$/)).first().waitFor().catch(()=>assert.fail(`a comparison for ${what} did not load`));
  // Without the added words this is the earlier wording, and without the removed ones the current wording.
  const without=tag=>row.evaluate((x,tag)=>{const copy=x.cloneNode(true);for(const part of copy.querySelectorAll(tag+", .sr-only"))part.remove();return copy.textContent.replace(/\s+/g," ");},tag),earlier=await without("ins"),current=await without("del");
  if(was.every(mark=>earlier.includes(mark))&&now.every(mark=>current.includes(mark)))found.push({i,id});
 }
 assert.equal(found.length,1,`${found.length} versions match ${what}, so nothing was restored`);
 // Closes the others, so that only this one offers a restore.
 for(let i=0;i<count;i++)if(i!==found[0].i)await rows.nth(i).locator("summary").click();
 return {row:rows.nth(found[0].i),id:found[0].id};
}
/** Restores that version. A request for any other id is stopped before it leaves the browser. */
export async function restoreOwn(page,{row,id},see){
 let done=false;const sent=[],guard=async route=>{
  const input=done?null:actionInput(route.request());
  // restoreRevision(project, slug, version, what was shown)
  if(input?.length===4&&typeof input[1]==="string"){sent.push(input[2]);if(input[2]!==id)return route.abort();}
  return route.fallback();
 };
 await page.route("**/*",guard);
 try{
  await row.getByRole("button",{name:"Restore version"}).click();const ask=page.getByRole("dialog",{name:"Restore this version?"}).or(page.getByRole("alertdialog",{name:"Restore this version?"}));await see(ask,"the restore question");
  await Promise.all([page.waitForRequest(q=>actionInput(q)?.length===4).catch(()=>assert.fail("no restore was asked for")),ask.getByRole("button",{name:"Restore version"}).click()]);
  await ask.waitFor({state:"hidden"});assert.deepEqual(sent,[id],"the restore was for another version than the one compared, so it was stopped");
  await see(page.getByText("Version restored.").or(row.getByText("Nothing was replaced.",{exact:false})),"the answer to the restore");
 }finally{done=true;/* Not unrouted: that would answer requests still on their way a second time. */}
}
/** The new wording is on screen before it is stored, so this waits for the answer to the save itself. */
export async function saved(page,act){
 const [answer]=await Promise.all([page.waitForResponse(r=>r.request().method()==="POST"&&!!r.request().headers()["next-action"]).catch(()=>null),act()]);
 assert(answer?.ok(),"the commentary was not saved");await answer.finished();
}
/** The synthetic note named `title` at one verse, and the export preview of its chapter. */
export function noteDesk(page,origin,width,title,place){
 const {see,fits}=tools(page,width),{slug,book,chapter,verse,osis}=place,home=`${origin}/projects/${slug}`,reader=`${home}/commentary/${book.slug}/${chapter}`,main=page.getByRole("main");
 const open=async()=>{
  await page.goto(reader);const article=page.locator(`article[id='${osis}.${chapter}.${verse}']`);await see(article,"the project chapter");
  const pane=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});
  // The desktop panel is there before a verse is chosen, and a saved place may already have chosen one.
  const add=pane.getByRole("button",{name:"Add commentary",exact:true}).first();
  if(!await add.isVisible())await page.getByRole("button",{name:new RegExp(`^Open commentary for .*${chapter}:${verse}$`)}).first().click();
  await see(add,"the commentary panel of the verse");return pane;
 };
 const note=pane=>pane.locator("[data-commentary-card]").filter({hasText:title});
 const act=async(pane,name)=>{
  const card=note(pane);await see(card,"the synthetic note");assert(await card.count()===1,"the synthetic note is not unique");if(width>=768)await card.hover();
  await card.getByRole("button",{name:"Commentary options",exact:true}).click();await page.getByRole("dialog",{name:"Commentary actions"}).getByRole("button",{name,exact:true}).click();
 };
 // A recognized verse becomes a link inside the saved text, so only the words before it are looked for.
 const write=async(pane,text,more="")=>{
  const editor=pane.locator("[data-dx-authoring-editor]");await see(editor,"the commentary editor");
  await editor.getByRole("textbox",{name:"Commentary",exact:true}).fill(text+more);await saved(page,()=>editor.getByRole("button",{name:"Save commentary",exact:true}).click());
  await see(note(pane).filter({hasText:text}),"the saved commentary");
 };
 const remove=async()=>{const pane=await open();await act(pane,"Delete commentary");await page.getByRole("dialog",{name:"Delete commentary?"}).getByRole("button",{name:"Delete commentary",exact:true}).click();await note(pane).waitFor({state:"detached"});};
 const pick=async(select,name,what)=>{await see(select,`the menu for ${what}`);await select.click();const option=page.getByRole("option",{name});await see(option,`${what} in its menu`);await option.first().click();};
 const preview=async credits=>{
  await page.goto(home+"/export");await pick(main.getByRole("combobox",{name:"Export range"}),"Chapter range","a chapter range");
  const books=main.getByRole("combobox",{name:"Book",exact:true});if(await books.count())await pick(books,new RegExp("^("+book.names.join("|")+")"),"the book to export");
  await main.getByLabel("First chapter").fill(String(chapter));await main.getByLabel("Last chapter").fill(String(chapter));
  if(credits)await credits();
  assert.equal(await main.getByText(/^Ask contributors to approve their Credit/).count(),0,"an unapproved credit blocks exports in this project");
  await main.getByRole("button",{name:"Build preview",exact:true}).click();await see(main.getByRole("status").filter({hasText:/PDF preview ready/}),"the PDF preview",60000);
  await see(main.getByRole("link",{name:/Download (standard|KDP hardcover) PDF/}),"the PDF download");await fits("the export page");
 };
 return {home,reader,main,open,note,act,write,remove,pick,preview};
}

/** One commentary note with a verse that does not exist: warned about, corrected, then restored from history. */
export async function verifyPreflightAndHistory(page,origin,width,title,place){
 const {say,see,fits,touch}=tools(page,width),{slug,book,chapter,verse,osis}=place,{home,reader,main,open,note,act,write,remove,preview}=noteDesk(page,origin,width,title,place);
 const wrong=`${book.title} ${chapter}:99`,first=`First ${title}`,second=`Corrected ${title}`,failures=[];let made=false;
 const warned=main.getByRole("listitem").getByRole("link",{name:new RegExp(wrong+"\\b")});
 const part=async(name,check)=>{try{await check();}catch(error){failures.push([name,error]);}};
 try{
  let pane=await open();await pane.getByRole("button",{name:"Add commentary",exact:true}).first().click();
  const heading=pane.getByLabel("Title",{exact:true});await see(heading,"the title of a new note");await heading.fill(title);made=true;await write(pane,first,`, compare ${wrong}`);
  await part("PDF preflight",async()=>{
   await preview();await see(main.getByText("These references point to verses that do not exist.",{exact:false}),"the warning about the wrong verse");await see(warned,"the place to correct");await touch(warned,"the link to the wrong verse");
   const href=await warned.first().getAttribute("href");assert(new RegExp(`^/projects/${slug}/commentary/${book.slug}/${chapter}(\\?|$)`).test(href??""),"the warning links to another place");
   await page.goto(origin+href);await see(page.locator(`article[id='${osis}.${chapter}.${verse}']`),"the verse behind the warning");
  });
  pane=await open();await act(pane,"Edit commentary");await write(pane,second);
  await part("PDF preflight",async()=>{if(failures.length)return;await preview();assert.equal(await warned.count(),0,"the warning stays after the correction");say("wrong verse warned about with a link, still downloadable, and clear once corrected PASS");});
  await part("chapter history",async()=>{
   await page.goto(reader);await see(page.locator(`article[id='${osis}.${chapter}.${verse}']`),"the project chapter");
   const link=page.getByRole("link",{name:/^Version history for /}).filter({visible:true}),here=`${home}/tools/history?book=${book.slug}&chapter=${chapter}`;
   const offered=await link.first().waitFor({timeout:8000}).then(()=>true,()=>false);
   if(!offered){
    await page.goto(here);const list=page.getByRole("region",{name:"Earlier versions"}),missing=page.getByRole("heading",{name:"Page not found",exact:true});await see(list.or(missing),"version history or its missing page");
    assert.equal(await list.count(),0,"version history works but the chapter does not offer it");say("chapter history NOT CHECKED, project tools are switched off on staging");return;
   }
   // The chapter above loads after the page does and moves everything once.
   await page.waitForTimeout(1500);await touch(link,"Version history");await link.first().click();await page.waitForURL(url=>url.pathname.endsWith("/tools/history")&&url.searchParams.get("chapter")===String(chapter)).catch(()=>assert.fail("version history did not open for this chapter"));
   const list=page.getByRole("region",{name:"Earlier versions"});await see(list,"earlier versions");
   // Restoring writes, so the version must be this run's own note, never someone else's newer change.
   const version=await ownVersion(list,verse,[first,wrong],[second],"this run’s earlier commentary");await see(version.row.locator("del, ins"),"the comparison");
   await fits("version history");
   await restoreOwn(page,version,see);await see(page.getByText("Version restored."),"the restore message");
   await see(note(await open()).filter({hasText:first}),"the restored wording in the chapter");say("chapter history compared and restored PASS");
  });
 }finally{if(made)await remove().then(()=>say("synthetic commentary removed"),()=>console.error(`${width}: synthetic commentary "${title}" may remain in ${slug}`));}
 return failures;
}

/** Signed in. Every part runs even if an earlier one failed; returns [part, error] for each failure. */
export async function verifyStagedDec29(page,origin,width,run,place={slug:"qa-dxt-core-release-20261227",book:{slug:"genesis",title:"Genesis",names:["Genesis","Bereishit"]},osis:"Gen",chapter:1,verse:1}){
 assert.match(String(run??""),runName,"a workflow run is needed to name what this writes");
 const title=`QA818 ${run} ${width}`,failures=[];
 for(const [name,check] of [["Strong’s",()=>verifyStrongs(page,origin,width)],["private notebooks",()=>verifyNotebooks(page,origin,width,title)],["PDF preflight and history setup",()=>verifyPreflightAndHistory(page,origin,width,title,place)]])
  await Promise.resolve().then(check).then(more=>failures.push(...(more??[])),error=>failures.push([name,error]));
 return failures;
}
