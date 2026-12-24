// Synthetic profile fixture only. Never contacts live authentication or writes production.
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
let avatar={...defaultExpandedAvatar};let avatarRevision="2026-01-01T00:00:00Z",avatarWrites=0,expandedAvatarGate=true,redesignGate=true;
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
    case "profile_custom_avatar_slots_capability":return send(true);
    case "profile_custom_avatar_studio_capability":return send(true);
    case "profile_custom_avatar_redesign_capability":return send(redesignGate);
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
 for(const width of [320,390,768,1280,1920].filter(w=>!process.env.DRASHX_TEST_WIDTH||w===Number(process.env.DRASHX_TEST_WIDTH))){
  avatar={...defaultExpandedAvatar};avatarRevision="2026-01-01T00:00:00Z";avatarWrites=0;expandedAvatarGate=true;
  const c=await browser.newContext({viewport:{width,height:width===320?568:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  if(process.argv.includes("--sepia"))await c.addInitScript(()=>{if(!localStorage.getItem("drashx-reader-prefs"))localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
  const page=await c.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(20000);await page.goto(base+"/profile");await page.getByRole("button",{name:"Edit avatar",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Custom avatar builder"}),preview=dialog.locator("[data-avatar-sticky-preview] [data-avatar-kind=custom]");await dialog.waitFor();
  const tab=name=>dialog.getByRole("tab",{name,exact:true}),group=name=>dialog.getByRole("group",{name,exact:true}),choice=(row,name)=>group(row).getByRole("button",{name,exact:true});
  assert.equal(await preview.getAttribute("data-avatar-renderer"),"gemini");
  const expectedTabs=["Background","Face","Eyes","Hair","Hats","Outfit","Extras"];
  const stage=dialog.locator("[data-avatar-sticky-preview]"),tabs=dialog.getByRole("tablist"),panel=dialog.locator("[data-avatar-options-scroll]");
  assert.deepEqual(await dialog.getByRole("tab").allTextContents(),expectedTabs);
  const frameBefore=await dialog.boundingBox(),stageBefore=await stage.boundingBox(),tabsBefore=await tabs.boundingBox(),portraitBefore=await preview.boundingBox();
  const expectBounds=async()=>{for(const [locator,before] of [[dialog,frameBefore],[stage,stageBefore],[tabs,tabsBefore],[preview,portraitBefore]]){const actual=await locator.boundingBox();for(const key of ["x","y","width","height"])assert(Math.abs(actual[key]-before[key])<=1,"stable "+key+": "+JSON.stringify({actual,before}));}};
  assert(portraitBefore.width>= (width===320?150:width===390?200:width>=1280?270:210),"larger whole portrait "+portraitBefore.width);
  for(const name of expectedTabs){await tab(name).click();await expectBounds();assert.equal(await tab(name).getAttribute("aria-selected"),"true");assert(await tabs.evaluate(el=>{const r=el.getBoundingClientRect(),b=el.querySelector('[aria-selected="true"]').getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1;}),"selected tab stays visible");}
  await tab("Extras").press("Home");assert.equal(await tab("Background").getAttribute("aria-selected"),"true");
  await tab("Background").press("ArrowRight");assert.equal(await tab("Face").getAttribute("aria-selected"),"true");
  await tab("Face").press("ArrowLeft");assert.equal(await tab("Background").getAttribute("aria-selected"),"true");
  await dialog.evaluate(el=>el.setAttribute("dir","rtl"));await tab("Background").press("ArrowLeft");assert.equal(await tab("Face").getAttribute("aria-selected"),"true");
  await dialog.evaluate(el=>el.removeAttribute("dir"));await tab("Face").press("End");assert.equal(await tab("Extras").getAttribute("aria-selected"),"true");
  if(width<768){
   const first=dialog.getByRole("button",{name:"Previous avatar categories"}),next=dialog.getByRole("button",{name:"Next avatar categories"});
   await tab("Extras").press("Home");assert.equal(await first.count(),0);await next.waitFor();
   for(let i=0;i<12&&await next.count();i++){await next.click();await page.waitForTimeout(40);}
   assert.equal(await next.count(),0);await first.waitFor();assert.equal(await tab("Background").getAttribute("aria-selected"),"true","scrolling tabs never changes selected category");
  }
  await tab("Face").click();assert.equal(await group("Gender").count(),0);assert.equal(await choice("Face shape","Automatic").count(),0);
  await choice("Face shape","Soft tapered").click();assert.equal(await preview.getAttribute("data-face-shape"),"diamond");await choice("Face shape","Long").click();await choice("Ear size","Large").click();await choice("Ear shape","Pointed").click();assert.equal(await preview.locator("[data-layer=ears]").getAttribute("data-ear-size"),"large");assert.equal(await preview.locator("[data-layer=ears]").getAttribute("data-ear-shape"),"pointed");await choice("Expression","Open smile (teeth)").click();
  assert.deepEqual(await group("Freckles").getByRole("button").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("aria-label"))),["None","Subtle","Light","Moderate","Many"]);
  await choice("Freckles","Many").click();await dialog.getByRole("group",{name:"Freckle intensity",exact:true}).getByRole("button",{name:"Dark",exact:true}).click();
  await tab("Eyes").click();const eyeTile=await choice("Eye shape","Almond").boundingBox(),eyeArt=await choice("Eye shape","Almond").locator("[data-avatar-option-art=eyes]").boundingBox();assert(eyeTile.width>=126 && eyeArt.width>=100);
  assert.equal(await group("Eye spacing").count(),1);await choice("Eye spacing","Wide").click();await choice("Eye color","Pure black").click();
  await tab("Hair").click();assert.equal(await group("Hair color").count(),1);assert.equal(await group("Beard").count(),1);assert.equal(await group("Mustache").count(),1);
  const hairRow=dialog.locator('[data-avatar-option-row="Hairstyle"]'),hairTrack=group("Hairstyle"),previous=hairRow.getByRole("button",{name:"Previous Hairstyle options"}),next=hairRow.getByRole("button",{name:"Next Hairstyle options"});
  await hairTrack.evaluate(el=>el.scrollLeft=0);await next.waitFor();assert.equal(await previous.count(),0);const rightButton=await next.boundingBox(),trackBox=await hairTrack.boundingBox();assert(rightButton.x>=trackBox.x+trackBox.width-1&&Math.abs(rightButton.y+rightButton.height/2-trackBox.y-trackBox.height/2)<=2,"arrows inline alongside track");
  const chosenHair=await preview.getAttribute("data-hair-style");for(let i=0;i<20&&await next.count();i++){await next.click();await page.waitForTimeout(40);}
  assert.equal(await next.count(),0);await previous.waitFor();assert.equal(await preview.getAttribute("data-hair-style"),chosenHair,"arrows scroll without changing recipe");
  for(let i=0;i<20&&await previous.count();i++){await previous.click();await page.waitForTimeout(40);}
  assert.equal(await previous.count(),0);
  const rigBefore=await preview.locator('[data-portrait-head-scale]').getAttribute('transform');
  const cameraBefore=await preview.locator('[data-portrait-foreground-scale]').getAttribute('transform');
  const expectFixedRig=async()=>{assert.equal(await preview.locator('[data-portrait-head-scale]').getAttribute('transform'),rigBefore);assert.equal(await preview.locator('[data-portrait-foreground-scale]').getAttribute('transform'),cameraBefore);await expectBounds();};
  for(const name of ["Side part","Mid fade","Skin fade pomp"]){await choice("Hairstyle",name).click();await expectFixedRig();}
  await choice("Hairstyle","Curly").click();await expectFixedRig();
  assert.equal(await preview.locator('[data-hair-layer="front"][data-fit="scalp-attachment"]').count(),1);
  await choice("Peyot","Long").click();assert.equal(await preview.locator('[data-layer="peyot"]').getAttribute("data-root-y"),"105");
  assert.equal(await preview.locator('[data-peyot-root="tapered"]').count(),2);
  await choice("Peyot","None").click();
  await tab("Outfit").click();await choice("Shirt style","Blazer with T-shirt").click();await expectFixedRig();
  await tab("Hair").click();

  await choice("Hairstyle","Crew cut").click();await expectFixedRig();
  assert.equal(await preview.locator('[data-style="crew-cut"] [data-fade-temple]').count(),2,"Crew cut has only the two temple fade wedges");
  await choice("Hairstyle","Locs").click();await expectFixedRig();const locs=await preview.innerHTML();await choice("Hairstyle","Mohawk").click();await expectFixedRig();assert.notEqual(await preview.innerHTML(),locs);
  assert.equal(await preview.locator('[data-style="mohawk"] [data-fade-temple]').count(),2,"Mohawk has only the two temple fade wedges");
  await tab("Hats").click();await choice("Hats & headwear","Kippah (small)").click();
  assert.equal(await preview.locator('[data-fit="skullcap-crest"]').count(),1,"Tall crest sits within the skullcap fit");
  await choice("Hats & headwear","None").click();await tab("Hair").click();
  assert.equal(await choice("Hairstyle","Mohawk").locator("[data-avatar-option-art=hair]").count(),1);
  await choice("Beard","Full beard").click();await choice("Mustache","Classic mustache").click();assert.equal(await choice("Beard","Full beard").getAttribute("aria-pressed"),"true");
  await choice("Mustache","None").click();await dialog.getByRole("button",{name:"Undo",exact:true}).click();assert.equal(await choice("Mustache","Classic mustache").getAttribute("aria-pressed"),"true");await dialog.getByRole("button",{name:"Redo",exact:true}).click();assert.equal(await choice("Mustache","None").getAttribute("aria-pressed"),"true");
  await choice("Mustache","Classic mustache").click();
  await tab("Hats").click();await choice("Hats & headwear","Fedora").click();await expectFixedRig();await choice("Hats & headwear","Baseball hat (DX)").click();await expectFixedRig();assert.equal(await group("Secondary headwear color").count(),1);await choice("Secondary headwear color","White").click();
  await tab("Extras").click();assert.equal(await group("Glasses").count(),1);assert.equal(await group("Playful extras").count(),1);await group("Playful extras").getByRole("button",{name:/duck/i}).click();
  await tab("Background").click();await choice("Background color","Rainbow").click();assert.equal(await preview.getAttribute("data-avatar-background"),"gradient-rainbow");assert(await preview.locator("svg linearGradient stop").count()>=5);
  await tab("Outfit").click();await choice("Shirt style","Suit with collared shirt").click();await choice("Shirt color","Black").click();const beforeSecondary=await preview.innerHTML();await choice("Secondary shirt color","Teal").click();
  assert.notEqual(await preview.innerHTML(),beforeSecondary);assert.equal(await preview.getAttribute("data-shirt-secondary-color"),"teal");
  await tab("Extras").click();
  await choice("Neckwear","Necktie black").click();assert.equal(await preview.locator('[data-portrait-neckwear="necktie"]').getAttribute("data-collar-anchor"),"199");
  await choice("Neckwear","Bow tie black").click();assert.equal(await preview.locator('[data-portrait-neckwear="bow-tie"]').getAttribute("data-collar-anchor"),"199");
  await choice("Neckwear","None").click();await tab("Outfit").click();
  const height=await panel.evaluate(el=>el.clientHeight);assert(height>=140, "options pane height "+height);
  await panel.evaluate(e=>e.scrollTop=e.scrollHeight);await expectBounds();
  await choice("Secondary shirt color","Black").click();await dialog.getByRole("button",{name:"Undo",exact:true}).click();assert.equal(await preview.getAttribute("data-shirt-secondary-color"),"teal");await dialog.getByRole("button",{name:"Redo",exact:true}).click();assert.equal(await preview.getAttribute("data-shirt-secondary-color"),"black");await dialog.getByRole("button",{name:"Undo",exact:true}).click();
  const beforeRandomize=await preview.innerHTML();await dialog.getByRole("button",{name:"Randomize",exact:true}).click();assert.notEqual(await preview.innerHTML(),beforeRandomize);await dialog.getByRole("button",{name:"Undo",exact:true}).click();assert.equal(await preview.innerHTML(),beforeRandomize);
  await page.screenshot({path:"/tmp/avatar-layout-"+width+".png"});
  await dialog.getByRole("button",{name:"Apply & save avatar"}).click();
  try { await page.getByText("Avatar saved.",{exact:true}).waitFor(); }
  catch(error){console.error("Avatar save fixture state",{width,avatarWrites,dialogOpen:await dialog.isVisible(),status:await page.locator('[role="status"],[role="alert"]').allTextContents()});if(process.env.DRASHX_AVATAR_QA_SHOTS)await page.screenshot({path:process.env.DRASHX_AVATAR_QA_SHOTS+"/avatar-save-failure-"+width+".png"});throw error;}
  assert.equal(avatarWrites,1);assert.equal(avatar.facialHair,"full-beard");assert.equal(avatar.mustache,"classic-mustache");assert.equal(avatar.eyeSpacing,"wide");assert.equal(avatar.earSize,"large");assert.equal(avatar.earShape,"pointed");assert.equal(avatar.playful,"shoulder-duck");assert.equal(avatar.freckles,"24-dark");assert.equal(avatar.faceShape,"long");assert.equal(avatar.background,"gradient-rainbow");assert.equal(avatar.shirtSecondaryColor,"teal");
  await page.reload();await page.getByRole("button",{name:"Edit avatar",exact:true}).click();await dialog.waitFor();assert.equal(await preview.getAttribute("data-facial-hair"),"full-beard");assert.equal(await preview.locator("[data-layer=ears]").getAttribute("data-ear-shape"),"pointed");assert.equal(await preview.getAttribute("data-avatar-background"),"gradient-rainbow");
  await dialog.getByLabel("More options",{exact:true}).click();await dialog.getByRole("button",{name:"Reset",exact:true}).click();assert.equal(await preview.getAttribute("data-facial-hair"),"none");assert.equal(await preview.getAttribute("data-hair-style"),"bald");
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await page.getByRole("button",{name:"Discard changes",exact:true}).click();await dialog.waitFor({state:"hidden"});assert.equal(avatarWrites,1);
  await page.getByRole("button",{name:"Edit avatar",exact:true}).click();await dialog.waitFor();assert.equal(await preview.getAttribute("data-facial-hair"),"full-beard");
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(errors,[]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await c.close();console.log(width+"px stable avatar modal "+frameBefore.width+"×"+frameBefore.height+", portrait "+portraitBefore.width+"px, seven keyboard/scroll tabs and inline edge arrows, independent beard/mustache, natural freckle labels, eyes/hats/extras, pane "+height+"px, save/reopen, undo/redo/discard PASS");
 }
 // Gate-off preserves the old recipe catalog and never downgrades a saved redesign.
 const savedRedesign=avatar;redesignGate=false;avatar={...defaultExpandedAvatar};avatarRevision="2026-01-01T00:00:00Z";avatarWrites=0;
 const fallback=await browser.newContext({viewport:{width:1280,height:860},serviceWorkers:"block"});
 await fallback.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await fallback.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 const fallbackPage=await fallback.newPage();await fallbackPage.goto(base+"/profile");
 await fallbackPage.getByRole("button",{name:"Edit avatar",exact:true}).click();
 const oldBuilder=fallbackPage.getByRole("dialog",{name:"Custom avatar builder"});await oldBuilder.waitFor();
 await oldBuilder.getByRole("tab",{name:"Hair",exact:true}).click();
 assert.equal(await oldBuilder.getByRole("group",{name:"Mustache",exact:true}).count(),0);
 await oldBuilder.getByRole("group",{name:"Facial hair",exact:true}).getByRole("button",{name:"Full beard",exact:true}).click();
 await oldBuilder.getByRole("button",{name:"Apply & save avatar",exact:true}).click();
 try {await fallbackPage.getByText("Avatar saved.",{exact:true}).waitFor();} catch(error){console.error("Fallback save fixture state",{avatarWrites,dialogOpen:await oldBuilder.isVisible(),status:await fallbackPage.locator('[role="status"],[role="alert"]').allTextContents()});throw error;}assert.equal(avatarWrites,1);assert.equal(avatar.facialHair,"full-beard");assert.equal(Object.hasOwn(avatar,"mustache"),false);
 avatar=savedRedesign;await fallbackPage.reload();await fallbackPage.getByText("Editor unavailable",{exact:true}).waitFor();assert(await fallbackPage.getByRole("button",{name:"Edit avatar",exact:true}).isDisabled());assert.equal(avatarWrites,1);
 await fallback.close();console.log("Redesign gate-off retains old native recipe; saved redesigned avatar stays readable and cannot downgrade PASS");

}finally{await browser?.close();app.kill();api.close();}
