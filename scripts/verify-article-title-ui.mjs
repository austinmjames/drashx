// Exercise the real editor with only disposable account and introduction fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacyPrivacy=documentBySlug("privacy");
const currentPrivacy={...legacyPrivacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacyPrivacy.sections.map(section=>section.heading==="Cookies and analytics"?{...section,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:section)};
const privacyFixture=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(currentPrivacy),requires_acceptance:true}];

const owner = "00000000-0000-4000-8000-000000000981";
const user = { id: owner, email: "article-fixture@example.test", role: "authenticated", aud: "authenticated", app_metadata:{}, user_metadata:{} };
const project = { id: 6, slug: "article-fixture", title: "Article fixture", owner_id: owner };
const rows = [];
let writes = 0;
let moves = 0;
let deletes = 0;
let relocations = 0, membershipRole = "owner", forceMoveFailure=false;
const articleControls = process.argv.includes("--controls");
const fixture = createServer(async (req,res) => {
  const url = new URL(req.url, "http://localhost");
  const eq = name => url.searchParams.get(name)?.replace(/^eq\./, "");
  const send = (value, code=200) => {
    if (req.headers.accept?.includes("object") && Array.isArray(value)) value=value[0]??null;
    res.writeHead(code,{"Content-Type":"application/json"}).end(JSON.stringify(value));
  };
  switch (url.pathname.split("/").at(-1)) {
    case "user": return req.headers.authorization?.split(".").length === 3 ? send(user) : send({message:"Sign in required"},401);
    case "profiles": return send([{ id:owner, full_name:"Article Writer", details_prompted_at:"2026-01-01" }]);
    case "legal_documents": return send(privacyFixture);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version: slug==="privacy"?notice.version:"2026-12-14.2"})));
    case "projects": return send([project]);
    case "project_members": return send([{ role:membershipRole, project_id:6, user_id:owner }]);
    case "books": return send([{ id:1, slug:"genesis", title:"Genesis", work_id:1, osis_code:"Gen" }]);
    case "chapters": {const number=Number(eq("number")||1);return send([{ id:number, number }]);}
    case "move_intro_article": {
      const parts = [];
      for await (const chunk of req) parts.push(chunk);
      const params = JSON.parse(Buffer.concat(parts));
      assert.equal(params.p_target, null, "only step-based reorder is exposed");
      if(forceMoveFailure)return send({code:"XX000",message:"Synthetic move error"},500);
      const current = rows.find(row => row.id === params.p_id);
      const other = rows.find(row => row.position === current.position + params.p_step);
      assert.ok(other, "movement stays inside the section");
      [current.position, other.position] = [other.position, current.position];
      moves++;
      return send(null);
    }
    case "relocate_intro_article": {
      const parts=[];for await(const chunk of req)parts.push(chunk);
      const params=JSON.parse(Buffer.concat(parts));
      assert.equal(params.p_project,6);
      const row=rows.find(item=>item.id===params.p_id);assert.ok(row);
      Object.assign(row,{scope:params.p_scope,book_id:params.p_book,chapter_id:params.p_chapter,section_id:params.p_section,chapters:params.p_chapter?{number:params.p_chapter,book_id:1}:null});
      relocations++;return send(null);
    }
    case "chapter_intro_articles":
      if(req.method==="DELETE"){
        assert.equal(eq("project_id"),"6");const index=rows.findIndex(row=>row.id===Number(eq("id")));
        if(index<0)return send([]);
        const [removed]=rows.splice(index,1);deletes++;return send([{id:removed.id}]);
      }
      if (req.method === "POST" || req.method === "PATCH") {
        const parts = [];
        for await (const chunk of req) parts.push(chunk);
        const body = JSON.parse(Buffer.concat(parts));
        assert.ok(body.title?.trim());
        assert.equal(typeof body.hide_title,"boolean");
        writes++;
        if(req.method==="POST"){const record={id:100+writes,...body};rows.push(record);return send([record]);}
        const record=rows.find(row=>row.id===Number(eq("id")));
        Object.assign(record,body);return send([record]);
      }
      return send(rows.filter(row=>!eq("id")||row.id===Number(eq("id"))).sort((a,b)=>a.position-b.position));
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||0,"127.0.0.1");
await once(fixture,"listening");
const port=process.env.DRASHX_TEST_PORT??"4568";
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${fixture.address().port}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<120&&!ready;i++){
    try{ready=(await fetch(base,{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(150);}
  }
  assert.ok(ready);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args});
  const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires_at=Math.floor(Date.now()/1000)+3600;
  const access_token=[encode({alg:"HS256"}),encode({sub:owner,exp:expires_at}),"fixture"].join(".");
  for(const width of process.argv.includes("--manager-detail")?[320,390,768,1280]:[390,1280]){
    const page=await browser.newPage({viewport:{width,height:870},isMobile:width<768,hasTouch:width<768});
    await page.context().addCookies([{url:base,name:"sb-127-auth-token",value:`base64-${encode({access_token,expires_at,refresh_token:"fixture",user})}`}]);
    const route=`${base}/projects/${project.slug}/commentary/genesis/1/introductions`;
    if(process.argv.includes("--manager-detail")){
      const manager=base+"/projects/"+project.slug+"/articles";
      const seed=(id,title,position)=>({id,title,position,body:"Private article body",scope:"project",chapter_id:null,book_id:null,section_id:null,chapters:null,sections:null,hide_title:false,project_id:6});
      const title="First article with a long title that wraps";
      rows.splice(0,rows.length,seed(101,title,0),seed(102,"Second article",1));
      membershipRole=width===768?"editor":"owner";
      const initialMoves=moves,initialDeletes=deletes,initialLocations=relocations;
      if(width===390||width===768)await page.addInitScript(theme=>localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme})),width===390?"dark":"sepia");
      await page.goto(manager);
      if(width===768)await page.evaluate(()=>document.documentElement.dir="rtl");
      const first=page.getByRole("link",{name:new RegExp(title)});
      await first.waitFor();
      await first.click();
      await page.waitForURL(url=>url.searchParams.get("article")==="101");
      await page.getByRole("link",{name:"Edit article",exact:true}).waitFor();
      const options=page.getByRole("button",{name:"Article options",exact:true});
      const heading=page.getByRole("heading",{name:title,exact:true});
      assert.equal(await heading.count(),1);
      assert.equal(await heading.evaluate(el=>el.tagName),width<768?"H1":"H2");
      assert.equal(await page.getByRole("link",{name:"New project article",exact:true}).isVisible(),width>=768);
      assert.equal(await page.getByRole("link",{name:"Import from Word",exact:true}).isVisible(),width>=768);
      assert.equal(await page.getByRole("button",{name:"Move article down",exact:true}).count(),0);
      assert.equal(await page.getByRole("button",{name:"Delete article",exact:true}).count(),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
      for(const control of [options,page.getByRole("link",{name:"Edit article",exact:true})]){
        const rect=await control.boundingBox();assert.ok(rect&&rect.width>=44&&rect.height>=44);
      }
      if(width===390)assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"dark");
      if(width===768)assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");
      const actions=page.getByRole("dialog",{name:"Article options",exact:true});
      const open=async()=>{await page.waitForFunction(()=>document.querySelector('button[aria-label="Article options"]')?.getAttribute("aria-disabled")!=="true");await options.press("Enter");await actions.waitFor();};
      await open();
      assert.equal(await actions.getByRole("button",{name:"Move article up",exact:true}).count(),0);
      await actions.getByRole("button",{name:"Move article down",exact:true}).waitFor();
      await page.keyboard.press("Escape");await actions.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Article options");
      if(width<768){await options.tap();await actions.waitFor();}else await open();
      await actions.getByRole("button",{name:"Delete article",exact:true}).click();
      const confirmation=page.getByRole("dialog",{name:"Delete article?",exact:true});
      await confirmation.waitFor();
      assert.equal(await confirmation.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>el===document.activeElement),true);
      await confirmation.getByRole("button",{name:"Cancel",exact:true}).click();await confirmation.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Article options");
      assert.equal(deletes,initialDeletes);
      await open();
      await actions.getByRole("button",{name:"Change location",exact:true}).click();
      const location=page.getByRole("dialog",{name:"Change article location",exact:true});await location.waitFor();
      const moveHere=location.getByRole("button",{name:"Move article",exact:true});
      assert.equal(await moveHere.isDisabled(),true);
      const type=location.getByRole("combobox",{name:"Type",exact:true});
      await type.press("End");await type.press("Enter");
      assert.equal(await moveHere.isDisabled(),true,"unselected portion stays invalid");
      await type.press("Home");await type.press("Enter");
      assert.equal(await moveHere.isDisabled(),true,"reverting to the current scope is not a move");
      await location.getByRole("button",{name:"Close article location",exact:true}).click();
      await location.waitFor({state:"hidden"});
      assert.equal(relocations,initialLocations);
      await open();
      if(width===1280){
        forceMoveFailure=true;await actions.getByRole("button",{name:"Move article down",exact:true}).click();
        await actions.getByRole("alert").filter({hasText:"The article could not be moved."}).waitFor();
        assert.equal(moves,initialMoves);forceMoveFailure=false;
      }
      await actions.getByRole("button",{name:"Move article down",exact:true}).click();
      await actions.waitFor({state:"hidden"});
      assert.equal(moves,initialMoves+1);
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Article options");
      await open();await actions.getByRole("button",{name:"Move article up",exact:true}).waitFor();
      assert.equal(await actions.getByRole("button",{name:"Move article down",exact:true}).count(),0);
      await actions.getByRole("button",{name:"Change location",exact:true}).click();await location.waitFor();
      await type.press("Home");await type.press("ArrowDown");await type.press("ArrowDown");await type.press("Enter");
      assert.equal(await moveHere.isEnabled(),true);
      await moveHere.click();await location.waitFor({state:"hidden"});
      await page.getByText("Genesis 1",{exact:true}).last().waitFor();
      assert.equal(relocations,initialLocations+1);
      assert.equal(rows.find(r=>r.id===101).scope,"chapter");
      await page.getByRole("link",{name:"Edit article",exact:true}).click();
      await page.waitForURL(url=>url.pathname.endsWith("/introductions/101")&&url.searchParams.get("from")==="manager");
      await page.getByRole("textbox",{name:"Title",exact:true}).waitFor();
      await page.getByRole("link",{name:"Back to articles",exact:true}).click();
      await page.waitForURL(url=>url.pathname===new URL(manager).pathname&&url.searchParams.get("article")==="101");
      await options.waitFor();
      if(width<768){
        await page.getByRole("link",{name:"Back to articles",exact:true}).click();
        await first.waitFor();await first.click();await options.waitFor();
      }
      // A viewer may open the detail but gets no mutating controls.
      membershipRole="viewer";await page.reload();
      await heading.waitFor();
      assert.equal(await options.count(),0);assert.equal(await page.getByRole("link",{name:"Edit article",exact:true}).count(),0);
      assert.equal(await page.getByRole("link",{name:"New project article",exact:true}).count(),0);
      membershipRole="owner";await page.reload();await options.waitFor();
      await open();await actions.getByRole("button",{name:"Delete article",exact:true}).click();await confirmation.waitFor();
      await confirmation.getByRole("button",{name:"Delete article",exact:true}).click();
      await page.waitForURL(url=>!url.searchParams.has("article"));
      assert.equal(deletes,initialDeletes+1);assert.deepEqual(rows.map(row=>row.id),[102]);
      await page.close();console.log(width+"px article manager: detail heading, compact options, keyboard/focus, unchanged move, reorder/relocate, editor/reader permissions, actual delete and return PASS");continue;
    }
    if(process.argv.includes("--delete-confirmation")){
      const seed=(id,title,position)=>({id,title,position,body:"A private article",scope:"chapter",chapter_id:1,book_id:null,section_id:null,hide_title:false,project_id:6});
      rows.splice(0,rows.length,seed(101,"First article",0),seed(102,"Second article",1),seed(103,"Third article",2));
      const initialDeletes=deletes,chapter=route.replace(/\/introductions$/,"");
      let native=0;page.on("dialog",async dialog=>{native++;await dialog.dismiss();});
      await page.goto(route+"/101");
      const remove=page.getByRole("button",{name:"Delete article",exact:true});
      const confirm=page.getByRole("dialog",{name:"Delete this article?",exact:true});
      await remove.click();await confirm.waitFor();assert.equal(await confirm.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>el===document.activeElement),true);
      await confirm.getByRole("button",{name:"Cancel",exact:true}).click();await confirm.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Delete article");
      assert.equal(deletes,initialDeletes);assert.equal(rows.length,3);
      await remove.click();await confirm.waitFor();await page.keyboard.press("Escape");await confirm.waitFor({state:"hidden"});assert.equal(deletes,initialDeletes);
      await remove.click();await confirm.waitFor();await confirm.getByRole("button",{name:"Delete article",exact:true}).click();
      await page.waitForURL(url=>url.pathname===new URL(chapter).pathname);
      assert.equal(deletes,initialDeletes+1);assert.deepEqual(rows.map(row=>row.id),[102,103]);
      await page.goto(chapter);
      const panelOpen=page.getByRole("button",{name:/^View articles for /}).first();
      if(width<768)await panelOpen.tap();else await panelOpen.press("Enter");
      const panel=width<768?page.getByRole("dialog",{name:"Articles",exact:true}):page.getByRole("complementary",{name:"Articles panel"});
      const options=panel.getByRole("button",{name:"Options for Second article",exact:true});
      await options.click();await panel.getByRole("button",{name:"Delete Second article",exact:true}).click();await confirm.waitFor();
      await confirm.getByRole("button",{name:"Cancel",exact:true}).click();await confirm.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Options for Second article");assert.equal(deletes,initialDeletes+1);
      await options.click();await panel.getByRole("button",{name:"Delete Second article",exact:true}).click();await confirm.waitFor();await page.keyboard.press("Escape");await confirm.waitFor({state:"hidden"});
      if(width<768)assert.equal(await panel.evaluate(el=>el.matches(":modal")),true);
      assert.equal(deletes,initialDeletes+1);
      await options.click();await panel.getByRole("button",{name:"Delete Second article",exact:true}).click();await confirm.waitFor();await confirm.getByRole("button",{name:"Delete article",exact:true}).click();
      await options.waitFor({state:"hidden"});assert.equal(deletes,initialDeletes+2);assert.deepEqual(rows.map(row=>row.id),[103]);assert.equal(native,0);
      await page.close();console.log(width+"px article detail and reader panel Cancel/Escape/focus/one scoped delete PASS");continue;
    }
    if(process.argv.includes("--guarded-back")){
      rows.splice(0,rows.length,{id:101,title:"Existing clean article",position:0,body:"Original content",body_doc:{type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"Original content"}]}]},scope:"chapter",chapter_id:1,book_id:null,section_id:null,hide_title:false});
      const manager=base+"/projects/"+project.slug+"/articles";
      const edit=route+"/101?mode=edit&from=manager";
      const form=page.locator("form[data-dx-authoring-editor]");
      const title=page.getByRole("textbox",{name:"Title",exact:true});
      const hidden=page.getByRole("checkbox",{name:"Hide title in PDF",exact:true});
      const body=page.getByRole("textbox",{name:"Article text",exact:true});
      const back=page.getByRole("link",{name:"Back to articles",exact:true});
      const baseline=()=>page.waitForFunction(()=>document.querySelector("form[data-dx-authoring-editor]")?.getAttribute("data-dx-authoring-dirty")==="false");
      const dirty=()=>page.waitForFunction(()=>document.querySelector("form[data-dx-authoring-editor]")?.getAttribute("data-dx-authoring-dirty")==="true");
      const cleanBack=async()=>{let prompts=0;const confirm=async d=>{prompts++;await d.accept();};page.on("dialog",confirm);await back.click();await page.waitForURL(url=>url.pathname===new URL(manager).pathname);page.off("dialog",confirm);assert.equal(prompts,0,"a clean editor must not display a discard warning");};
      const count=writes;await page.goto(edit);await form.waitFor();await baseline();await cleanBack();
      await page.goto(edit);await form.waitFor();await baseline();
      await title.fill("Changed title");await dirty();await title.fill("Existing clean article");await baseline();
      await page.getByRole("button",{name:"Editor options",exact:true}).click();
      await hidden.check();await dirty();await hidden.uncheck();await baseline();
      await body.fill("Changed content");await dirty();const keptDraft=await body.innerText();assert.match(keptDraft,/Changed content/);await back.click();const confirmation=page.getByRole("dialog",{name:"Leave this editor?"});await confirmation.getByRole("button",{name:"Cancel",exact:true}).click();await confirmation.waitFor({state:"hidden"});assert.equal(await body.innerText(),keptDraft);
      await back.click();await confirmation.getByRole("button",{name:"Leave editor",exact:true}).click();await page.waitForURL(url=>url.pathname===new URL(manager).pathname);
      await page.goto(route+"/new?scope=chapter&from=manager");await form.waitFor();await baseline();await cleanBack();
      assert.equal(writes,count,"cancel and clean back must never save");assert.equal(rows[0].body,"Original content");
      console.log(width+"px: untouched existing/new editors leave without confirm, title/visibility revert clean, dirty body cancel retains draft, confirmed back does not save.");
      await page.close();continue;
    }
    if(articleControls){
      const seed = (id,title,position)=>({id,title,position,body:"A private draft",scope:"chapter",chapter_id:1,book_id:null,section_id:null,hide_title:false});
      rows.splice(0,rows.length,seed(101,"First article",0),seed(102,"Second article with a long title that should wrap if necessary",1));
      const chapter = route.replace(/\/introductions$/,"");
      await page.goto(chapter);
      if(width<768)await page.locator("dialog.studio-commentary-sheet [data-studio-sheet-heading]").waitFor({state:"attached"});
      const verseHeading = page.getByRole("heading", { name: "Genesis 1", exact: true }).first();
      const sticky = page.locator("[data-reader-sticky-header]");
      const add = sticky.getByRole("button", { name: "View articles for Genesis 1", exact: true });
      await add.waitFor();
      const addBox = await add.boundingBox(), headingBox = await verseHeading.boundingBox();
      assert.ok(addBox && headingBox && addBox.width >= 44 && addBox.height >= 44);
      assert.ok(addBox.x >= headingBox.x + headingBox.width && addBox.y < headingBox.y + headingBox.height && headingBox.y < addBox.y + addBox.height);
      const readerOptions = sticky.getByRole("button",{name:"Reader options",exact:true});
      const readerOptionsBox=await readerOptions.boundingBox();assert.ok(readerOptionsBox&&readerOptionsBox.x>=addBox.x+addBox.width&&Math.abs(readerOptionsBox.y-addBox.y)<2);
      await page.locator('[id="Gen.1.12"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
      await page.waitForFunction(()=>{const row=document.querySelector("[data-reader-sticky-header]"),nav=document.querySelector("header[data-workspace-route]");return row&&nav&&Math.abs(row.getBoundingClientRect().top-nav.getBoundingClientRect().bottom)<=2;});
      assert.equal(await sticky.getByRole("button",{name:"View articles for Genesis 1",exact:true}).count(),1);
      const pinnedAdd=await add.elementHandle(),pinnedOptions=await readerOptions.elementHandle();
      const beforeTransition=await pinnedOptions.boundingBox();
      await page.locator('[id="Gen.1.31"]').evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}));
      await page.locator('[data-reader-key="genesis:2"]').waitFor({timeout:30000});
      await page.locator('[id="Gen.2.10"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
      const nextAdd=sticky.getByRole("button",{name:"View articles for Genesis 2",exact:true});await nextAdd.waitFor();
      assert.equal(await sticky.getByRole("link",{name:/Add article/}).count(),0);
      assert.equal(await pinnedAdd.evaluate(el=>el.isConnected&&el.getAttribute("aria-label")==="View articles for Genesis 2"),true);
      await nextAdd.click();const nextPanel=width<768?page.getByRole("dialog",{name:"Articles",exact:true}):page.getByRole("complementary",{name:"Articles panel"});await nextPanel.waitFor();assert.match(await nextPanel.getByRole("link",{name:"Add article",exact:true}).getAttribute("href"),/\/genesis\/2\/introductions\/new\?scope=chapter$/);if(width<768)await nextPanel.getByRole("button",{name:"Back to reader",exact:true}).click();

      const afterTransition=await pinnedOptions.boundingBox();assert.ok(beforeTransition&&afterTransition&&Math.abs(beforeTransition.x-afterTransition.x)<2&&Math.abs(beforeTransition.y-afterTransition.y)<2);
      await page.locator('[id="Gen.1.12"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));await add.waitFor();
      await page.waitForURL(url=>url.pathname===new URL(chapter).pathname);
      assert.equal(await sticky.getByRole("link",{name:/Add article/}).count(),0);
      assert.equal(await add.getAttribute("title"),"View articles for Genesis 1");
      assert.equal((await add.innerText()).trim(),"");
      const writesBeforeAdd = writes;
      await page.evaluate(()=>{
        const form = document.createElement("form");
        form.dataset.dxAuthoringEditor = "";
        form.id = "unsaved-fixture-form";
        document.body.append(form);
      });
      if(width<768)await add.tap(); else await add.press("Enter");
      const leaveConfirmation=page.getByRole("dialog",{name:"Leave this editor?"});await leaveConfirmation.getByRole("button",{name:"Cancel",exact:true}).click();await leaveConfirmation.waitFor({state:"hidden"});
      assert.equal(new URL(page.url()).pathname, new URL(chapter).pathname);
      await page.locator("#unsaved-fixture-form").evaluate(form=>form.remove());
      if(width<768)await add.tap(); else await add.press("Enter");
      const articlePanel=width<768?page.getByRole("dialog",{name:"Articles",exact:true}):page.getByRole("complementary",{name:"Articles panel"});
      await articlePanel.waitFor();const scopedTabs=articlePanel.getByRole("tablist",{name:"Article categories"});await scopedTabs.getByRole("tab",{name:"Project",exact:true}).waitFor();await scopedTabs.getByRole("tab",{name:"Book",exact:true}).waitFor();assert.equal(await scopedTabs.getByRole("tab",{name:"Chapter",exact:true}).getAttribute("aria-selected"),"true");
      await articlePanel.getByRole("link",{name:"Add article",exact:true}).click();
      await page.waitForURL(url=>url.pathname.endsWith("/introductions/new") && url.searchParams.get("scope")==="chapter");
      await page.getByRole("heading",{name:"New article",exact:true}).waitFor();
      assert.equal(writes,writesBeforeAdd,"Opening the editor must not create an article");
      await page.goto(chapter);
      const open = page.getByRole("button",{name:/^View articles for /}).first();
      if(width<768)await open.tap(); else await open.press("Enter");
      const sheet=width<768?page.getByRole("dialog",{name:"Articles",exact:true}):page.getByRole("complementary",{name:"Articles panel"});
      const tabs=sheet.getByRole("tablist",{name:"Article categories",exact:true});
      await tabs.waitFor();
      const chapterTab=tabs.getByRole("tab",{name:"Chapter",exact:true});
      assert.equal(await chapterTab.getAttribute("aria-selected"),"true");
      await chapterTab.press("Home");
      await sheet.getByText("When included in a PDF, project articles appear before the first book, on pages numbered i, ii, iii.",{exact:true}).waitFor();
      await tabs.getByRole("tab",{name:"Project",exact:true}).press("ArrowRight");
      await tabs.getByRole("tab",{name:"Book",exact:true}).press("ArrowRight");
      assert.equal(await chapterTab.getAttribute("aria-selected"),"true");
      assert.equal(await sheet.locator("[draggable=true]").count(),0);
      const options=sheet.getByRole("button",{name:"Options for First article",exact:true});
      const optionsBox=await options.boundingBox();
      assert.ok(optionsBox.width>=44&&optionsBox.height>=44);
      const actions=sheet.getByRole("dialog",{name:"Article actions"});
      const edit=actions.getByRole("link",{name:"Edit First article",exact:true});
      const remove=actions.getByRole("button",{name:"Delete First article",exact:true});
      assert.equal(await actions.count(),0);
      if(width<768)await options.tap(); else await options.press("Enter");
      await edit.waitFor();
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Edit First article");
      const popupBox=await actions.boundingBox();
      assert.ok(popupBox.x>=0&&popupBox.x+popupBox.width<=width,"popup remains on screen");
      await edit.press("Escape");
      await actions.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Options for First article");
      if(width<768)assert.equal(await sheet.evaluate(el=>el.matches(":modal")),true,"Escape closes only the article actions");
      await options.click();
      await remove.waitFor();
      await remove.click();const confirmation=page.getByRole("dialog",{name:"Delete this article?",exact:true});await confirmation.waitFor();await confirmation.getByRole("button",{name:"Cancel",exact:true}).click();await confirmation.waitFor({state:"hidden"});
      assert.equal(rows.length,2);
      // One row: title, chevron, options. The preview opens under it, with its label inside (AUS-303).
      const row=sheet.getByRole("listitem").filter({has:page.getByRole("button",{name:"Options for First article",exact:true})}),chevron=row.getByRole("button",{name:"Preview First article",exact:true}),label=row.getByText("Preview",{exact:true});
      const flat=(await row.boundingBox()).height,chevronBox=await chevron.boundingBox(),besideBox=await options.boundingBox();
      assert.ok(chevronBox.width>=44&&chevronBox.height>=44);assert.ok(flat<=68,"one row: "+flat);assert.ok(chevronBox.x+chevronBox.width<=besideBox.x+1&&Math.abs(chevronBox.y-besideBox.y)<2,"the chevron stands before the options");
      assert.equal(await chevron.getAttribute("aria-expanded"),"false");assert.equal(await label.isVisible(),false);
      if(width<768)await chevron.tap();else await chevron.press("Enter");
      await label.waitFor();assert.equal(await chevron.getAttribute("aria-expanded"),"true");await row.getByRole("link",{name:"Read article and notes",exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.DRASHX_SHOTS){await sleep(250);await page.screenshot({path:`${process.env.DRASHX_SHOTS}/open-${width}.png`});await options.click();await actions.waitFor();await page.screenshot({path:`${process.env.DRASHX_SHOTS}/menu-${width}.png`});await page.keyboard.press("Escape");}
      await chevron.click();await label.waitFor({state:"hidden"});if(process.env.DRASHX_SHOTS)await sleep(250);if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/closed-${width}.png`});
      await options.click();
      const move=actions.getByRole("button",{name:"Move First article down",exact:true});
      const startingMoves=moves;
      if(width<768)await move.tap();else await move.press("Enter");
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Options for First article");
      await page.getByText("Article order saved.",{exact:true}).waitFor();
      assert.equal(moves,startingMoves+1);
      await options.click();await actions.getByRole("button",{name:"Move First article up",exact:true}).waitFor();assert.equal(await move.count(),0);await page.keyboard.press("Escape");
      assert.equal(await sheet.getByRole("listitem").first().getByRole("link").first().innerText(),rows.find(row=>row.position===0).title);
      await options.click();
      await edit.click();
      await page.waitForURL(url=>url.pathname.endsWith("/introductions/101"));
      await page.getByRole("textbox",{name:"Title",exact:true}).waitFor();
      assert.equal(await page.getByRole("textbox",{name:"Title",exact:true}).inputValue(),"First article");
      if(width<768)assert.equal(await page.locator("dialog:modal").count(),0);
      await page.getByRole("link",{name:"Back to articles",exact:true}).click();
      await page.waitForURL(url=>url.pathname===new URL(chapter).pathname);
      await page.close();
      console.log(width+"px: article navigation, compact actions, Escape focus, cancel and step reorder verified");
      continue;
    }
    await page.goto(route+"/new");
    const heading=page.getByRole("textbox",{name:"Title",exact:true});
    const hidden=page.getByRole("checkbox",{name:"Hide title",exact:true});
    assert.equal(await hidden.isChecked(),false);
    const body=page.getByRole("textbox",{name:"Article text"});
    await body.fill("Article body, retained in every export.");
    const numbered = page.getByRole("button",{name:"Ordered list",exact:true});
    assert.equal(await page.getByRole("combobox",{name:"Ordered list style"}).count(),0);
    await numbered.press("Enter");
    await body.locator("ol > li").waitFor();
    assert.equal(await numbered.getAttribute("aria-pressed"),"true");
    const save=page.getByRole("button",{name:"Save article"});
    const count=writes;
    assert.equal(await heading.evaluate(input=>input.checkValidity()),false);
    await save.click();
    assert.equal(writes,count);
    await heading.fill("  ");
    await save.click();
    assert.equal(await heading.evaluate(input=>input.checkValidity()),false);
    assert.equal(writes,count);
    await heading.fill("Creation notes "+width);
    await heading.press("Enter");
    await page.getByRole("heading",{name:"Creation notes "+width,exact:true}).waitFor();
    assert.equal(rows.at(-1).hide_title,false);
    await page.getByRole("button",{name:"Edit article",exact:true}).click();
    assert.equal(await hidden.isChecked(),false);
    await hidden.check();
    await page.getByRole("button",{name:"Save article"}).click();
    await page.getByRole("heading",{name:"Creation notes "+width,exact:true}).waitFor();
    assert.equal(rows.at(-1).hide_title,true);
    assert.equal(rows.at(-1).title,"Creation notes "+width);
    const storedList = rows.at(-1).body_doc.content.find(node=>node.type==="orderedList");
    assert.equal(storedList.attrs.listStyle,"decimal");
    Object.assign(storedList.attrs,{listStyle:width===390?"lower-alpha":"upper-alpha", start:3});
    await page.reload();
    await page.getByRole("button",{name:"Edit article",exact:true}).click();
    assert.equal(await hidden.isChecked(),true);
    const reopenedList = body.locator("ol");
    assert.equal(await reopenedList.getAttribute("start"),"3");
    assert.equal(await reopenedList.evaluate(node=>getComputedStyle(node).listStyleType),storedList.attrs.listStyle);
    const writeCount = writes;
    await save.click();
    await page.waitForFunction(()=>!document.querySelector("[contenteditable=true]"));
    assert.equal(writes,writeCount+1);
    const resavedList = rows.at(-1).body_doc.content.find(node=>node.type==="orderedList");
    assert.equal(resavedList.attrs.start,3);
    assert.equal(resavedList.attrs.listStyle,storedList.attrs.listStyle);
    console.log(`${width}px: title visibility plus accessible numbered and preserved lettered lists passed.`);
    await page.close();
  }
} finally { await browser?.close(); server.kill(); fixture.closeAllConnections(); fixture.close(); }
