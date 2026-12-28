import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const articlePickerOnly=process.argv.includes("--article-picker");
const languageLayoutOnly=process.argv.includes("--language-layout");
const styledMenuOnly=process.argv.includes("--styled-menu");
const allExportMenusOnly=process.argv.includes("--all-export-menus");
const editorMenuOnly=process.argv.includes("--editor-menu");
const accounts={
  "10000000-0000-4000-8000-000000000001":"Judaism",
  "10000000-0000-4000-8000-000000000002":"Christianity",
  "10000000-0000-4000-8000-000000000003":"Islam",
};
const [jewish,christian]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
let numbering;
let needsDetails=false;
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const profileSchemaDefaults=()=>({show_bio_public:false,show_status_public:false,
  show_primary_language_public:false,show_interests_public:false,show_author_website_public:false,
  show_organization_name_public:false,show_organization_website_public:false,show_photo_public:false,
  show_followers_public:false,show_following_public:false,bookstore_url:"",show_bookstore_public:false,
  avatar_look:null});
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:needsDetails?null:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "my_username_status": return send(accounts[id]?{handle:"fixture-author",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"}:null);
    case "public_profile_drafts": return send(accounts[id]?[{...profileSchemaDefaults(),public_name:"Fixture Author",handle:null,bio:"",status:"",religion:accounts[id],show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:false,publication_consent_at:null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:"2026-01-01T00:00:00Z"}]:[]);
    case "project_credit_candidates": return send({enabled:false});
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized?[project]:[]);
    case "project_verse_numbering": {
      if (req.method==="POST") {
        if(role!=="owner") return send({code:"42501"},403);
        const chunks=[];
        for await(const chunk of req) chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));
        assert.equal(row.project_id,10);
        assert(["hebrew","english"].includes(row.numbering));
        numbering=row.numbering;
        return send([{project_id:10}]);
      }
      return send(authorized && numbering ? [{project_id:10,numbering}] : []);
    }
    case "books": return send([{id:1,work_id:1,slug:"joel",title:"Joel",osis_code:"Joel",sort_order:29,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[1,2,3,4].map(number=>({number}))}]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send([1,2,3,4].filter(number=>number>=low&&number<=high).map(number=>({id:number,number})));
    }
    case "verses": return send(Array.from({length:[0,20,27,5,21][n]??1},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`Joel.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:n===3&&i===0?"SPIRIT BOUNDARY TEXT":("Sample verse text "+(i+1)),translation_id:1}]})));
    case "work_base_translations": return send([{work_id:1,translation_id:1}]);
    case "translations": return send([{id:1,slug:"jps-1917",title:"JPS 1917"}]);
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0},
      ...(articlePickerOnly?[{id:19,scope:"project",book_id:null,section_id:null,chapter_id:null,project_id:10,title:"Second article",body:"Article with link.",body_doc:{type:"doc",content:[{type:"paragraph",content:[{type:"articleReference",attrs:{articleId:18,label:"Fixture article"}}]}]},position:1}]:[])]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send({public_name:"Fixture Author",handle:"fixture-author",bio:"Synthetic author biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"Judaism",denomination:"",project_titles:[],interests:[],primary_language:"en"});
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
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4572",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});



let browser;
try{
 const selectMenu=async(page,scope,name,option,value)=>{
  const combo=scope.getByRole("combobox",{name,exact:true});
  if(await combo.evaluate(el=>el.tagName==="SELECT"))await combo.selectOption(value);
  else{await combo.click();await page.getByRole("listbox",{name,exact:true}).getByRole("option",{name:option,exact:true}).click();}
 };
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 if(process.argv.includes("--export-errors")){
  for(const width of [390,768,1280]){
   const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme:width===1280?"dark":"light"});
   await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   const p=await c.newPage();p.setDefaultTimeout(12000);
   let retry=false;const calls=[];
   await p.route("**/projects/search-fixture/export/pdf",async route=>{
    if(route.request().method()!=="POST")return route.continue();
    const {intent}=route.request().postDataJSON();calls.push(intent);
    await route.fulfill({status:retry?200:422,json:retry?{}:{error:intent==="save"?"Fixture unable to save defaults.":"Fixture unable to build preview."}});
   });
   await p.goto(base+"/projects/search-fixture/export");
   const save=p.getByRole("button",{name:"Save defaults",exact:true}),preview=p.getByRole("button",{name:"Build preview",exact:true});
   await preview.click();
   const failedPreview=p.getByRole("alert").getByText("Fixture unable to build preview.",{exact:true});
   await failedPreview.waitFor();assert.equal(await failedPreview.count(),1);assert.equal(await p.locator("[data-action-toast]").count(),0);
   await save.click();
   const failedSave=p.getByRole("alert").getByText("Fixture unable to save defaults.",{exact:true});
   await failedSave.waitFor();assert.equal(await failedSave.count(),1);assert.equal(await failedPreview.count(),0);assert.equal(await p.locator("[data-action-toast]").count(),0);
   retry=true;await save.click();
   await p.locator('[data-action-toast][role="status"]').getByText("Project defaults saved.",{exact:true}).waitFor();
   assert.equal(await failedSave.count(),0);assert.deepEqual(calls,["preview","save","save"]);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log(width,"preview/save errors announced once, successful retry clears stale error PASS");
   await c.close();
  }
 }else if(editorMenuOnly){
  numbering="english";
  for(const width of [390,1280]){
    const c=await browser.newContext({viewport:{width,height:760},isMobile:width<768,hasTouch:width<768});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(12000);
    await p.goto(base+"/projects/search-fixture/commentary/joel/3");
    await p.getByRole("button",{name:/Open commentary for/}).first().click();
    await p.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true}).first().click();
    const region=p.getByRole("region",{name:"Add commentary editor",exact:true});
    await region.getByRole("button",{name:"Editor options",exact:true}).click();
    await selectMenu(p,region,"Type","Callout","callout");
    const ending=region.getByRole("combobox",{name:"Ending verse"});await ending.click();
    const list=p.getByRole("listbox",{name:"Ending verse"});const option=list.getByRole("option").nth(2);await option.click();
    const data=await region.locator("form").evaluate(form=>Object.fromEntries(new FormData(form)));
    assert.equal(data.style,"callout");assert.notEqual(data.end,"");
    assert.equal(await region.getByRole("textbox",{name:"Title"}).getAttribute("required"),"");
    await region.getByRole("button",{name:"Editor options",exact:true}).click();await region.getByRole("button",{name:"Editor options",exact:true}).click();
    assert.equal(await region.locator('select[name="end"]').inputValue(),data.end);
    await region.getByRole("button",{name:"Cancel",exact:true}).click();await region.waitFor({state:"hidden"});
    console.log(width,"styled Type and ending verse menus, form values and expansion retain state PASS");await c.close();
  }
 } else if(allExportMenusOnly){
  for(const width of [320,390,1280]){
    const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(12000);
    await p.goto(base+"/projects/search-fixture/export");
    const change=(name,label,value)=>selectMenu(p,p,name,label,value);
    await change("Book names","Christian · Old Testament","christian");
    await change("Export range","Chapter range","chapters");
    await change("Book","Joel","1");
    await p.getByLabel("First chapter",{exact:true}).fill("1");await p.getByLabel("Last chapter",{exact:true}).fill("2");
    await p.getByText("Text settings",{exact:true}).click();
    await change("Verse numbering","Standard English Bible numbering","english");
    await change("Article placement","Separate pages","separate");
    await p.getByText("Book Layout",{exact:true}).click();
    await p.getByRole("combobox",{name:"Trim size"}).click();
    const trims=p.getByRole("listbox",{name:"Trim size"});const chosenTrim=await trims.getByRole("option").first().innerText();await trims.getByRole("option").first().click();
    assert.match(await p.getByRole("combobox",{name:"Trim size"}).innerText(),new RegExp(chosenTrim));
    await change("No-bleed margins","Minimal","minimal");
    await change("Commentary columns","One","1");await change("Footnote columns","Two","2");
    await p.getByText("Credits",{exact:true}).click();
    await p.getByRole("button",{name:"Add Credit",exact:true}).click();
    const list=p.getByRole("list",{name:"Credits in print order"});
    const last=list.locator("li").last();await last.getByRole("textbox",{name:"Name",exact:true}).fill("Sample editor");
    const role=last.getByRole("combobox",{name:/Credit .* role/});
    await role.fill("Researcher");await role.press("Enter");
    // A fresh fixture may include a legacy blank credit; remove only incomplete rows.
    for(const row of await list.locator("li").all())if(!(await row.getByRole("textbox",{name:"Name",exact:true}).inputValue()))await row.getByRole("button",{name:/Remove credit/}).click();
    let options;await p.route("**/export/pdf",async r=>{options=r.request().postDataJSON().options;await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({pageCount:1})});});
    await Promise.all([p.waitForResponse(r=>r.url().endsWith("/export/pdf")),p.getByRole("button",{name:"Build preview",exact:true}).click()]);
    assert.equal(options.range,"chapters");assert.equal(options.book,1);assert.equal(options.start,1);assert.equal(options.end,2);
    assert.equal(options.bookNaming,"christian");assert.equal(options.numbering,"english");assert.equal(options.articlePlacement,"separate");
    assert.equal(options.trim,0);assert.equal(options.margins,"minimal");assert.equal(options.commentaryColumns,1);assert.equal(options.footnoteColumns,2);
    assert(options.credits.some(x=>x.name==="Sample editor"&&x.role==="other"&&x.customRole==="Researcher"));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log(width,"all export dropdown choices and exact preview request PASS");await c.close();
  }
 } else if(styledMenuOnly){
  for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"],[1280,"dark"]]){
    const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(10000);
    await p.goto(base+"/projects/search-fixture/export");
    const picker=p.getByRole("region",{name:"Book picker"}), control=picker.getByRole("combobox",{name:"Filter available books",exact:true});
    await control.waitFor();
    const menu=p.getByRole("listbox",{name:"Filter available books",exact:true});
    if(width<768)await control.tap();else await control.click();await menu.waitFor();
    const design=await menu.evaluate(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {radius:parseFloat(s.borderRadius),left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewport:innerHeight,width:innerWidth};});
    assert(design.radius>=8&&design.left>=0&&design.right<=design.width+1&&design.top>=0&&design.bottom<=design.viewport+1,JSON.stringify(design));
    assert.equal(await menu.getByRole("option",{name:"Edited",exact:true}).getAttribute("aria-selected"),"true");
    if(width<768)await menu.getByRole("option",{name:"Translated",exact:true}).tap();else await menu.getByRole("option",{name:"Translated",exact:true}).click();assert.match(await control.innerText(),/Translated/);
    await control.focus();await control.press("ArrowDown");await control.press("c");assert.equal(await menu.getByRole("option",{name:"Commentary",exact:true}).getAttribute("data-active"),"true");await control.press("Escape");assert.equal(await control.getAttribute("aria-expanded"),"false");assert.match(await control.innerText(),/Translated/);
    await control.press("Home");await control.press("End");await control.press("Enter");assert.match(await control.innerText(),/All/);
    await control.click();await picker.getByRole("searchbox",{name:"Find a book"}).click();assert.equal(await control.getAttribute("aria-expanded"),"false");
    await p.evaluate(()=>document.documentElement.dir="rtl");await control.click();assert.equal(await menu.getAttribute("dir"),"rtl");await control.press("Escape");await p.evaluate(()=>document.documentElement.removeAttribute("dir"));
    await p.getByText("Articles to export",{exact:false}).first().click();
    const articles=p.getByRole("region",{name:"Article picker"});
    await selectMenu(p,articles,"Filter available articles","Referenced","referenced");
    assert.match(await articles.getByRole("combobox",{name:"Filter available articles"}).innerText(),/Referenced/);
    const selected=p.getByRole("region",{name:"Selected articles"});
    await selectMenu(p,selected,"Filter selected articles","Not referenced","not-referenced");
    assert.match(await selected.getByRole("combobox",{name:"Filter selected articles"}).innerText(),/Not referenced/);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log(width,colorScheme,"Material rounded menus, selected state, touch, keyboard, typeahead and RTL PASS");await c.close();
  }
  const c=await browser.newContext({viewport:{width:390,height:860},forcedColors:"active"});
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();await p.goto(base+"/projects/search-fixture/export");
  const native=p.getByRole("combobox",{name:"Filter available books",exact:true});assert.equal(await native.evaluate(e=>e.tagName),"SELECT");await native.selectOption("all");assert.equal(await native.inputValue(),"all");await c.close();console.log("Forced colors native select fallback PASS");
 } else if(languageLayoutOnly){
  for(const width of [320,390,1280]){
    const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(12000);
    await p.goto(base+"/projects/search-fixture/export");await p.getByText("Book Layout",{exact:true}).click();
    const placement=p.getByRole("group",{name:"Language placement",exact:true});
    const scripture=p.getByRole("group",{name:"Scripture text",exact:true});
    const preview=p.getByRole("figure",{name:"Book layout preview"});
    await placement.waitFor();await scripture.waitFor();
    assert.equal(await placement.locator("select").count(),0);
    assert.equal(await scripture.locator("select").count(),0);
    assert(await placement.evaluate(e=>Boolean(e.compareDocumentPosition(document.querySelector('figure[aria-labelledby]'))&Node.DOCUMENT_POSITION_PRECEDING)));
    const select=async(group,label,visible)=>{const radio=group.getByRole("radio",{name:label,exact:true});if(width>=768){await radio.focus();await radio.press("Space");}else await group.locator("label").filter({hasText:visible}).click();assert(await radio.isChecked());};
    const placements=[["Side by side on each page","Side by side","Original and translation side by side on each page."],["Original on left page · English on right","Original left","Original on the left page; translation on the right."],["English on left page · Original on right","Translation left","Translation on the left page; original on the right."]];
    for(const [label,short,description] of placements){
      await select(placement,label,short);await preview.getByText(description,{exact:true}).waitFor();
    }
    await select(scripture,"Original language only","Original");await placement.waitFor({state:"detached"});await preview.getByText("Original language, no translation.",{exact:true}).waitFor();
    await select(scripture,"English translation and footnotes only","Translation");await placement.waitFor({state:"detached"});await preview.getByText("Translation, no original language.",{exact:true}).waitFor();
    await select(scripture,"No scripture text (commentary only)","No scripture");await preview.getByText("Scripture text is turned off.",{exact:true}).waitFor();
    await select(scripture,"Original language and English translation","Both");await placement.waitFor();
    assert(await placement.getByRole("radio",{name:"English on left page · Original on right",exact:true}).isChecked());
    await preview.getByText("Translation on the left page; original on the right.",{exact:true}).waitFor();
    let options;
    await p.route("**/export/pdf",async r=>{options=r.request().postDataJSON().options;await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({pageCount:1})});});
    await Promise.all([p.waitForResponse(r=>r.url().endsWith("/export/pdf")),p.getByRole("button",{name:"Build preview",exact:true}).click()]);
    assert.equal(options.original,true);assert.equal(options.translation,true);assert.equal(options.verseLayout,"translation-left");assert.equal(options.verseColumns,1);
    await select(placement,"Stacked on each page","Stacked");await preview.getByText("Original above the translation on each page.",{exact:true}).waitFor();
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log(width,"language controls, conditional placement, all modes and exact preview options PASS");await c.close();
  }
 } else if(articlePickerOnly){
  for(const width of [390,1280]){
    const c=await browser.newContext({viewport:{width,height:900},isMobile:width<768,hasTouch:width<768});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(12000);
    await p.goto(base+"/projects/search-fixture/export");
    await p.getByText("Articles to export",{exact:false}).first().click();
    const picker=p.getByRole("region",{name:"Article picker"}), selected=p.getByRole("region",{name:"Selected articles"});
    await picker.getByText("All articles are selected.").waitFor();
    assert.equal(await picker.locator("li").count(),0);assert.equal(await selected.locator("li").count(),2);
    const remove=title=>selected.getByRole("button",{name:`Remove ${title} from export`,exact:true});
    await remove("Fixture article").click();
    const warning=p.getByRole("dialog",{name:"Leave this article out?"});
    await warning.getByText(/referenced elsewhere/).waitFor();
    await warning.getByRole("button",{name:"Cancel"}).click();
    assert.equal(await selected.locator("li").count(),2);assert.equal(await picker.locator("li").count(),0);
    await remove("Fixture article").click();await warning.getByRole("button",{name:"Leave out"}).click();
    const add=title=>picker.getByRole("button",{name:new RegExp("Add "+title+",")});
    await add("Fixture article").waitFor();assert.equal(await remove("Fixture article").count(),0);
    await selectMenu(p,picker,"Filter available articles","Not referenced","not-referenced");
    assert.equal(await picker.locator("li").count(),0);
    await selectMenu(p,picker,"Filter available articles","Referenced","referenced");
    await add("Fixture article").click();
    await picker.getByText("All articles are selected.").waitFor();assert.equal(await selected.locator("li").count(),2);
    await selectMenu(p,selected,"Filter selected articles","Not referenced","not-referenced");
    assert.equal(await selected.locator("li").count(),1);
    await remove("Second article").click();
    await selectMenu(p,picker,"Filter available articles","All","all");
    await add("Second article").waitFor();
    assert.equal(await remove("Second article").count(),0);
    await selectMenu(p,selected,"Filter selected articles","All","all");
    let options;
    await p.route("**/export/pdf",async r=>{options=r.request().postDataJSON().options;await r.fulfill({status:200,contentType:"application/json",body:JSON.stringify({pageCount:1})});});
    await p.getByRole("button",{name:"Build preview",exact:true}).click();
    await p.waitForFunction(()=>!document.querySelector('button[aria-busy=true]'));
    assert.deepEqual(options.excludedArticles,["article:19"]);
    await selected.getByRole("button",{name:"Clear all"}).click();await p.getByRole("dialog",{name:"Leave this article out?"}).getByRole("button",{name:"Leave out"}).click();
    assert.equal(await picker.locator("li").count(),2);assert.equal(await selected.locator("li").count(),0);
    await selected.getByRole("button",{name:"Select all"}).click();
    assert.equal(await picker.locator("li").count(),0);assert.equal(await selected.locator("li").count(),2);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log(width,"mutually exclusive article pickers, filters, reference warning and preview request PASS");
    await c.close();
  }
 } else for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"],[1280,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(10000);
  // The shared menu is the control people see; its native select shows only in forced colors.
  const inspect=async(name,labels)=>{
   assert.equal(await p.locator("main select:visible").count(),0,name+" shows only shared menus");
   for(const dir of ["ltr","rtl"]){
    await p.evaluate(dir=>{document.documentElement.dir=dir;},dir);
    for(const label of labels){const box=await p.getByRole("combobox",{name:label,exact:true}).boundingBox();assert(box&&box.height>=44&&box.x>=-1&&box.x+box.width<=width+1,name+" "+dir+" "+label+" "+JSON.stringify(box));}
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+" "+dir+" no overflow");
   }
   await p.evaluate(()=>document.documentElement.removeAttribute("dir"));
   console.log(width,colorScheme,name,labels.length,"menus PASS");
  };
  await p.goto(base+"/profile");await p.getByRole("heading",{name:"Profile",exact:true}).waitFor();
  // Only one profile section is open at a time.
  await p.getByText("More profile details",{exact:true}).click();
  const language=p.getByRole("combobox",{name:"Primary language",exact:true}),languageValue=p.locator('select[name="primary_language"]');
  await language.click();await p.getByRole("listbox",{name:"Primary language"}).getByRole("option",{name:"English",exact:true}).click();assert.equal(await languageValue.inputValue(),"en");
  if(width>=768){await language.focus();await p.keyboard.press("ArrowDown");await p.keyboard.press("ArrowDown");await p.keyboard.press("Enter");assert.notEqual(await languageValue.inputValue(),"en","keyboard selection");}
  await inspect("profile details",["Primary language"]);
  await p.getByText("Religion and project visibility",{exact:true}).click();assert.equal(await language.isVisible(),false);
  await inspect("religion",["Religion","Denomination or tradition"]);
  await p.goto(base+"/projects/search-fixture/export");await p.getByRole("heading",{name:"Export",exact:true}).waitFor();
  const bookFilter=p.getByRole("combobox",{name:"Filter available books",exact:true});await selectMenu(p,p,"Filter available books","Commentary","commentary");assert.match(await bookFilter.innerText(),/Commentary/);await selectMenu(p,p,"Filter available books","All","all");
  assert.equal(await p.getByRole("combobox",{name:"Export range"}).count(),1);
  await p.getByText("Articles to export",{exact:false}).first().click();
  assert.equal(await p.getByRole("combobox",{name:"Filter available articles"}).count(),1);
  await p.getByText("Text settings",{exact:true}).click();assert.equal(await p.getByRole("combobox",{name:"Verse numbering"}).count(),1);
  await p.getByText("Book Layout",{exact:true}).click();assert.equal(await p.getByRole("combobox",{name:"Trim size"}).count(),1);
  await p.getByText("Credits",{exact:true}).click();await p.getByRole("button",{name:"Add Credit",exact:true}).click();const firstRole=p.getByRole("list",{name:"Credits in print order"}).getByRole("combobox",{name:/Credit .* role/}).first();await firstRole.click();await p.getByRole("listbox",{name:/Credit .* role/}).getByRole("option",{name:"Contributor",exact:true}).click();
  await p.goto(base+"/projects/search-fixture/commentary/joel/3");await p.getByRole("button",{name:/Open commentary for/}).first().click();
  await p.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true}).first().click();
  const advanced=p.getByRole("button",{name:"Editor options",exact:true}).filter({visible:true});if(await advanced.count()){await advanced.click();await selectMenu(p,p,"Type","Callout","callout");assert.equal(await p.locator('select[name="style"]').inputValue(),"callout");}
  await c.close();
 }
 if(!articlePickerOnly&&!languageLayoutOnly&&!styledMenuOnly&&!allExportMenusOnly&&!editorMenuOnly){const c=await browser.newContext({viewport:{width:390,height:860},forcedColors:"active"});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 const p=await c.newPage();await p.goto(base+"/profile");await p.getByRole("heading",{name:"Profile",exact:true}).waitFor();await p.getByText("More profile details",{exact:true}).click();
 assert.equal(await p.locator('select[name="primary_language"]').evaluate(el=>getComputedStyle(el).appearance),"auto");
 console.log("Forced-colors native picker preserved.");await c.close();}
}finally{await browser?.close();app.kill();api.close();}
