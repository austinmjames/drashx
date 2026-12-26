import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic writer, and only when
// verify_find_replace is ticked. The first replacement names a translation and locks its base for good, so every run
// makes its own private project, "QA 671 <run> <width>", and touches no other. The projects stay for the release owner
// to delete; their id, address and title are in the log. (#671)
const applied=count=>`${count} replacements applied.`;

/** Writes only a run-specific synthetic project; identity verified by trusted caller. `choose` may fill the rest of the form. */
export async function createStagedQaProject(page,origin,width,run,tag,mark,choose=async()=>{}) {
 assert.match(String(run??""),/^\d{1,20}(-\d{1,3})?$/,"a workflow run is needed for a project of its own");
 assert.match(tag,/^(671|672 bulk|672 manual|670 source|670 copy)$/,"only approved synthetic project prefixes");
 const title=`QA ${tag} ${run} ${width}`,main=page.getByRole("main");
 mark("own project");
 await page.goto(origin+"/projects/new");await main.getByLabel("Project name",{exact:true}).fill(title);await choose();
 await main.getByRole("button",{name:"Create project",exact:true}).click();
 await page.waitForURL(url=>url.origin===origin&&url.pathname===`/projects/${title.toLowerCase().replaceAll(" ","-")}`);
 const slug=new URL(page.url()).pathname.split("/")[2];
 assert(slug===title.toLowerCase().replaceAll(" ","-"),"not this run's own project");
 console.log(`${width}: created synthetic project "${title}", address ${slug}`);
 // The profile form lists the writer's own projects with their ids. Nothing is saved there.
 await page.goto(origin+"/profile");
 const box=page.locator('input[name="project"]'),own=page.locator("label").filter({has:box}).filter({hasText:title});
 await page.locator('input[name="public_name"]').waitFor();
 console.log(`${width}: synthetic project id ${await own.count()===1?await own.locator('input[name="project"]').getAttribute("value"):"not shown, use the address"}`);

 return {slug,title};
}
/** `run` is the workflow run, `mark` names the step for the log if something fails. */
export async function verifyStagedFindReplace(page,origin,width,run,mark) {
 const {slug,title}=await createStagedQaProject(page,origin,width,run,"671",mark);
 const main=page.getByRole("main"),fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
 const find=main.getByRole("textbox",{name:"Find",exact:true}),translation=main.getByRole("combobox",{name:"Translation",exact:true}),results=main.getByRole("region",{name:"Matches",exact:true});
 const undoLast=main.getByRole("button",{name:/^Undo last replacement/}),undone=main.getByText("Replacement undone.",{exact:true});
 const tool=async()=>{await page.goto(`${origin}/projects/${slug}/find-replace`);await find.waitFor();};
 const testament=async()=>{await translation.click();const option=page.getByRole("option",{name:/^New Testament/});const text=(await option.innerText()).trim();await option.click();return text;};
 const book=async name=>{await main.getByRole("combobox",{name:"Book",exact:true}).click();await page.getByRole("option",{name}).click();};
 const preview=async(from,to)=>{await find.fill(from);await main.getByRole("textbox",{name:"Replace with",exact:true}).fill(to);await main.getByRole("button",{name:"Preview matches",exact:true}).click();};
 const secondJohn=/^(II|2|Second) John$/;
 const row=number=>results.getByRole("listitem").filter({has:page.getByRole("link",{name:new RegExp(`John 1:${number} · translation$`)})});
 const replace=async(count,press="Replace "+count)=>{await main.getByRole("button",{name:"Replace "+count,exact:true}).click();await page.getByRole("dialog").getByRole("button",{name:press,exact:true}).click();};
 /** One match, in verse 3 only. */
 const bulk=async(from,to)=>{await tool();await testament();await book(secondJohn);await preview(from,to);await row(3).getByRole("checkbox").check();await replace(1);await main.getByText(applied(1),{exact:true}).waitFor();};
 const undo=async()=>{await tool();await undoLast.click();};
 const verse=page.locator('[id="2John.1.3"]'),manual=verse.locator("[data-edited-translation]");
 const reader=async(words,marked)=>{
  await page.goto(`${origin}/projects/${slug}/commentary/2-john/1`);await verse.waitFor();await page.waitForTimeout(500);
  const text=await verse.innerText();for(const [word,there] of Object.entries(words))assert.equal(text.includes(word),there,`the reader ${there?"lacks":"still has"} ${word}`);
  assert.equal(await manual.count()>0,marked,marked?"the hand-edited mark was lost":"a bulk change was marked as hand-edited");assert(await fits());
 };

 mark("whole New Testament");
 await tool();assert.match(await testament(),/\(new\)$/,"a new project already has a named translation");await preview("Jesus","Yeshua");
 const notice=main.getByText("The native translation is incomplete. Matches could not be verified.");
 await notice.or(results).first().waitFor({timeout:60000});
 if(await notice.count()){assert.equal(await main.getByRole("button",{name:/^Replace \d/}).count(),0,"an incomplete text can be replaced");console.log(width+": whole New Testament is incomplete on staging, said so, nothing offered PASS");}
 else console.log(width+": whole New Testament previewed, the incomplete notice NOT CHECKED, the text is complete here");

 mark("preview and cancel");
 await book(secondJohn);await preview("Jesus","Yeshua");await results.getByRole("heading",{name:"2 matches",exact:true}).waitFor();
 assert(await row(3).count()===1&&await row(7).count()===1,"expected 2 John 1:3 and 1:7");
 const name=main.getByRole("textbox",{name:"Translation name",exact:true}),all=main.getByRole("button",{name:"Select all",exact:true});
 await all.click();await name.fill(title);assert(await fits());await replace(2,"Cancel");await page.getByRole("dialog").waitFor({state:"hidden"});
 await tool();assert.match(await testament(),/\(new\)$/,"a cancelled replacement named a translation");assert.equal(await undoLast.count(),0);
 console.log(width+": 2 John previewed with 2 matches, cancelled, nothing named PASS");

 mark("first replacement");
 await book(secondJohn);await preview("Jesus","Yeshua");await all.click();await name.fill(title);await replace(2);await main.getByText(applied(2),{exact:true}).waitFor();
 await tool();const named=await testament();assert(named.includes(title)&&!named.includes("(new)"),"the translation was not named");
 await reader({Yeshua:true,Jesus:false},false);
 mark("first Undo");
 await undo();await undone.waitFor();await reader({Yeshua:false,Jesus:true},false);
 console.log(width+": first replacement named the translation, the reader shows it with no hand-edited mark, Undo PASS");

 mark("edit by hand after a replacement");
 await bulk("Jesus","Yeshua");await reader({Yeshua:true},false);
 const words="Deliberate Yeshua wording",edit=verse.getByRole("button",{name:/^Edit translation for .*John 1:3$/}),press=verse.locator("[data-translation-press-target]");
 if(width>=768){await verse.hover();await edit.click();}
 else if(await press.count()){
  await press.scrollIntoViewIfNeeded();const at=await press.boundingBox();assert(at);
  const touch=await page.context().newCDPSession(page);await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:at.x+Math.min(20,at.width/2),y:at.y+10}]});
  const actions=verse.getByRole("group",{name:"Translation actions"});await actions.waitFor();await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await touch.detach();
  await actions.getByRole("button",{name:"Edit",exact:true}).click();
 }else await edit.click();
 await page.getByRole("textbox",{name:"English translation",exact:true}).fill(words);await page.getByRole("button",{name:"Save translation",exact:true}).click();await manual.first().waitFor();
 await reader({[words]:true},true);
 mark("late Undo refused");
 await undo();await main.getByText(/Undo could not complete because a record changed/).waitFor();await reader({[words]:true},true);
 console.log(width+": edited by hand, a late Undo refused, the words kept PASS");

 mark("replacement after a hand edit");
 await bulk("Yeshua","Messiah");await reader({"Deliberate Messiah wording":true},true);
 mark("last Undo");
 await undo();await undone.waitFor();await reader({[words]:true},true);
 console.log(width+": replaced and undone after a hand edit, the mark kept both times PASS");
 console.log(`${width}: synthetic project ${slug} may remain, delete it by hand`);
}
