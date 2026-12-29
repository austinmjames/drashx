import assert from "node:assert/strict";

// Opt-in only, exact deployment, synthetic writer. Needs the project made by scripts/staging-notifications-fixture.sql,
// where a second synthetic account has replied. Works with the reply branch switch on or off and says which. Every reply
// it resolves it marks unresolved again; if it stops halfway, run the fixture again. It makes no project. (#700, #449)
export async function verifyStagedNotifications(page,origin,width,mark,{slug="qa-700-inbox",address="genesis/1"}={}){
 const list=page.getByRole("list",{name:"Notifications",exact:true}),row=text=>list.getByRole("listitem").filter({hasText:text});
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"the page scrolls sideways");
 const inbox=async()=>{await page.goto(`${origin}/review?project=${slug}`);await page.getByRole("heading",{name:"Notifications",exact:true}).waitFor();};
 // The count in "Project (4)"; none at zero. Project counts every project, so what waits in the others is taken off.
 const tab=async name=>Number(/\((\d+)\)/.exec(await page.getByRole("navigation",{name:"Notification type"}).getByRole("link",{name:new RegExp("^"+name)}).innerText())?.[1]??0);
 const waiting=async()=>{const more=page.getByRole("link",{name:/^\d+ more in other projects$/});return await tab("Project")-(await more.count()?parseInt(await more.innerText()):0);};
 // The badge label reads "4 items need review, 1 unread update"; the list counts both, and never messages.
 const badge=async()=>page.locator('nav a[href^="/review"]:visible').evaluateAll(links=>Math.max(0,...links.map(link=>[...(link.getAttribute("aria-label")??"").matchAll(/(\d+) (items? needs? review|unread updates?)/g)].reduce((sum,found)=>sum+Number(found[1]),0))));
 // The server may still be sending part of the page, so every count is given time. `what` names the step, numbers only.
 const settle=async(what,read,wanted)=>{let last;for(let i=0;i<48;i++){last=await read();if(last===(typeof wanted==="function"?await wanted():wanted))return;await page.waitForTimeout(250);}const want=typeof wanted==="function"?await wanted():wanted;mark(`${what}: found ${last}, expected ${want}`);assert.equal(last,want,what);};
 const everywhere=async()=>await tab("Project")+await tab("Social");
 const sheet=page.getByRole("dialog",{name:"Filter"}),filter=page.getByRole("button",{name:/^Filter notifications/});

 mark("the list");
 await inbox();await row("QA subreply two").waitFor();
 for(const text of ["QA main reply","QA subreply one","QA subreply two","QA article reply"])await settle(text+" listed once",()=>row(text).count(),1);
 await settle("settled reply marked",()=>row("QA settled reply").getByText("Resolved").count(),1);
 for(const text of ["QA under settled","QA article settled"])await settle(text+" left out",()=>row(text).count(),0);
 await row("QA article reply").getByText("Article: QA 700 article",{exact:true}).waitFor();
 // Opening an article reply reads it, so it counts only until this check has opened it once.
 const unread=await row("QA article reply").getByRole("img",{name:"Unread",exact:true}).count();await settle("This project count",waiting,3+unread);await fits();
 mark("Needs attention");
 await filter.click();await sheet.getByRole("switch",{name:"Needs attention",exact:true}).click();await page.waitForURL(url=>url.searchParams.get("attention")==="1");await sheet.getByRole("button",{name:"Close",exact:true}).click();
 await row("QA settled reply").waitFor({state:"detached"});await row("QA main reply").waitFor();await settle("subreplies needing attention",()=>row("QA subreply").count(),2);
 await page.goto(`${origin}/review?project=${slug}`);await list.waitFor();
 await settle("both tabs against the badge",everywhere,badge);await fits();
 assert(await page.getByRole("switch",{name:"Current project only",exact:true}).isChecked());await page.getByRole("switch",{name:"Current project only",exact:true}).click();await page.waitForURL(url=>url.searchParams.get("scope")==="all");await row("QA main reply").waitFor();
 await page.getByRole("link",{name:/^Social/}).click();await page.waitForURL(url=>url.searchParams.get("tab")==="social");await row("QA main reply").waitFor({state:"detached"});await fits();
 console.log(`${width}: one list, settled replies left out, Needs attention, count matches the badge PASS`);

 mark("filters");
 await inbox();await filter.click();
 await sheet.getByRole("combobox",{name:"Type",exact:true}).click();await page.getByRole("option",{name:"Mentions",exact:true}).click();await page.getByText("Nothing matches these filters.",{exact:true}).waitFor();
 await sheet.getByRole("button",{name:"Clear filters",exact:true}).click();await row("QA main reply").waitFor();await sheet.getByRole("button",{name:"Close",exact:true}).click();
 console.log(`${width}: filter sheet narrows and clears PASS`);

 mark("open a reply");
 await row("QA subreply one").getByRole("button").click();await page.waitForURL(url=>url.searchParams.has("reply"));
 const pane=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
 const reply=text=>pane.locator("[data-commentary-reply]").filter({hasText:text});
 const main=reply("QA main reply"),one=reply("QA subreply one"),two=reply("QA subreply two");
 await one.waitFor();assert.equal(await one.count(),1);
 const open=pane.locator('button[aria-controls$="-open"]').first(),settled=pane.getByRole("button",{name:/^\d+ resolved repl(y|ies)$/});
 // Every read behind a save can be slow on staging, and they add up: 0.4 s each has taken 10 s here. The step says how long it took.
 const counts=async(left,right)=>{const from=Date.now();for(let i=0;i<160;i++){if(parseInt(await open.getAttribute("aria-label"))===left&&parseInt(await settled.getAttribute("aria-label"))===right){if(Date.now()-from>5000)console.log(`${width}: counts took ${Math.round((Date.now()-from)/1000)} s after a save`);return;}await page.waitForTimeout(250);}mark(`reply counts are not ${left} open and ${right} resolved`);assert.fail(`counts are not ${left} and ${right}`);};
 await counts(3,2);
 const press=async(target,name)=>{if(width>=768)await target.hover();await target.getByRole("button",{name,exact:true}).click();};
 const ask=page.getByRole("dialog",{name:"Do you want to mark this as unresolved?",exact:true}),pill="Resolved, mark as unresolved";

 mark("resolve one subreply");
 await press(one,"Resolve reply");await counts(2,3);assert(await main.isVisible()&&await two.isVisible(),"the rest of the thread moved");assert(!await one.isVisible());
 await settled.click();await one.waitFor();assert(!await two.isVisible(),"both lists show at once");await pane.locator("[data-reply-context]").getByText("QA main reply",{exact:true}).waitFor();
 assert.equal(await one.getByRole("button",{name:/^Reply to/}).count(),0,"a resolved reply takes replies");
 // The writer owns the project, so the menu would offer Edit on an open reply.
 await press(one,"Reply options");const menu=page.getByRole("dialog",{name:"Reply actions"});await menu.waitFor();assert.equal(await menu.getByRole("button",{name:"Edit reply"}).count(),0,"a resolved reply can be edited");await page.keyboard.press("Escape");await menu.waitFor({state:"detached"});assert(await pane.isVisible());
 await fits();
 mark("mark one subreply unresolved");
 await press(one,pill);await ask.getByRole("button",{name:"Cancel",exact:true}).click();await ask.waitFor({state:"detached"});await counts(2,3);
 await press(one,pill);await ask.getByRole("button",{name:"Mark as unresolved",exact:true}).click();await counts(3,2);
 console.log(`${width}: one subreply resolved alone, Resolved pill, read-only, Cancel, back again PASS`);

 mark("resolve the whole thread");
 await open.click();await main.waitFor();await press(main,"Resolve reply");await counts(0,5);
 await inbox();await list.waitFor();await settle("count with the thread settled",waiting,unread);await settle("replies under a resolved one left out",()=>row("QA subreply").count(),0);
 mark("mark the whole thread unresolved");
 await page.goto(`${origin}/projects/${slug}/commentary/${address}`);const trigger=page.getByRole("button",{name:/Open commentary for .*1:1/}).first();await trigger.click();
 // Rarely, on a very busy machine, a press during page start is lost. Press once more, as a person would, and say so.
 if(!await pane.waitFor({timeout:6000}).then(()=>true,()=>false)){console.log(`${width}: NOTE the first press on Open commentary was lost`);await trigger.click();await pane.waitFor();}
 await settled.click();await main.waitFor();await press(main,pill);await ask.getByRole("button",{name:"Mark as unresolved",exact:true}).click();await counts(3,2);
 console.log(`${width}: whole thread settled with nothing under it counted, back again PASS`);

 mark("article notes");
 await inbox();await row("QA article reply").getByRole("button").click();await page.waitForURL(url=>url.pathname.includes("/introductions/"));
 const notes=page.getByRole("complementary",{name:"Project discussion"}),note=text=>notes.locator("[data-article-note]").filter({hasText:text});
 const settledNotes=notes.getByRole("button",{name:/^\d+ resolved notes?$/}),openNotes=notes.locator('button[aria-controls$="-open"]');
 const root=note("QA article note"),answer=note("QA article reply"),done=note("QA article settled");
 await answer.waitFor();assert(!await done.isVisible(),"a settled article reply is in the open list");
 await settledNotes.click();await done.waitFor();assert.equal(await done.getByText("Resolved",{exact:true}).count(),1);assert.equal(await done.getByRole("button",{name:/^Reply to/}).count(),0);await fits();
 const branches=await done.getByRole("button",{name:pill,exact:true}).count()===1;
 await openNotes.click();await root.waitFor();assert.equal(await root.getByRole("button",{name:"Resolve reply",exact:true}).count(),branches?1:0,"the article offers what the database refuses");
 if(branches){
  await press(root,"Resolve reply");await answer.waitFor({state:"hidden"});assert.equal((await settledNotes.innerText()).trim(),"3");
  await settledNotes.click();await root.waitFor();await press(root,pill);await ask.getByRole("button",{name:"Mark as unresolved",exact:true}).click();await root.waitFor({state:"hidden"});
  await openNotes.click();await answer.waitFor();assert.equal((await settledNotes.innerText()).trim(),"1");
 }
 console.log(`${width}: article notes, reply branches ${branches?"ON: resolved, pill and back again":"OFF: earlier resolution kept as a label, nothing offered"} PASS`);
}
