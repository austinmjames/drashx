import {emptyProfileSectionVisibility} from "../lib/profile-section-visibility.ts";
import {defaultExpandedAvatar} from "../lib/custom-avatar.ts";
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
const accounts={
  "10000000-0000-4000-8000-000000000001":"Judaism",
  "10000000-0000-4000-8000-000000000002":"Christianity",
  "10000000-0000-4000-8000-000000000003":"Islam",
};
const [jewish,christian,third]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
let avatar={...defaultExpandedAvatar};let avatarRevision="2026-01-01T00:00:00Z",avatarWrites=0,expandedAvatarGate=true;
let numbering;
const saved=new Map();
let enabled=true,credit="",allowUsername=false,revision=0;
const candidateList=()=>[
 {user_id:jewish,name:credit|| (allowUsername?"owner-handle":null),label:"owner-handle",editor:true,translator:false},
 {user_id:christian,name:"translator-handle",label:"translator-handle",editor:false,translator:true},
 {user_id:third,name:null,label:"pending-handle",editor:true,translator:false}
];
let needsDetails=false;
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const second={...project,id:11,slug:"other-fixture",title:"Other fixture"};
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
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?notice.version:"2026-12-14.2"})).filter(x=>!params.get("slug")||params.get("slug")==="eq."+x.slug).filter(x=>!params.get("version")||params.get("version")==="eq."+x.version));
    case "profile_custom_avatar_capability":return send(true);
    case "profile_custom_avatar_expanded_capability":return send(expandedAvatarGate);
    case "my_username_status":return send({handle:"fixture-author",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"});
    case "public_profile_drafts": {if(req.method==="PATCH"){let raw="";for await(const part of req)raw+=part;const update=JSON.parse(raw);assert.equal(id,jewish);assert.equal(params.get("updated_at"),"eq."+avatarRevision);avatar=update.avatar_style;avatarWrites++;avatarRevision=new Date(Date.UTC(2026,0,1,0,0,avatarWrites)).toISOString();return send([{updated_at:avatarRevision}]);}return send(accounts[id]?[{...emptyProfileSectionVisibility(),bookstore_url:"",show_bookstore_public:false,avatar_style:avatar,show_avatar_public:true,show_avatar_project:true,public_name:"Fixture Author",handle:null,bio:"",status:"",religion:accounts[id],show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:false,publication_consent_at:null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:avatarRevision}]:[]);}
    case "my_publication_credit": return send({enabled,credit,allow_username:allowUsername,revision,username:"owner-handle"});
    case "set_my_publication_credit": {
      let raw="";for await(const part of req)raw+=part;const input=JSON.parse(raw);
      assert.equal(id,jewish);assert.equal(input.p_revision,revision);
      credit=input.p_credit;allowUsername=input.p_allow_username;revision++;
      return send({enabled,credit,allow_username:allowUsername,revision,username:"owner-handle"});
    }
    case "project_credit_candidates": return send(enabled?{enabled:true,candidates:candidateList(),unknown_articles:1,overflow:0}:{enabled:false});
    case "project_members": return send(authorized?[{project_id:Number(params.get("project_id")?.slice(3))||10,user_id:id,role}]:[]);
    case "projects": {
      const record=params.get("slug")==="eq.other-fixture"||params.get("id")==="eq.11"?second:project;
      if(req.method==="PATCH"){assert.equal(role,"owner");let raw="";for await(const part of req)raw+=part;const update=JSON.parse(raw);saved.set(record.id,update.export_settings);return send([{id:record.id}]);}
      return send(authorized?[{...record,export_settings:saved.get(record.id)??null}]:[]);
    }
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
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4668,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4688",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});



let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
 for(const width of [320,390,768,1280]){
  avatar={...defaultExpandedAvatar};avatarRevision="2026-01-01T00:00:00Z";avatarWrites=0;expandedAvatarGate=true;
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  if(process.argv.includes("--sepia"))await c.addInitScript(()=>{if(!localStorage.getItem("drashx-reader-prefs"))localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
  const page=await c.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(20000);await page.goto(base+"/profile");await page.getByRole("button",{name:"Edit avatar",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Custom avatar builder"}),preview=dialog.locator("[data-avatar-sticky-preview] [data-avatar-kind=custom]");await dialog.waitFor();
  const tab=name=>dialog.getByRole("tab",{name,exact:true}),group=name=>dialog.getByRole("group",{name,exact:true}),choice=(row,name)=>group(row).getByRole("button",{name,exact:true});
  if(process.argv.includes("--sepia")){
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");
   assert.equal(await dialog.evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(251, 247, 240)");
   await preview.waitFor();const before=await preview.innerHTML();
   await tab("Face").click();await choice("Eye shape","Wide").click();
   assert.notEqual(await preview.innerHTML(),before);assert.equal(await preview.locator("[data-portrait-eye-shape]").first().getAttribute("data-portrait-eye-shape"),"wide");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await dialog.getByRole("button",{name:"Apply & save avatar"}).click();await page.getByText("Avatar saved.",{exact:true}).waitFor();assert.equal(avatarWrites,1);
   await page.reload();await page.getByRole("button",{name:"Edit avatar",exact:true}).click();await dialog.waitFor();
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");assert.equal(await preview.locator("[data-portrait-eye-shape]").first().getAttribute("data-portrait-eye-shape"),"wide");
   await dialog.getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(errors,[]);
   await c.close();console.log(width,"Sepia avatar dialog surface, preview change, save and reopen, no overflow/pageerror PASS");continue;
  }

  await choice("Gender","Male").click();await tab("Face").click();
  for(const [name,key] of [["Upturned","upturned"],["Downturned","downturned"],["Hooded","hooded"],["Monolid","monolid"],["Round","round"],["Wide","wide"]]){
   await choice("Eye shape",name).click();assert.equal(await preview.locator("[data-portrait-eye-shape]").first().getAttribute("data-portrait-eye-shape"),key);assert.match(await preview.locator("[data-portrait-eye-side=right]").getAttribute("transform"),/scale\(-\.82/);
  }
  await choice("Eye shape","Downturned").click();await choice("Expression","Surprised").click();const mouth=preview.locator("[data-portrait-mouth-shape]"),shape=await mouth.getAttribute("d");await choice("Lip fullness","Full").click();assert.equal(await mouth.getAttribute("d"),shape);assert.equal(await mouth.getAttribute("fill"),"var(--portrait-pupil)");await choice("Lip fullness","Thin").click();assert.equal(await mouth.getAttribute("d"),shape);
  await tab("Hair").click();await choice("Hairstyle","Buzz cut").click();assert.equal(await preview.locator("[data-portrait-buzz-texture]").count(),1);await page.screenshot({path:"/tmp/drashx-avatar-buzz-"+width+".png"});await choice("Hairstyle","Locs").click();assert(await preview.locator("[data-portrait-lock]").count()>=12);await page.screenshot({path:"/tmp/drashx-avatar-locs-"+width+".png"});await tab("Accessories").click();await choice("Hats & headwear","Kippah (large)").click();assert(await preview.locator("[data-portrait-lock]").count()>=12);await page.screenshot({path:"/tmp/drashx-avatar-locs-kippah-"+width+".png"});await choice("Hats & headwear","None").click();await tab("Hair").click();await choice("Hairstyle","Long").click();assert.equal(await preview.locator("[data-portrait-hair-front-ends]").count(),1);await tab("Accessories").click();await choice("Hats & headwear","Fedora").click();assert.equal(await preview.locator("[data-portrait-hair-crown]").count(),0);assert.equal(await preview.locator("[data-portrait-hair-ends]").count(),1);await page.screenshot({path:"/tmp/drashx-avatar-fedora-"+width+".png"});await choice("Hats & headwear","None").click();await tab("Hair").click();await choice("Hairstyle","Bald").click();await choice("Facial hair","Full beard").click();await tab("Accessories").click();
  assert.equal(await choice("Hats & headwear","Niqab").count(),0);await choice("Hats & headwear","Kippah (small)").click();assert.equal(await preview.locator("[data-portrait-kippah]").getAttribute("data-portrait-crown"),"22");const small=await preview.locator("[data-portrait-kippah] path").first().getAttribute("d");await choice("Hats & headwear","Kippah (large)").click();assert.notEqual(await preview.locator("[data-portrait-kippah] path").first().getAttribute("d"),small);
  await page.screenshot({path:"/tmp/drashx-avatar-fit-"+width+".png"});
  await choice("Hats & headwear","Shtreimel (streimel)").click();await tab("Basic").click();await choice("Gender","Female").click();assert.equal(await preview.getAttribute("data-headwear"),"none");await choice("Shirt style","Burqa (burkah)").click();await tab("Accessories").click();assert.equal(await choice("Hats & headwear","Shtreimel (streimel)").count(),0);await choice("Hats & headwear","Habit").click();await choice("Hats & headwear","Niqab").click();
  await tab("Basic").click();await choice("Gender","Male").click();assert.equal(await preview.getAttribute("data-shirt-style"),"button-up");assert.equal(await preview.getAttribute("data-headwear"),"none");
  await choice("Gender","Unspecified").click();await tab("Accessories").click();assert(await choice("Hats & headwear","Niqab").count());assert(await choice("Hats & headwear","Shtreimel (streimel)").count());await choice("Hats & headwear","Kippah (large)").click();
  await tab("Face").click();await choice("Lipstick","Lipstick").click();assert.equal(await mouth.getAttribute("fill"),"var(--portrait-pupil)");assert.equal(await mouth.getAttribute("stroke"),"var(--portrait-lipstick)");
  await tab("Background").click();await choice("Background color","Muted rainbow").click();assert.match(await preview.evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const dbox=await dialog.boundingBox();assert(dbox&&dbox.width<=width&&dbox.height<=860);await page.screenshot({path:"/tmp/drashx-avatar-rainbow-"+width+".png"});
  await dialog.getByRole("button",{name:"Apply & save avatar"}).click();try{await page.getByText("Avatar saved.",{exact:true}).waitFor({timeout:10000});}catch(e){console.error("Save state:",(await dialog.innerText()).slice(-500));throw e;}assert.equal(avatarWrites,1);assert.equal(avatar.headwear,"kippah-large");assert.equal(avatar.background,"gradient-rainbow");assert.equal(avatar.expression,"surprised");
  await page.reload();await page.getByRole("button",{name:"Edit avatar",exact:true}).click();await dialog.waitFor();assert.equal(await preview.getAttribute("data-headwear"),"kippah-large");assert.equal(await preview.getAttribute("data-avatar-background"),"gradient-rainbow");await dialog.getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(errors,[]);
  if(width===390){expandedAvatarGate=false;await page.reload();await page.getByText("Editor unavailable",{exact:true}).waitFor();assert(await page.getByRole("button",{name:"Edit avatar",exact:true}).isDisabled());assert(await page.locator("[data-avatar-background=gradient-rainbow]").count());}
  await c.close();console.log(width+"px textured buzz/locs, hat fit, mirrored geometry, lip-expression/makeup, bald small/large kippah, gender choices, rainbow, save/reopen, no overflow/hydration PASS");
 }
}finally{await browser?.close();app.kill();api.close();}
