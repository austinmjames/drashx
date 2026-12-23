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
let avatar={...defaultExpandedAvatar};let avatarRevision="2026-01-01T00:00:00Z",avatarWrites=0,expandedAvatarGate=true,slotsGate=true;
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
    case "profile_custom_avatar_slots_capability":return send(slotsGate);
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
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4675,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4695",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});



let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
 for(const width of [320,390,768,1280]){
  avatar={...defaultExpandedAvatar,shirt:"button-up",accessory:"headphones",freckles:"many"};avatarRevision="2026-01-01T00:00:00Z";avatarWrites=0;expandedAvatarGate=true;slotsGate=true;
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light",serviceWorkers:"block"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);const p=await c.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(20000);
  await p.goto(base+"/profile");const edit=p.getByRole("button",{name:"Edit avatar",exact:true});await edit.waitFor();assert(await edit.locator("[data-portrait-audio=headphones]").count());await edit.click();
  const d=p.getByRole("dialog",{name:"Custom avatar builder"}),v=d.locator("[data-avatar-sticky-preview] [data-avatar-kind=custom]"),tab=name=>d.getByRole("tab",{name,exact:true}),row=name=>d.getByRole("group",{name,exact:true}),choose=(group,name)=>row(group).getByRole("button",{name,exact:true}).click();await tab("Accessories").click();
  assert.equal(await row("Accessories").count(),0);assert.equal(await row("Audio").getByRole("button",{name:"Headphones",exact:true}).getAttribute("aria-pressed"),"true");assert.equal(avatarWrites,0);
  await choose("Neckwear","Necktie");await choose("Name badge","On");await choose("Hair accessory","Hair clip");await choose("Earrings","Medium gauges");
  for(const expected of ["[data-portrait-audio=headphones]","[data-portrait-neckwear=necktie]","[data-portrait-badge=name-badge]","[data-portrait-hair-accessory=hair-clip]","[data-portrait-gauge=gauge-medium]"])assert(await v.locator(expected).count(),expected);
  await choose("Earrings","Large gauges");assert.equal(await v.locator("[data-portrait-gauge=gauge-large]").count(),2);assert.equal(await v.locator("[data-portrait-gauge=gauge-medium]").count(),0);
  await choose("Audio","Hearing aids");assert.equal(await v.locator("[data-portrait-audio=headphones]").count(),0);assert.equal(await v.locator("[data-portrait-audio=hearing-aid]").count(),1);
  await choose("Neckwear","Bow tie");assert.equal(await v.locator("[data-portrait-neckwear=necktie]").count(),0);assert.equal(await v.locator("[data-portrait-neckwear=bow-tie]").count(),1);assert.equal(await v.locator("[data-portrait-badge=name-badge]").count(),1);
  await choose("Audio","Headphones");await choose("Neckwear","Necktie");await tab("Basic").click();await choose("Shirt style","Clerical shirt");assert.equal(await v.locator("[data-portrait-neckwear]").count(),0);await tab("Accessories").click();assert.equal(await row("Neckwear").getByRole("button",{name:"Necktie",exact:true}).count(),0);await tab("Basic").click();await choose("Shirt style","Button-up");assert.equal(await v.locator("[data-portrait-neckwear=necktie]").count(),1);
  await tab("Hair").click();for(const style of ["Mohawk","Mullet","Man bun"]){await choose("Hairstyle",style);assert(await v.locator("[data-portrait-hair-crown]").count());}
  await choose("Hairstyle","Mohawk");for(const color of ["Vibrant red","Pink","Blue","Green","Black / red","Black / pink","Black / blue","Black / green"]){await choose("Hair color",color);if(color.startsWith("Black /"))assert.equal(await v.locator("[data-portrait-hair-dyed-section]").count(),1);}
  await choose("Hairstyle","Mullet");await choose("Hair color","Black / blue");assert(await v.locator("[data-portrait-mullet-back]").count());await p.screenshot({path:"/tmp/drashx-avatar-vivid-"+width+".png"});
  await tab("Face").click();assert.equal(await v.locator("[data-portrait-freckle=legacy]").count(),10);
  for(const count of [6,12,18,24]){await choose("Freckles",String(count));assert.equal(await v.locator("[data-portrait-freckle=detail]").count(),count);for(const [shade,opacity] of [["Light",".38"],["Dark",".75"]]){await choose("Freckle intensity",shade);assert.equal(await v.locator("[data-portrait-freckle=detail]").first().getAttribute("opacity"),opacity);}}
  await choose("Freckles","None");assert.equal(await v.locator("[data-portrait-freckle]").count(),0);assert.equal(await row("Freckle intensity").count(),0);await choose("Freckles","24");await choose("Freckle intensity","Dark");await p.screenshot({path:"/tmp/drashx-avatar-freckles-"+width+".png"});
  await tab("Accessories").click();await choose("Name badge","Off");assert.equal(await v.locator("[data-portrait-badge]").count(),0);await choose("Name badge","On");assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:"/tmp/drashx-avatar-slots-"+width+".png"});
  await d.getByRole("button",{name:"Apply & save avatar"}).click();try{await p.getByText("Avatar saved.",{exact:true}).waitFor({timeout:10000});}catch(e){console.error("Save state",(await d.innerText()).slice(-500));throw e;}assert.equal(avatarWrites,1);assert.equal(avatar.accessory,"none");assert.equal(avatar.audio,"headphones");assert.equal(avatar.neckwear,"necktie");assert.equal(avatar.badge,"name-badge");assert.equal(avatar.earrings,"gauge-large");assert.equal(avatar.hair,"mullet");assert.equal(avatar.hairColor,"black-blue");assert.equal(avatar.freckles,"24-dark");
  await p.reload();await edit.click();await d.waitFor();await tab("Face").click();assert.equal(await v.locator("[data-portrait-freckle=detail]").count(),24);assert.equal(await row("Freckle intensity").getByRole("button",{name:"Dark",exact:true}).getAttribute("aria-pressed"),"true");await tab("Accessories").click();assert.equal(await row("Audio").getByRole("button",{name:"Headphones",exact:true}).getAttribute("aria-pressed"),"true");assert.equal(await row("Neckwear").getByRole("button",{name:"Necktie",exact:true}).getAttribute("aria-pressed"),"true");assert.equal(await row("Name badge").getByRole("button",{name:"On",exact:true}).getAttribute("aria-pressed"),"true");await d.getByRole("button",{name:"Cancel",exact:true}).click();
  if(width===390){slotsGate=false;await p.reload();await p.getByText("Editor unavailable",{exact:true}).waitFor();assert(await edit.isDisabled());assert(await edit.locator("[data-portrait-audio=headphones]").count());assert(await edit.locator("[data-portrait-neckwear=necktie]").count());assert.equal(await edit.locator("[data-portrait-freckle=detail]").count(),24);avatar={...defaultExpandedAvatar,accessory:"headphones"};await p.reload();await edit.click();await d.waitFor();await tab("Face").click();assert.equal(await v.locator("[data-portrait-freckle=detail]").count(),0);assert.equal(await row("Freckle intensity").count(),0);assert.equal(await row("Freckles").getByRole("button",{name:"24",exact:true}).count(),0);await tab("Accessories").click();assert.equal(await row("Audio").count(),0);assert.equal(await row("Accessories").count(),1);assert.equal(await row("Earrings").getByRole("button",{name:"Large gauges",exact:true}).count(),0);await tab("Hair");assert.equal(await row("Hairstyle").getByRole("button",{name:"Mohawk",exact:true}).count(),0);await d.getByRole("button",{name:"Cancel",exact:true}).click();}
  assert.deepEqual(errors,[]);await c.close();console.log(width+"px legacy mapping, coexisting headphones+tie+badge+hair clip+gauges, exclusive alternatives, garment conflict/restoration, freckle count/intensity, save/reopen and paused gate PASS");
 }
}finally{await browser?.close();app.kill();api.close();}
