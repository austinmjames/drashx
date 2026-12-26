import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const accounts={
  "10000000-0000-4000-8000-000000000001":"Judaism",
  "10000000-0000-4000-8000-000000000002":"Christianity",
  "10000000-0000-4000-8000-000000000003":"Islam",
  "10000000-0000-4000-8000-000000000004":"Christianity",
};
const [jewish,christian,other,editor]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const oldPrivacy=documentBySlug("privacy");
const currentPrivacy={...oldPrivacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:oldPrivacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const savedMatt=[];
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish||id===editor;
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send([{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(currentPrivacy),requires_acceptance:true}]);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : documentBySlug(slug).version })));
    case "public_profile_drafts": return send(accounts[id]?[{religion:accounts[id],search_discoverable:false}]:[]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role:id===editor?"editor":"viewer"}]:[]);
    case "projects": return send(authorized?[project]:[]);
    case "books":
      return send([params.get("slug")==="eq.genesis"||params.get("osis_code")==="eq.Gen"?{id:1,work_id:1}:
        params.get("slug")==="eq.matthew"||params.get("osis_code")==="eq.Matt"?{id:2,work_id:2}:null].filter(Boolean));
    case "chapters": return send([{id:params.get("book_id")==="eq.2"?400+n:n,number:n}]);
    case "verses": {
      const matt=n>400, chapter=matt?n-400:n;
      const rows=Array.from({length:25},(_,i)=>({id:n*100+i+1,number:i+1,
        osis_id:`${matt?"Matt":"Gen"}.${chapter}.${i+1}`,original_text:matt?"βίβλος":"בראשית",verse_translations:[{body:"Sample verse text "+(i+1),translation_id:1}]}));
      return send(rows.filter(v=>!params.has("id")||params.get("id")==="eq."+v.id));
    }
    case "work_base_translations": return send([{translation_id:1}]);
    case "commentaries": return send(authorized?[{id:22,verse_id:101,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]},...savedMatt]:[]);
    case "studio_insert_commentary": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const data=JSON.parse(Buffer.concat(chunks));
      if(id!==editor||data.p_project!==10||data.p_verse!==40101)return send({message:"wrong project or verse"},400);
      savedMatt.push({id:42,verse_id:40101,title:data.p_title,kind:data.p_style,body:data.p_body,body_doc:data.p_document,
        author_id:editor,project_commentary_discussions:[],commentary_footnotes:[]});
      return send(42);
    }
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:1,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "search_public_profiles": return send([{handle:"sample-reader",public_name:"Sample Reader"}]);
    case "search_project_writing": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));
      if(!authorized || info.p_slug!==project.slug) return send([]);
      return send([
        {kind:"article",entry_id:18,book:"genesis",chapter:1,label:"Fixture article"},
        {kind:"commentary",entry_id:22,book:"genesis",chapter:1,verse:1,label:"Fixture commentary"},
      ].filter(row=>info.p_type==="all"||info.p_type===row.kind));
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4530",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"dev","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++) {try {ready=(await fetch(base,{signal:AbortSignal.timeout(15000)})).ok;}catch{await sleep(200);}}
  assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  if(process.env.DRASHX_STICKY_SEARCH_PROMPT_ONLY==="1"){
    for(const [width,theme,owner] of [[390,"dark",false],[1280,"light",false],[1280,"light",true]]){
      const ctx=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,colorScheme:theme,reducedMotion:"reduce"});
      await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      if(owner)await ctx.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await ctx.newPage();page.setDefaultTimeout(15000);
      const prefix=owner?"/projects/search-fixture/commentary/":"/read/";
      await page.goto(base+prefix+"genesis/1");
      const search=page.getByRole("combobox",{name:"Search DrashX"});
      await page.locator('[data-reader-key="genesis:1"] [data-reader-sticky-header]').waitFor();
      await page.getByText("Current passage: Genesis 1",{exact:true}).waitFor({state:"attached"});
      assert.equal(await search.getAttribute("placeholder"),"Search DrashX");
      await page.evaluate(()=>scrollTo(0,450));
      await page.waitForFunction(()=>scrollY>=300);
      const savedY=await page.evaluate(()=>scrollY);
      await search.fill("Matthew 1:5");await search.press("Enter");await page.waitForURL(u=>u.pathname===prefix+"matthew/1"&&u.searchParams.get("v")==="5");
      await page.locator('[data-reader-key="matthew:1"] [data-reader-sticky-header]').waitFor();
      await page.getByText("Current passage: Matthew 1",{exact:true}).waitFor({state:"attached"});
      assert.equal(await search.getAttribute("placeholder"),"Search DrashX");
      await page.goBack();await page.waitForURL(u=>u.pathname===prefix+"genesis/1");
      await page.locator('[data-reader-key="genesis:1"] [data-reader-sticky-header]').waitFor();
      await page.getByText("Current passage: Genesis 1",{exact:true}).waitFor({state:"attached"});
      assert.equal(await search.getAttribute("placeholder"),"Search DrashX");
      assert(!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth));
      console.log(width,theme,owner?"project":"public","stable search prompt, direct exact verse, current passage and Back PASS; scroll before/after",savedY,await page.evaluate(()=>scrollY));
      await ctx.close();
    }
  } else if(process.env.DRASHX_RESOURCE_SEARCH_ONLY==="1"){
    for(const [width,theme,owner] of [[320,"dark",false],[390,"light",true],[768,"dark",true],[1280,"light",true]]){
      const ctx=await browser.newContext({viewport:{width,height:820},hasTouch:width<768,isMobile:width<768,colorScheme:theme});
      await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      if(owner)await ctx.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
      const page=await ctx.newPage();page.setDefaultTimeout(17000);
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      await page.goto(base+(owner?"/projects/search-fixture/commentary/genesis/1":"/read/genesis/1"));
      const search=page.getByRole("search",{name:"DrashX search"});
      const input=search.getByRole("combobox",{name:"Search DrashX"});
      const type=async(label)=>{await search.getByRole("button",{name:/Search type:/}).click();await search.getByRole("menuitemradio",{name:label,exact:true}).click();};
      const results=search.getByRole("listbox",{name:"Search results"});
      await input.fill("Genesis 1:1");await results.getByRole("option").first().waitFor();assert.match(await results.getByRole("option").first().innerText(),/1:1/);
      const selector=search.getByRole("button",{name:/Search type:/});
      await selector.focus();await selector.press("ArrowDown");
      const menu=search.getByRole("menu",{name:"Search type"});await menu.waitFor();
      const menuRows=menu.getByRole("menuitemradio");assert.deepEqual(await menuRows.allTextContents(),["All","Verse","Article","Commentary","Resources","Users"]);
      assert(await menuRows.evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height>=44)));
      if(process.env.DRASHX_SEARCH_SHOTS)await page.screenshot({path:process.env.DRASHX_SEARCH_SHOTS+"/resources-menu-"+width+".png"});
      await page.keyboard.press("End");await page.keyboard.press("ArrowUp");assert(await menu.getByRole("menuitemradio",{name:"Resources",exact:true}).evaluate(el=>el===document.activeElement));await page.keyboard.press("Enter");
      await menu.waitFor({state:"hidden"});assert.equal(await selector.getAttribute("aria-label"),"Search type: Resources");assert.equal((await selector.textContent()).trim(),"");
      // A collection's name leads to its first chapter, inside the current project when there is one.
      for(const [words,title,detail,path] of [["new testament","New Testament",/^Matthew 1$/,owner?"/projects/search-fixture/commentary/matthew/1":"/read/matthew/1"],...(owner?[]:[["Book of Mormon","Book of Mormon",/^1 Nephi 1$/,"/read/1-nephi/1"]])]){
        await type("All");await input.fill(words);const top=results.getByRole("option").first();await top.getByText(title,{exact:true}).waitFor();await top.getByText(detail).waitFor();
        if(process.env.SHOTS)await page.screenshot({path:`${process.env.SHOTS}/collection-${width}-${words.split(" ")[0].toLowerCase()}${owner?"-project":""}.png`});
        await input.press("Enter");await page.waitForURL(url=>url.pathname===path);
        await page.goto(base+(owner?"/projects/search-fixture/commentary/genesis/1":"/read/genesis/1"));
      }
      await type("Resources");await input.fill("map Jerusalem");const place=results.getByRole("option").filter({hasText:"Jerusalem"}).first();await place.waitFor();
      assert(await results.getByRole("group",{name:"Resources",exact:true}).isVisible());assert.equal(await results.getByRole("group",{name:"Verse",exact:true}).count(),0);
      assert(await results.getByRole("option").evaluateAll(nodes=>nodes.length<=4&&nodes.every(n=>n.getBoundingClientRect().height>=44)));
      if(width<768)await place.tap();else{await input.press("ArrowDown");await input.press("Enter");}
      await page.waitForURL(url=>url.pathname==="/research/maps-timelines"&&url.searchParams.has("place"));await page.getByRole("region",{name:"Selected place"}).getByRole("heading",{name:"Jerusalem"}).waitFor();
      await type("Resources");await input.fill("Fall of Samaria");await results.getByRole("option").filter({hasText:"Fall of Samaria"}).first().click();
      await page.waitForURL(url=>url.pathname==="/research/maps-timelines"&&url.hash==="#timeline-samaria");await page.getByRole("heading",{name:"Fall of Samaria"}).waitFor();
      await type("All");await input.fill("Jerusalem");await results.getByRole("group",{name:"Resources",exact:true}).waitFor();assert(await results.getByRole("option").count()<=4);
      await page.keyboard.press("Escape");await type("Resources");await input.fill("H7225");await results.getByRole("option").filter({hasText:"Strong’s H7225"}).click();await page.waitForURL(url=>url.pathname==="/search/concordance"&&url.searchParams.get("id")==="H7225");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await ctx.close();
      console.log(width,theme,"Resources filter, direct map/timeline/Strong’s, exact passage priority, All result limit PASS");
    }
    const publicCtx=await browser.newContext();
    const result=await publicCtx.request.post(base+"/api/search",{data:{q:"Jerusalem",type:"resource",project:"unauthorized-fixture"}});
    assert.equal(result.status(),200);assert.equal(result.headers()["cache-control"],"private, no-store");
    const hits=(await result.json()).results;assert(hits.length>0&&hits.every(x=>x.kind==="resource"&&!x.href.includes("projects/")));
    const invalid=await publicCtx.request.post(base+"/api/search",{data:{q:"Jerusalem",type:"resource",scripture:{corpus:"all",book:"",page:1}}});assert.equal(invalid.status(),400);
    await publicCtx.close();console.log("Public-only resource queries, unauthorized project ignored, invalid Scripture filter denied PASS");
  }else if(process.env.DRASHX_SCRIPTURE_SEARCH_ONLY==="1"){
    for(const [width,theme,owner] of [[320,"dark",false],[390,"light",true],[768,"dark",true],[1280,"light",true]]){
      const ctx=await browser.newContext({viewport:{width,height:820},hasTouch:width<768,isMobile:width<768,colorScheme:theme});
      await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      if(owner)await ctx.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
      const page=await ctx.newPage();page.setDefaultTimeout(17000);
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      const root=owner?"/projects/search-fixture/commentary":"/read";
      await page.goto(base+root+"/genesis/1");
      await page.locator('[data-reader-chapter][data-chapter="1"]').first().waitFor();
      const input=page.getByRole("combobox",{name:"Search DrashX"});
      const quick=page.getByRole("listbox",{name:"Search results"});
      await input.fill("Gen 1:1");// All shows four at most. A project fills them with its own article and commentary, so people are under Users, checked below.
      const last=owner?"Fixture commentary":"Sample Reader";await quick.getByRole("option").filter({hasText:last}).waitFor();
      const order=await quick.getByRole("option").allTextContents();assert.match(order[0],/1:1/);if(owner)for(const title of ["Fixture article","Fixture commentary","Related passages"])assert(order.some(row=>row.includes(title)),title);else assert.match(order.at(-1),/Sample Reader/);assert(order.length<=4);
      if(owner){assert.match(order[1],/Fixture article/);assert.match(order[2],/Fixture commentary/);}
      assert(await quick.getByRole("option").evaluateAll(nodes=>nodes.every(node=>node.getBoundingClientRect().height>=44)));
      await input.press("ArrowDown");await input.press("Enter");await page.waitForURL(url=>url.pathname===root+"/genesis/1"&&url.searchParams.get("v")==="1");
      await input.fill("mercy");
      await quick.getByRole("option").nth(3).waitFor();
      assert.equal(await quick.getByRole("option").count(),4);
      const shortcut=page.getByRole("button",{name:"See all Scripture results"});
      await shortcut.waitFor();
      if(width<768)await shortcut.tap();else await input.press("Enter");
      const dialog=page.getByRole("dialog",{name:"Search Scripture"});
      const list=dialog.getByLabel("Scripture text results"),links=list.getByRole("link");
      await links.nth(19).waitFor();
      const first=await links.first().getAttribute("href");
      assert(first.startsWith(root+"/"));
      assert.equal(await links.count(),20);
      assert(!page.url().includes("mercy"));
      assert(await page.evaluate(()=>![...Object.values(localStorage),...Object.values(sessionStorage)].some(value=>value.includes("mercy"))));
      await dialog.getByRole("status").filter({hasText:/\d+ results/}).first().waitFor();
      const next=dialog.getByRole("button",{name:"Next results page"});
      await next.click();
      await dialog.getByText(/^2 \/ /).waitFor();
      await links.nth(19).waitFor();
      assert.notEqual(await links.first().getAttribute("href"),first);
      assert.equal(await next.evaluate(el=>document.activeElement===el),true);
      if(width===1280){
        const previous=dialog.getByRole("button",{name:"Previous results page"});await previous.click();await links.nth(19).waitFor();assert.equal(await links.first().getAttribute("href"),first);
      }
      const collection=dialog.getByRole("combobox",{name:"Scripture collection"});
      await collection.click();
      await dialog.getByRole("listbox",{name:"Scripture collection"}).getByRole("option",{name:"New Testament"}).click();
      await links.first().waitFor();
      const filter=dialog.getByRole("combobox",{name:"Filter by book"});
      await filter.click();
      await dialog.getByRole("listbox",{name:"Filter by book"}).getByRole("option",{name:"Matthew",exact:true}).click();
      await links.first().waitFor();
      assert((await links.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("href")))).every(h=>h.includes("/matthew/")));
      const query=dialog.getByRole("searchbox",{name:"Scripture text"});
      if(width===1280){
        let fail=true;
        await page.route("**/api/search",route=>{const data=route.request().postDataJSON();if(fail&&data?.scripture){fail=false;return route.fulfill({status:503,body:"unavailable"});}return route.continue();});
        await query.fill("not-a-corpus-match-zzzz");await query.press("Enter");await dialog.getByText("Scripture search is temporarily unavailable.").waitFor();
        await dialog.getByRole("button",{name:"Try again"}).click();await dialog.getByText("No matching verses.",{exact:false}).waitFor();
        await page.unroute("**/api/search");
      }
      await query.fill("λόγος");await query.press("Enter");await links.first().waitFor();
      assert(await links.first().locator('[lang="grc"]').count());
      // Change the selected corpus and verify unpointed Hebrew direction.
      await collection.click();await dialog.getByRole("listbox",{name:"Scripture collection"}).getByRole("option",{name:"All books"}).click();
      await query.fill("בראשית");await query.press("Enter");await links.first().waitFor();
      const hebrew=links.first().locator('[lang="he"]').first();await hebrew.waitFor();
      assert.equal(await hebrew.evaluate(el=>getComputedStyle(el).direction),"rtl");
      assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const target=await links.first().getAttribute("href");
      if(width===1280){
        await page.evaluate(()=>{const form=document.createElement("form");form.id="synthetic-dirty-editor";form.dataset.dxAuthoringEditor="";form.dataset.dxAuthoringDirty="true";form.style.height="10px";document.body.append(form);});
        await links.first().click();const confirmation=page.getByRole("dialog",{name:"Leave this editor?"});await confirmation.getByRole("button",{name:"Cancel",exact:true}).click();await confirmation.waitFor({state:"hidden"});await dialog.waitFor();assert(page.url().includes("/genesis/1"));
        await page.evaluate(()=>document.querySelector("#synthetic-dirty-editor")?.remove());
      }
      await links.first().click();await page.waitForURL(url=>url.pathname===new URL(target,base).pathname&&url.search===new URL(target,base).search);
      await dialog.waitFor({state:"hidden"});
      await input.fill("mercy");await input.press("Enter");await dialog.waitFor();
      await page.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
      assert(await input.evaluate(el=>document.activeElement===el));
      const type=page.getByRole("button",{name:/Search type:/});
      async function selectType(name){await type.click();await page.getByRole("menu",{name:"Search type"}).getByRole("menuitemradio",{name,exact:true}).click();}
      await selectType("Users");await input.fill("sample");await quick.getByRole("option").getByText("Sample Reader",{exact:true}).waitFor();assert.equal(await quick.getByRole("option").count(),1);await input.press("Escape");
      if(owner){
        await selectType("Article");await input.fill("fixture");await quick.getByRole("option").getByText("Fixture article",{exact:true}).waitFor();assert.equal(await quick.getByRole("option").count(),1);await input.press("Escape");
        await selectType("Commentary");await input.fill("fixture");await quick.getByRole("option").getByText("Fixture commentary",{exact:true}).waitFor();assert.equal(await quick.getByRole("option").count(),1);await input.press("Escape");
      }
      const denied=await page.request.post(base+"/api/search",{data:{q:"mercy",type:"verse",project:"unknown-project",scripture:{corpus:"all",book:"",page:1}}});
      // Mock repository marks the owning actor a member; use a fresh guest for the denial check below.
      if(!owner)assert.equal(denied.status(),403);
      assert.deepEqual(errors,[]);
      await ctx.close();console.log(width,theme,"paged Scripture, filters, language, exact links, focus, no URL leak PASS");
    }
    const guest=await browser.newContext();
    const req=guest.request;
    const body={q:"mercy",type:"verse",project:"search-fixture",scripture:{corpus:"all",book:"",page:1}};
    const denied=await req.post(base+"/api/search",{data:body});assert.equal(denied.status(),403);assert.deepEqual((await denied.json()).results,[]);
    const response=await req.post(base+"/api/search",{data:{...body,project:undefined}});assert(response.ok());assert.equal(response.headers()["cache-control"],"private, no-store");assert.match(response.headers()["x-robots-tag"],/\bnoindex\b/);assert.equal((await response.json()).results.length,20);
    const invalid=await req.post(base+"/api/search",{data:{...body,project:undefined,scripture:{corpus:"nt",book:"genesis",page:1}}});assert.equal(invalid.status(),400);
    await guest.close();console.log("Anonymous cross-project denial, no-store, noindex, invalid filter rejection PASS");
  }else if(process.env.DRASHX_PARASHAH_ONLY==="1"){
    for(const width of process.env.DRASHX_TEST_WIDTH?[Number(process.env.DRASHX_TEST_WIDTH)]:[320,390,768,1280]){
      const context=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768});
      await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
      const owning=width!==320;
      if(owning)await context.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(14000);
      const errors=[];page.on("pageerror",e=>errors.push(e.message));
      const path=owning?"/projects/search-fixture/commentary/genesis/":"/read/genesis/";
      await page.goto(base+path+"1");
      try{await page.locator('[data-reader-chapter][data-chapter="1"]').first().waitFor({timeout:5000});}catch(e){console.log("START DIAGNOSTIC",page.url(),(await page.locator("body").innerText()).slice(0,600));throw e;}
      const search=page.getByRole("search",{name:"DrashX search"});
      const input=search.getByRole("combobox",{name:"Search DrashX"});
      await input.fill(width===320?"פרשת נֹחַ":"Noakh");
      const option=search.getByRole("option").filter({hasText:"Parshah · Noach"});
      await option.waitFor();
      if(width<768)await option.tap();else await input.press("Enter");
      await page.waitForURL(url=>url.pathname===path+"6"&&url.searchParams.get("v")==="9"&&(!owning||url.hash==="#verse-number-9"));
      await page.locator('[data-reader-chapter][data-chapter="6"] [id="Gen.6.9"]').first().waitFor();
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[]);
      if(width===1280){
        await input.fill("Genesis 1");await input.press("Enter");
        await page.waitForURL(url=>url.pathname===path+"1"&&!url.searchParams.has("v"));
      }
      console.log(width,"parshah alias, Enter/tap, exact opening verse and project/public route PASS");
      await context.close();
    }
  }else{
  for(const [width,theme,id,book,collection] of [
    [320,"dark",null,"Genesis","Hebrew Bible"],[390,"light",jewish,"Bereishit","Tanakh"],
    [768,"dark",christian,"Genesis","Old Testament"],[1280,"light",other,"Genesis","Hebrew Bible"],
  ]) {
    const ctx=await browser.newContext({viewport:{width,height:880},hasTouch:width<768,colorScheme:theme});
    if(id)await ctx.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);
    const page=await ctx.newPage();
    page.setDefaultTimeout(17000);
    const errors=[];page.on("pageerror",e=>errors.push(page.url()+": "+e.message));
    await page.goto(base);
    const search=page.getByRole("search",{name:"DrashX search"});
    const input=search.getByRole("combobox",{name:"Search DrashX"});
    const type=search.getByRole("button",{name:/^Search type:/});
    const typeMenu=search.getByRole("menu",{name:"Search type",exact:true});
    const pickSearchType=async name=>{
      if(width<768) await type.tap(); else await type.click();
      await typeMenu.waitFor();
      const option=typeMenu.getByRole("menuitemradio",{name,exact:true});
      if(width<768) await option.tap(); else await option.click();
      await typeMenu.waitFor({state:"hidden"});
      assert.equal(await type.getAttribute("aria-label"),"Search type: "+name);
      assert.equal((await type.textContent()).trim(),name==="All" ? "All" : "");
    };
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await page.goto(base+"/browse");
    if(id===jewish || id===christian) {
      const root=id===jewish?"Judaism":"Christianity";
      await page.getByRole("list",{name:root+" collections",exact:true}).waitFor();
      await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"All religions",exact:true}).click();
    }
    await page.getByRole("list",{name:"Religions",exact:true}).getByRole("link",{name:"Judaism",exact:true}).click();
    await page.getByRole("link",{name:"Tanakh",exact:true}).last().click();
    await page.getByRole("link",{name:"Torah",exact:true}).last().click();
    await page.getByRole("link",{name:"Bereishit",exact:true}).click();
    const bereishit=page.getByRole("list",{name:"Chapters"}).getByRole("link",{name:"Bereishit chapter 2",exact:true});
    const bookTarget=await bereishit.getAttribute("href");
    assert.equal(bookTarget,"/read/genesis/2");
    const oldMeta=await page.locator('link[rel="canonical"]').getAttribute("href");
    assert.match(oldMeta,/\/browse\/tanakh\/torah\/genesis$/);
    await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"Christianity",exact:true}).click();
    await page.getByRole("link",{name:"Old Testament",exact:true}).last().click();
    await page.getByRole("link",{name:"Genesis",exact:true}).click();
    assert.equal(await page.getByRole("link",{name:"Genesis chapter 2",exact:true}).getAttribute("href"),bookTarget);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),oldMeta);
    assert(await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"All religions"}).evaluate(link=>link.getBoundingClientRect().height>=44));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

    assert.equal(await search.count(),1);
    assert(await type.evaluate(el=>el.offsetWidth>=44 && el.offsetHeight>=44));
    await type.focus();
    await type.press("ArrowDown");
    await typeMenu.waitFor();
    const choices=typeMenu.getByRole("menuitemradio");
    assert.deepEqual(await choices.allTextContents(),["All","Verse","Article","Commentary","Resources","Users"]);
    assert(await choices.evaluateAll(rows=>rows.every((row,index)=>row.getBoundingClientRect().height>=44 && (index===0 || row.querySelector("svg")))));
    assert(await typeMenu.evaluate(el=>parseFloat(getComputedStyle(el).borderRadius)>=12));
    if(process.env.DRASHX_SEARCH_SHOTS && (width===390 || width===768)) await page.screenshot({path:process.env.DRASHX_SEARCH_SHOTS+"/search-type-"+width+".png"});
    assert.equal(await choices.nth(0).getAttribute("aria-checked"),"true");
    assert(await choices.nth(0).evaluate(el=>el===document.activeElement));
    await page.keyboard.press("ArrowDown");
    assert(await choices.nth(1).evaluate(el=>el===document.activeElement));
    await page.keyboard.press("Enter");
    await typeMenu.waitFor({state:"hidden"});
    assert.equal(await type.getAttribute("aria-label"),"Search type: Verse");
    assert.equal((await type.textContent()).trim(),"");
    await type.press("ArrowUp");
    await typeMenu.waitFor();
    assert.equal(await choices.nth(1).getAttribute("aria-checked"),"true");
    await page.keyboard.press("Escape");
    await typeMenu.waitFor({state:"hidden"});
    assert(await type.evaluate(el=>el===document.activeElement));
    await pickSearchType("All");
    const spacing=await input.evaluate(el=>{
      const icon=el.previousElementSibling.getBoundingClientRect();
      const selector=el.previousElementSibling.previousElementSibling.getBoundingClientRect();
      return { iconVisible:icon.width>0, fromSelector:icon.left-selector.right, toText:el.getBoundingClientRect().left-icon.right, padding:parseFloat(getComputedStyle(el).paddingInlineStart) };
    });
    if(width<360) assert(!spacing.iconVisible && spacing.padding>=8,JSON.stringify(spacing));
    else assert(spacing.iconVisible && spacing.fromSelector>=8 && spacing.toText>=6,JSON.stringify(spacing));
    assert.equal(await search.getByRole("button",{name:"Browse books and chapters"}).count(),0);
    const start=id===jewish?"/projects/search-fixture/commentary":"/read";
    await page.goto(base+start+"/genesis/1");
    await page.getByText("Current passage: "+book+" 1",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    const chapter=page.locator("[data-reader-chapter][data-chapter='1']");
    await chapter.getByRole("heading",{name:book+" 1",exact:true}).waitFor();
    await chapter.getByText(collection,{exact:true}).waitFor();
    const sticky=page.locator("[data-reader-sticky-header]");
    assert.equal(await sticky.getByRole("button",{name:"Reader options",exact:true}).count(),1);
    await sticky.getByRole("button",{name:"Reader options",exact:true}).click();
    await page.getByRole("dialog",{name:"Reader options"}).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog",{name:"Reader options"}).waitFor({state:"hidden"});
    if(width<768) {
      const read=page.getByRole("navigation",{name:"Mobile navigation"}).getByRole("button",{name:"Read",exact:true});
      await read.tap();
      const picker=page.getByRole("dialog");
      if(id===jewish) {
        await picker.getByRole("heading",{name:"Judaism",exact:true}).waitFor();
        await picker.getByRole("button",{name:"Go up one level",exact:true}).tap();
        await picker.getByRole("heading",{name:"All religions",exact:true}).waitFor();
        await picker.getByRole("button",{name:"Christianity",exact:true}).tap();
        await picker.getByRole("button",{name:"Old Testament",exact:true}).tap();
        await picker.getByRole("button",{name:"Genesis",exact:true}).tap();
      } else {
        await picker.getByRole("button",{name:"Judaism",exact:true}).tap();
        await picker.getByRole("button",{name:"Tanakh",exact:true}).tap();
        await picker.getByRole("button",{name:"Torah",exact:true}).tap();
        await picker.getByRole("button",{name:"Bereishit",exact:true}).tap();
      }
      await page.getByRole("dialog").getByRole("button",{name:"Chapter 2",exact:true}).tap();
    } else await page.goto(base+start+"/genesis/2");
    await page.waitForURL("**/genesis/2");
    await page.getByText("Current passage: "+book+" 2",{exact:true}).waitFor({state:"attached"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    assert.equal(await page.locator("[data-reader-chapter][data-chapter='2']").getByText(collection,{exact:true}).count(),0);
    await input.fill("Gen 1:1");
    const options=search.getByRole("listbox",{name:"Search results"}).getByRole("option");
    await options.filter({hasText:"Sample Reader"}).waitFor();
    const shown=await options.allTextContents();
    assert.match(shown[0],new RegExp(book+" 1:1"));
    assert.match(shown.at(-1),/Sample Reader/);
    assert(shown.length<=4);
    assert(await options.evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height>=44)));
    if(id===jewish){
      assert.match(shown[1],/Fixture article/);
      assert.match(shown[2],/Fixture commentary/);
      if(process.env.DRASHX_SEARCH_SHOTS)await page.screenshot({path:process.env.DRASHX_SEARCH_SHOTS+"/typed-search-phone.png"});
    }
    const bounds=await input.evaluate(el=>({x:el.getBoundingClientRect().x,width:el.getBoundingClientRect().width,font:parseFloat(getComputedStyle(el).fontSize)}));
    assert(bounds.width>=100&& (width>=768||bounds.font>=16),JSON.stringify(bounds));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await input.press("ArrowDown");
    await input.press("Enter");
    await page.waitForURL(/genesis\/1\?v=1/);
    await pickSearchType("Verse");
    await input.fill("mercy");
    await options.nth(3).waitFor();
    assert.equal(await options.count(),4);
    await input.fill("not-a-corpus-match-zzzz");
    await search.getByRole("status").filter({hasText:"No matches found."}).waitFor();
    await input.press("Escape");
    if (id===jewish){
      await pickSearchType("Article");
      await input.fill("fixture");
      await options.getByText("Fixture article",{exact:true}).click();
      await page.waitForURL("**/introductions/18");
      await page.getByText("Fixture article",{exact:true}).waitFor();
      await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
      await pickSearchType("Commentary");
      await input.fill("fixture");
      await options.getByText("Fixture commentary",{exact:true}).click();
      await page.waitForURL(/commentary=22#commentary-22/);
      const commentary = page.getByRole("dialog",{name:"Commentary"});
      await commentary.getByText("Fixture commentary",{exact:true}).waitFor();
      await commentary.getByRole("button",{name:"Close commentary"}).click();
      await commentary.waitFor({state:"hidden"});
    }
    await pickSearchType("Users");
    await input.fill("sample");
    await options.getByText("Sample Reader",{exact:true}).waitFor();
    assert.equal(await options.count(),1);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log(width+"px "+theme+": one search, live passage, typed ranking, naming, reader controls and keyboard/touch verified.");
  }
  // Run the exact reported sequence without first highlighting a suggestion.
  const mobile=await browser.newContext({viewport:{width:390,height:830},hasTouch:true,isMobile:true});
  await mobile.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
  const phone=await mobile.newPage();
  phone.setDefaultTimeout(15000);
  await phone.goto(base+"/projects/search-fixture/commentary/genesis/1");
  const query=phone.getByRole("combobox",{name:"Search DrashX"});
  await query.fill("Matthew 1");
  await query.press("Enter");
  await phone.waitForURL("**/projects/search-fixture/commentary/matthew/1");
  await phone.getByText("Current passage: Matthew 1",{exact:true}).waitFor({state:"attached"});
    await phone.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
  const root=phone.locator("[data-reader-key='matthew:1']");
  await root.waitFor();
  const verse=root.getByRole("button",{name:"Open commentary for Matthew 1:1",exact:true});
  await verse.scrollIntoViewIfNeeded();
  await verse.tap();
  const sheet=phone.getByRole("dialog",{name:"Commentary",exact:true});
  await sheet.getByRole("button",{name:"Add commentary",exact:true}).click();
  await sheet.getByRole("textbox",{name:"Commentary",exact:true}).fill("A synthetic reader note");
  await sheet.getByRole("button",{name:"Save commentary",exact:true}).click();
  await sheet.getByText("A synthetic reader note",{exact:true}).waitFor();
  // Model a viewport change/scroll event while leaving the mobile keyboard and sheet.
  await phone.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  await sheet.getByRole("button",{name:"Close commentary",exact:true}).click();
  await sheet.waitFor({state:"hidden"});
  await phone.waitForFunction(()=>!document.querySelector("[data-studio-sheet-active]"));
  await phone.getByText("Current passage: Matthew 1",{exact:true}).waitFor({state:"attached"});
    await phone.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
  assert.equal(new URL(phone.url()).pathname,"/projects/search-fixture/commentary/matthew/1");
  assert.equal(await phone.locator("[data-reader-chapter][data-slug='2-chronicles']").count(),0);
  assert.equal(savedMatt.length,1);
  await verse.tap();
  await sheet.waitFor();
  await phone.keyboard.press("Escape");
  await sheet.waitFor({state:"hidden"});
  await phone.waitForFunction(()=>!document.querySelector("[data-studio-sheet-active]"));
  assert.equal(new URL(phone.url()).pathname,"/projects/search-fixture/commentary/matthew/1");
  await query.fill("Genesis 1");
  await query.evaluate(input=>input.form.requestSubmit());
  await phone.waitForURL("**/projects/search-fixture/commentary/genesis/1");
  await mobile.close();
  console.log("Mobile Enter opened Matthew, and saving/closing commentary kept it on Matthew.");

  for (const width of [320, 390, 480, 600, 1280]) {
    const touch = width < 768;
    const page = await browser.newPage({ viewport: { width, height: 830 }, hasTouch: touch, isMobile: touch,
      colorScheme: width === 390 || width === 600 ? "dark" : "light", reducedMotion: "reduce" });
    await page.goto(base + "/read/2-chronicles/36");
    const verse = page.locator("[data-reader-key='2-chronicles:36']").getByRole("button", { name: /^Open commentary for .* 36:2$/ });
    if (touch) await verse.tap(); else await verse.click();
    const panel = touch ? page.getByRole("dialog", { name: "Commentary", exact: true })
      : page.getByRole("complementary", { name: "Commentary panel", exact: true });
    await panel.waitFor();
    const shape = await panel.evaluate(el => {
      const style = getComputedStyle(el), box = el.getBoundingClientRect();
      return { radii: [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius],
        x: box.x, width: box.width, height: box.height, viewportWidth: window.innerWidth, viewportHeight: window.innerHeight };
    });
    if (width <= 480) {
      assert.deepEqual(shape.radii, ["0px", "0px", "0px", "0px"]);
      assert.equal(shape.x, 0);
      assert.equal(shape.width, shape.viewportWidth);
      assert.equal(shape.height, shape.viewportHeight);
    } else {
      assert.ok(parseFloat(shape.radii[0]) > 0 && parseFloat(shape.radii[3]) > 0);
      if (touch) assert.ok(shape.x > 0 && shape.width < shape.viewportWidth);
    }
    if (touch) {
      await panel.getByRole("button", { name: "Close commentary" }).tap();
      await panel.waitFor({ state: "hidden" });
    }
    await page.close();
  }
  console.log("Commentary is square and edge-to-edge at 320, 390 and 480px, with rounded inset surfaces at 600 and 1280px.");

  const boundaries=await browser.newPage({viewport:{width:390,height:820},hasTouch:true});
  await boundaries.goto(base+"/read/matthew/1");
  const matt=boundaries.locator("[data-reader-key='matthew:1']");
  await matt.waitFor();
  assert.equal(await matt.locator("a[rel=prev]").count(),0);
  assert.equal(await matt.locator("a[rel=next]").getAttribute("href"),"/read/matthew/2");
  assert.equal(await boundaries.locator("[data-reader-chapter][data-slug='2-chronicles']").count(),0);
  await boundaries.goto(base+"/read/2-chronicles/36");
  const chron=boundaries.locator("[data-reader-key='2-chronicles:36']");
  await chron.waitFor();
  assert.equal(await chron.locator("a[rel=next]").count(),0);
  await boundaries.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  assert.equal(await boundaries.locator("[data-reader-chapter][data-slug='matthew']").count(),0);
  await boundaries.close();
  console.log("Both directions stop at the collection boundary without blocking chapter navigation.");

  const scrollPage=await browser.newPage({viewport:{width:390,height:790},hasTouch:true});
  await scrollPage.goto(base+"/read/genesis/1");
  await scrollPage.locator("[data-reader-chapter][data-chapter='1']").waitFor();
  await scrollPage.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const nextChapter=scrollPage.locator("[data-reader-chapter][data-chapter='2']");
  await nextChapter.waitFor();
  await nextChapter.evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-66));
  await scrollPage.getByText("Current passage: Genesis 2",{exact:true}).waitFor({state:"attached"});
    await scrollPage.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
  await scrollPage.close();
  console.log("The bar follows a real scroll into the next chapter.");
  }
} finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
