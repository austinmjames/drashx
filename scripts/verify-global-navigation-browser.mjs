import {startingAvatar,avatarSrc} from "../lib/avatar.ts";
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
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
let browseReligion=null; // [own religion, own denomination, project religion]
let fixtureEdition="standard";
let ownerPublished=false;
let ownerBio="Synthetic private draft";
let profileWrites=0;
let ownerUpdatedAt="2026-01-01T00:00:00Z";
let needsDetails=false;
const roundtrip=process.argv.includes("--profile-roundtrip"),profileLive=process.argv.includes("--profile-live"),storedProfile=roundtrip||profileLive;
const focusFixture=process.argv.includes("--dec23-focus");
const delayedFixture=process.argv.includes("--delayed-interaction");
const railStreamFixture=process.argv.includes("--streamed-rail");
let streamedRailDelays=0;
const mobileProjectHeaderFixture=process.argv.includes("--mobile-project-header");
const activeResearchFixture=process.argv.includes("--active-research-project");
const wideReaderFixture=process.argv.includes("--wide-reader");
const contextFixture=wideReaderFixture||activeResearchFixture||mobileProjectHeaderFixture||delayedFixture||focusFixture||process.argv.includes("--mobile-parity")||process.argv.includes("--mobile-audit")||process.argv.includes("--mobile-avatar")||process.argv.includes("--sidebar-edge")||process.argv.includes("--resources-directory")||process.argv.includes("--project-resume");
// Model the expanded profile schema while remaining compatible with the
// legacy release candidate, which never requests these columns/RPCs.
const profileSchemaDefaults=()=>({show_bio_public:false,show_status_public:false,
  show_primary_language_public:false,show_interests_public:false,show_author_website_public:false,
  show_organization_name_public:false,show_organization_website_public:false,show_photo_public:false,
  show_followers_public:false,show_following_public:false,bookstore_url:"",show_bookstore_public:false,
  avatar_look:null});
const initialProfile=()=>({...profileSchemaDefaults(),public_name:"Fixture Author",handle:"fixture-author",bio:"",status:"",religion:"",show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:true,publication_consent_at:"2026-01-01T00:00:00Z",author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:"2026-01-01T00:00:00Z"});
let savedProfile=initialProfile(),revisionCounter=0;let profileReadError=false;
let railAvatar=null;let membershipLoadError=false,projectWrites=0;

const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const secondProject={...project,id:11,slug:"second-fixture",title:"Second fixture"};
let createdFixtureProjects=[];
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
    case "my_message_settings": if(railStreamFixture&&authorized){streamedRailDelays++;await sleep(1800);}return send(null);
    case "my_project_invitation_count": return send(mobileProjectHeaderFixture&&id===Object.keys(accounts)[2]?2:0);
    case "my_username_status": return send(accounts[id]?{handle:id===jewish?"fixture-author":"fixture-reader",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"}:null);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",updated_at:"2026-01-01T00:00:00Z",details_prompted_at:needsDetails?null:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "link_share_available": return send(roundtrip);
    case "work_publication_available": return send(roundtrip);
    case "public_profile_drafts": {
      if(storedProfile){
        if(id!==jewish)return send([]);
        if(req.method==="PATCH"){const chunks=[];for await(const chunk of req)chunks.push(chunk);const payload=JSON.parse(Buffer.concat(chunks));if(params.get("updated_at")!=="eq."+savedProfile.updated_at)return send([]);await new Promise(r=>setTimeout(r,600));profileWrites++;savedProfile={...savedProfile,...payload,updated_at:new Date(Date.UTC(2026,0,1,0,0,++revisionCounter)).toISOString()};return send([{user_id:id}]);}
        if(profileReadError&&params.get("select")?.includes("public_name")&&params.get("select")?.includes("bio"))return send({code:"XX000",message:"Synthetic read failure"},500);
        return send([savedProfile]);
      }
      if(req.method==="PATCH"){
        assert.equal(id,jewish);assert.equal(params.get("user_id"),"eq."+jewish);
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));assert.equal(row.published,false);assert.equal(row.publication_consent_at,null);assert.equal(row.search_discoverable,false);
        profileWrites++;ownerBio=row.bio;ownerUpdatedAt=new Date(Date.parse(ownerUpdatedAt)+1000).toISOString();return send([{user_id:id}]);
      }
      return send(accounts[id]?[{...profileSchemaDefaults(),avatar_look:railAvatar,show_bio_public:id===jewish,public_name:"Fixture Author",handle:id===jewish?"fixture-author":null,bio:id===jewish?ownerBio:"",status:"",religion:browseReligion?browseReligion[0]:accounts[id],show_religion:false,denomination:browseReligion?.[1]??"",show_denomination:false,interests:[],primary_language:"",published:id===jewish&&ownerPublished,publication_consent_at:id===jewish&&ownerPublished?"2026-01-01":null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:ownerUpdatedAt}]:[]);
    }
    case "project_members": if(membershipLoadError&&id===Object.keys(accounts)[2])return send({code:"XX000",message:"Synthetic membership lookup failed"},400);return send(authorized?[{project_id:10,user_id:id,role},...(contextFixture?[{project_id:11,user_id:id,role}]:[]),...(activeResearchFixture&&id===jewish?createdFixtureProjects.map(p=>({project_id:p.id,user_id:id,role:"owner"})):[])].filter(p=>!params.has("project_id")||params.get("project_id")==="eq."+p.project_id):[]);
    case "project_browse_traditions":return send(browseReligion?(browseReligion[2]?[{tradition:browseReligion[2],projects:{slug:project.slug}}]:[]):authorized&&activeResearchFixture?[{tradition:"judaism",projects:{slug:project.slug}},{tradition:"christianity",projects:{slug:secondProject.slug}}].filter(row=>!params.has("projects.slug")||params.get("projects.slug").includes(row.projects.slug)):authorized&&focusFixture?[{tradition:"christianity",projects:{slug:project.slug}}]:[]);
    case "project_maps_available": {if(!activeResearchFixture)return send(false);let raw="";for await(const chunk of req)raw+=chunk;const data=JSON.parse(raw||"{}");return send(authorized&&data.p_project!==11);}
    case "project_timelines_available":return send(activeResearchFixture&&authorized);
    case "projects": {
      if(req.method==="POST")projectWrites++;
      if(activeResearchFixture&&req.method==="POST"){assert.equal(id,jewish);let raw="";for await(const chunk of req)raw+=chunk;const data=JSON.parse(raw);const row={...project,...data,id:12+createdFixtureProjects.length};assert.equal(data.owner_id,jewish);createdFixtureProjects.push(row);return send(null,201);}
      return send(authorized?[project,...(contextFixture?[secondProject]:[]),...(activeResearchFixture&&id===jewish?createdFixtureProjects:[])].filter(p=>(!params.has("slug")||params.get("slug")==="eq."+p.slug)&&(!params.has("id")||!params.get("id").startsWith("eq.")||params.get("id")==="eq."+p.id)):[]);}
    case "project_translation_settings": return send(authorized?[{edition:fixtureEdition,locked_at:null}]:[]);
    case "choose_project_translation": {
      assert.equal(role,"owner");const chunks=[];for await(const chunk of req)chunks.push(chunk);
      const row=JSON.parse(Buffer.concat(chunks));assert.equal(row.p_project,10);assert(["standard","asv-1901"].includes(row.p_edition));fixtureEdition=row.p_edition;return send(true);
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
    case "reply_thread_capability": case "review_filter_capability": return send(delayedFixture&&authorized);
    case "reply_branch_capability": return send(false);
    case "review_activity_summary": return send(delayedFixture?[{unresolved:0,activity:0,unread:0,attention:0}]:[]);
    case "my_notifications": return process.argv.includes("--mobile-audit")&&authorized?send({waiting:3,waiting_project:3,waiting_social:0,waiting_elsewhere:0,status_available:false,people:[],projects:[{id:10,title:"Search fixture"}],
      items:Array.from({length:12},(_,i)=>({key:"commentary:"+(i+1),kind:"commentary",project_id:10,project_slug:"search-fixture",project_title:"Search fixture",item_title:i%3?"The opening words":"A much longer commentary title that has to wrap on a narrow phone",book_title:"Bereishit",chapter_number:1,verse_number:i+1,
        author_id:christian,snippet:i%2?"Agreed.":"Could this note mention how the older translations handle the same phrase? ראו גם רש״י",created_at:"2026-12-"+String(28-i).padStart(2,"0")+"T10:00:00Z",unread:i<3,resolved:false,mentioned:i===1,direct_reply:i===0}))}):send(null);
    case "review_filtered_authors": return send([]);
    case "review_filtered_page": return send([]);
    case "my_notifications": return send(delayedFixture&&authorized?{items:[],waiting:0,people:[],projects:[]}:null);
    case "personal_review_summary": return (process.argv.includes("--sidebar-edge")||process.argv.includes("--mobile-avatar"))&&authorized?send([{unresolved:1,mentions:0,unread:1,attention:1}]):send([]);
    // The current rail reads the single membership-scoped aggregate RPC
    // rather than calling the former summary once for each project (#741).
    case "personal_review_project_attention":
    case "review_activity_project_attention":
    case "review_branch_project_attention": return (process.argv.includes("--sidebar-edge")||process.argv.includes("--mobile-avatar"))&&authorized?send([{project_id:10,attention:1}]):send([]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send(process.argv.includes("--project-menus")?{books:[{id:1,slug:"joel",title:"Joel",work:"tanakh",chapter:1,total:20,covered:2,translated:1},{id:2,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:10,covered:5,translated:4}],commentaries:5,unresolvedReplies:0}: {books:[{id:1,covered:2,translated:1}]});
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
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": if(storedProfile)return send(savedProfile.published?{public_name:savedProfile.public_name,handle:savedProfile.handle,bio:savedProfile.bio,status:savedProfile.status,image_data:savedProfile.image_data,author_url:savedProfile.author_url,organization_name:savedProfile.organization_name,organization_url:savedProfile.organization_url,religion:savedProfile.show_religion?savedProfile.religion:"",denomination:savedProfile.show_denomination?savedProfile.denomination:"",project_titles:savedProfile.show_projects?savedProfile.project_titles:[],interests:savedProfile.interests,primary_language:savedProfile.primary_language}:null);return send(ownerPublished?{public_name:"Fixture Author",handle:"fixture-author",bio:"Synthetic author biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"Judaism",denomination:"",project_titles:[],interests:[],primary_language:"en"}:null);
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
const port=process.env.DRASHX_TEST_PORT??"4574",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,...(activeResearchFixture?{DRASHX_PROJECT_MAPS_ENABLED:"1",DRASHX_PROJECT_TIMELINES_ENABLED:"1"}:{}),...(delayedFixture?{DRASHX_NESTED_REPLIES_ENABLED:"1"}:{}),NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});




let browser;
try {
let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
if(railStreamFixture){
 // The PPR rail may resolve after page content. Record every rendered frame,
 // not merely the final bounding box, with a deliberately slow signed-in RPC.
 for(const [width,signed,dir] of [[1280,false,"ltr"],[1280,true,"ltr"],[1440,false,"rtl"],[1440,true,"rtl"],[390,false,"ltr"],[390,true,"ltr"]]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(signed)await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const cdp=await c.newCDPSession(p);await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled",{cacheDisabled:true});
  await cdp.send("Network.emulateNetworkConditions",{offline:false,latency:100,downloadThroughput:200000,uploadThroughput:93750});
  await p.addInitScript(dir=>{
   window.railFrames=[];window.railShifts=[];
   new PerformanceObserver(obs=>{for(const e of obs.getEntries())if(!e.hadRecentInput)window.railShifts.push({t:e.startTime,value:e.value,dx:e.sources.map(s=>s.currentRect.x-s.previousRect.x)});}).observe({type:"layout-shift",buffered:true});
   let lastKey="";
   function frame(){
    if(document.documentElement&&document.documentElement.dir!==dir)document.documentElement.dir=dir;
    const content=document.querySelector('[data-dx-route-content]');
    if(content&&content.getBoundingClientRect().width){
     const rect=content.getBoundingClientRect(),parent=content.parentElement.getBoundingClientRect();
     const rail=[...document.querySelectorAll('div[data-global-navigation]')].filter(e=>e.getBoundingClientRect().width>0);
     const verse=content.querySelector('[data-reader-content]'),heading=content.querySelector("h1");
     const key=JSON.stringify({start:Math.round(dir==="rtl"?parent.right-rect.right:rect.left-parent.left),width:Math.round(rect.width),rail:rail.map(e=>Math.round(e.getBoundingClientRect().width)).join(","),live:rail.some(e=>!!e.querySelector('nav')),text:!!verse,head:heading?.textContent?.slice(0,100)||""});
     if(key!==lastKey){lastKey=key;window.railFrames.push({t:Math.round(performance.now()),...JSON.parse(key)});}
    }
    if(performance.now()<20000)requestAnimationFrame(frame);
   }
   requestAnimationFrame(frame);
  },dir);
  const delaysBefore=streamedRailDelays;
  const paths=signed?["/read/joel/3?resume=0","/projects/search-fixture/commentary/joel/3","/research/resources","/features"]:["/read/joel/3","/research/resources","/features","/"];
  for(const path of paths){
   const marketing=path==="/"||path==="/features",expected=width>=1280&&!marketing?56:0;
   await p.goto(base+path,{waitUntil:"domcontentloaded"});
   if(!marketing)await p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}).waitFor();
   await p.locator("[data-dx-route-content] h1:visible").first().waitFor();
   await p.waitForTimeout(350);
   const result=await p.evaluate(()=>({frames:window.railFrames,shifts:window.railShifts,overflow:document.documentElement.scrollWidth>innerWidth}));
   console.log(JSON.stringify({width,signed,dir,path,...result}));
   assert(result.frames.length>0&&!result.overflow,path);
   assert(result.frames.every(f=>f.start===expected), "streamed rail changed the content's logical start: "+path);
   assert(result.frames.every(f=>f.rail===""||f.rail==="56"),"duplicate or unexpected compact rail");
   if(expected)assert(result.frames.at(-1).live,"real rail never mounted");
  }
  // Warm client-side navigation must retain user-chosen expanded width and
  // collapse back to the same compact footprint. Marketing never reserves it.
  if(width>=1280){
   await p.goto(base+(signed?"/read/joel/3?resume=0":"/read/joel/3"));
   const edge=p.getByRole("button",{name:"Expand sidebar",exact:true});await edge.waitFor();
   const start=()=>p.locator("[data-dx-route-content]").evaluate(e=>{const r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return Math.round(getComputedStyle(e).direction==="rtl"?p.right-r.right:r.left-p.left);});
   await edge.click();await p.getByRole("button",{name:"Collapse sidebar",exact:true}).waitFor();assert.equal(await start(),208);
   await p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}).getByRole("link",{name:"Resources",exact:true}).click();
   await p.getByRole("heading",{name:"Resources",exact:true}).waitFor();assert.equal(await start(),208);
   await p.getByRole("button",{name:"Collapse sidebar",exact:true}).click();assert.equal(await start(),56);
   console.log(width,signed,dir,"warm navigation retains expanded rail; compact restored PASS");
  }
  if(signed)assert(streamedRailDelays>delaysBefore,"fixture did not delay the signed-in rail");
  assert.deepEqual(errors,[]);await c.close();
 }
}else if(process.env.DRASHX_PIN_FIXTURE==="1"){
 // Pinned Resources in the desktop sidebar (AUS-294), for guests and signed-in readers.
 for(const [signed,theme,dir] of [[false,"light","ltr"],[true,"dark","ltr"],[true,"light","rtl"]]){
  const c=await browser.newContext({viewport:{width:1280,height:850},colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(signed)await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(p.url()+" "+e.message));
  if(dir==="rtl")await p.addInitScript(()=>{document.addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";});});
  const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}),customize=nav.getByRole("button",{name:"Pin resources to sidebar",exact:true}),list=p.getByRole("group",{name:"Pin to sidebar"}),pin=name=>list.getByRole("checkbox",{name,exact:true}),here=()=>nav.locator("[aria-current=page]").allInnerTexts();
  await p.goto(base+"/research/resources");await customize.waitFor();
  // The pin stands right above the line over Profile and Settings (AUS-305).
  assert(await customize.locator("svg.lucide-pin").count());assert(await nav.getByRole("link",{name:"Resources",exact:true}).locator("svg.lucide-layout-grid").count());
  {const own=nav.getByRole("link",{name:signed?"Profile":"Settings",exact:true}),[a,b]=await Promise.all([customize.boundingBox(),own.boundingBox()]);assert(b.y-a.y-a.height>=0&&b.y-a.y-a.height<=16,`${a.y+a.height} ${b.y}`);assert((await nav.getByRole("link").last().innerText()).trim()==="Settings");}
  const main=await nav.getByRole("link").count();
  // Keyboard: open, reach the first choice, pin it, close, and be back on the button.
  await customize.focus();await p.keyboard.press("Enter");await list.waitFor();await p.keyboard.press("Tab");
  assert(await pin("Two passages").evaluate(el=>el===document.activeElement));await p.keyboard.press("Space");assert.equal(await nav.getByRole("link",{name:"Two passages",exact:true}).count(),1);
  for(const name of ["Timeline","Maps","Encyclopedia","Topics"])await pin(name).click();
  await list.getByText("5 of 5",{exact:true}).waitFor();assert(await pin("Related passages").isDisabled(),"a sixth cannot be pinned");assert.equal(await nav.getByRole("link").count(),main+5);
  const box=await list.boundingBox(),button=await customize.boundingBox();assert(box.x>=button.x+button.width||box.x+box.width<=button.x,"the sidebar stays in view");assert(box.x>=0&&box.y>=0&&box.x+box.width<=1280&&box.y+box.height<=850,JSON.stringify(box));
  assert((await list.locator("label").evaluateAll(all=>all.map(el=>el.getBoundingClientRect().height))).every(height=>height>=44));
  if(process.env.DRASHX_SHOTS)await p.screenshot({path:`${process.env.DRASHX_SHOTS}/pins-${signed?"member":"guest"}-${theme}-${dir}.png`});
  await pin("Two passages").click();await list.getByText("4 of 5",{exact:true}).waitFor();assert(!await pin("Related passages").isDisabled());
  await p.keyboard.press("Escape");await list.waitFor({state:"hidden"});assert(await customize.evaluate(el=>el===document.activeElement),"focus returns to the button");
  // A pin opens its page and is the one place marked as current; the pins survive a reload.
  await nav.getByRole("link",{name:"Timeline",exact:true}).click();await p.getByRole("heading",{name:"Timeline",exact:true}).waitFor();
  await p.waitForFunction(()=>[...document.querySelectorAll('nav[aria-label="Workspace navigation"] [aria-current=page]')].some(el=>el.getClientRects().length&&el.textContent.trim()==="Timeline"));
  assert.deepEqual((await here()).map(text=>text.trim()),["Timeline"]);
  await p.reload();await nav.getByRole("link",{name:"Encyclopedia",exact:true}).waitFor();assert.equal(await nav.getByRole("link").count(),main+4);
  // Escape in the list leaves an open sidebar open.
  await p.getByRole("button",{name:"Expand sidebar",exact:true}).click();await customize.click();await list.waitFor();await p.keyboard.press("Escape");await list.waitFor({state:"hidden"});await p.getByRole("button",{name:"Collapse sidebar",exact:true}).waitFor();
  if(process.env.DRASHX_SHOTS)await p.screenshot({path:`${process.env.DRASHX_SHOTS}/pins-open-${signed?"member":"guest"}-${theme}-${dir}.png`});
  // Phones and tablets keep their own navigation.
  for(const width of [390,768]){await p.setViewportSize({width,height:850});assert.equal(await p.getByRole("button",{name:"Pin resources to sidebar",exact:true}).filter({visible:true}).count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  assert.deepEqual(errors,[]);await c.close();console.log(signed?"signed in":"guest",theme,dir,"pin, limit, keyboard, current page, reload PASS");
 }
}else if(activeResearchFixture){
 for(const width of [390,1280]){
  createdFixtureProjects=[];
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const header=name=>p.getByRole("button",{name:"Project menu, current: "+name,exact:true}).filter({visible:true});
  const research=async()=>{await p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}).getByRole("link",{name:"Resources",exact:true}).click();await p.getByRole("heading",{name:"Resources",exact:true}).waitFor();};
  const region=()=>p.getByRole("region",{name:"Project research",exact:true});
  async function selected(name,slug,maps=true){
   await header(name).waitFor();await region().getByRole("heading",{name:"Project research · "+name,exact:true}).waitFor();
   assert.equal(await region().getByRole("link",{name:"Project timelines",exact:true}).getAttribute("href"),"/projects/"+slug+"/timelines");
   assert.equal(await region().getByRole("link",{name:"Project maps",exact:true}).count(),maps?1:0);
   if(maps)assert.equal(await region().getByRole("link",{name:"Project maps",exact:true}).getAttribute("href"),"/projects/"+slug+"/maps");
   assert.equal(await region().locator("a").evaluateAll((els,slug)=>els.every(e=>e.getAttribute("href").startsWith("/projects/"+slug+"/")),slug),true);
  }
  await p.goto(base+"/projects/search-fixture/commentary/joel/2");
  await header("Search fixture").waitFor();await p.waitForFunction(()=>document.cookie.includes("search-fixture~joel~2"));
  await research();await selected("Search fixture","search-fixture");
  // Switch by Details, not a reader, so the old verse resume cookie deliberately remains A.
  await header("Search fixture").click();
  const menu=p.getByRole("dialog",{name:"Projects",exact:true});
  await menu.getByRole("link",{name:"View details for Second fixture",exact:true}).click();
  await p.waitForURL(u=>u.pathname==="/projects/second-fixture");await header("Second fixture").waitFor();
  assert(await p.evaluate(()=>document.cookie.includes("search-fixture~joel~2")),"last reader is still the old project");
  await research();await selected("Second fixture","second-fixture",false);
  await p.reload();await selected("Second fixture","second-fixture",false);
  async function relatedThenCommentary(slug){
   await p.getByRole("link",{name:/Related passages/}).click();
   const search=p.getByRole("searchbox",{name:"Verse"});await search.fill("Isaiah 13:6");await search.press("Enter");
   const result=p.locator('main a[href="/read/joel/2?v=11&resume=0"]').first();await result.waitFor();await result.click();
   await p.waitForURL(u=>u.pathname==="/read/joel/2"&&u.searchParams.get("resume")==="0");
   await p.getByRole("button",{name:/Open commentary for .*2:11/}).first().click();
   await p.waitForURL(u=>u.pathname===`/projects/${slug}/commentary/joel/2`&&u.searchParams.get("v")==="11"&&u.searchParams.get("openCommentary")==="1");
   if(width<768)await p.getByRole("dialog",{name:"Commentary"}).waitFor();
   await p.getByRole("button",{name:/Add commentary/}).filter({visible:true}).first().waitFor();
   assert.equal(await p.getByText("Start a project to write commentary and edit the translation.",{exact:true}).filter({visible:true}).count(),0);
  }
  // Reproduce owner's exact Resources → Related passages → result → verse commentary on an existing project.
  await relatedThenCommentary("second-fixture");
  await p.goto(base+"/projects/new");
  await p.getByRole("textbox",{name:"Project name"}).fill("Fresh fixture");
  await p.getByRole("button",{name:"Create project",exact:true}).click();
  await p.waitForURL(u=>u.pathname==="/projects/fresh-fixture");await header("Fresh fixture").waitFor();
  assert.equal(createdFixtureProjects.length,1);
  await research();await selected("Fresh fixture","fresh-fixture",true);
  // The same deep-link sequence after fresh project creation.
  await relatedThenCommentary("fresh-fixture");
  assert.deepEqual(errors,[]);await c.close();console.log(width+"px stale reader vs project details, Resources revisit/reload, project creation and same-verse commentary PASS");
 }
 const visitor=await browser.newPage({viewport:{width:390,height:850}});
 await visitor.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await visitor.goto(base+"/research/resources");assert.equal(await visitor.getByRole("region",{name:"Project research"}).count(),0);
 await visitor.goto(base+"/read/joel/2?resume=0&v=3");await visitor.getByRole("button",{name:/Open commentary for .*2:3/}).first().click();
 await visitor.getByRole("link",{name:"Create project",exact:true}).filter({visible:true}).waitFor();
 await visitor.close();console.log("guest project research hidden and create-project commentary prompt preserved PASS");
}else if(process.argv.includes("--project-resume")){
 for(const [width,colorScheme] of [[390,"dark"],[1280,"light"]]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(25000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const workspace=()=>p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
  const editor=()=>workspace().getByRole("link",{name:"Editor",exact:true});
  async function research(){
   await workspace().getByRole("link",{name:"Resources",exact:true}).press("Enter");
   await p.getByRole("heading",{name:"Resources",exact:true}).waitFor();
  }
  const current="/projects/second-fixture/commentary/joel/2";
  try{
   await p.goto(base+"/projects/search-fixture/commentary/joel/2");
   await p.locator('[data-reader-sticky-header][data-reader-header-key="joel:2"]').first().waitFor();
   await p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true}).click();
   await p.getByRole("dialog",{name:"Projects",exact:true}).getByRole("link",{name:"Second fixture",exact:true}).click();
   await p.waitForURL(u=>u.pathname===current);
   await p.waitForFunction(()=>document.cookie.split("; ").some(x=>x.startsWith("dx-project-")&&x.includes("second-fixture~joel~2")));
   await research();
   assert.equal(await editor().getAttribute("href"),current,"Editor must resume the actual just-opened project passage, not stale server props");
   console.log(width,colorScheme,"reactive Editor target",await editor().getAttribute("href"));
   await editor().press("Enter");await p.waitForURL(u=>u.pathname===current);
   await p.goto(base+current+"?v=3-5");
   await p.waitForFunction(()=>document.cookie.split("; ").some(x=>x.startsWith("dx-project-")&&x.includes("second-fixture~joel~2~3~5")));
   await research();
   assert.equal(await editor().getAttribute("href"),current+"?v=3-5");
   await p.reload();await p.getByRole("heading",{name:"Resources",exact:true}).waitFor();
   assert.equal(await editor().getAttribute("href"),current+"?v=3-5","Reload retains explicit passage range");
   await editor().press("Enter");await p.waitForURL(u=>u.pathname===current&&u.searchParams.get("v")==="3-5");
   assert.deepEqual(errors,[]);
   console.log(width,colorScheme,"same-passage project switch, Research roundtrip, explicit range and reload PASS");
  }finally{await c.close();}
 }
}else if(process.argv.includes("--resources-hydration")){
 // The request-personalized reading-tools list must hydrate without React
 // recoveries, even on repeat cold loads with a different account's eligibility.
 for(const [width,colorScheme,userId,eligible] of [[390,"dark",jewish,true],[1280,"light",christian,true],[390,"light",Object.keys(accounts)[2],false],[1280,"dark",null,false]]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(userId)await c.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  try{
   for(let repeat=0;repeat<6;repeat++){
    await (repeat%2?p.reload():p.goto(base+"/research/resources"));
    const region=p.getByRole("region",{name:"Reading tools",exact:true});
    await region.getByRole("link",{name:/Offline reading/}).waitFor();
    await p.waitForTimeout(300);
    assert.equal(await region.count(),1);
    assert.equal(await region.getByRole("link",{name:/Verse of the day/}).count(),0);
    assert.deepEqual(errors,[],"Resources must hydrate without React recovery");
   }
   console.log(width,colorScheme,userId?"signed":"guest",eligible?"eligible":"ineligible","6 direct loads/reloads, single reading list, daily verse retired, zero pageerror PASS");
  }finally{await c.close();}
 }
}else if(process.argv.includes("--project-list-runtime")){
  // Build without Supabase, then serve with the disposable runtime API above.
  // The build-time NotConfigured view must never flash in the project list.
  for(const [width,colorScheme] of [[390,"dark"],[1280,"light"]]){
    const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    await c.route("**/*",async r=>{if(new URL(r.request().url()).origin!==base)return r.abort();if(r.request().resourceType()==="script")await sleep(180);return r.continue();});
    await c.addInitScript(()=>{window.staleConfigurationFrames=0;const observe=()=>{if([...document.querySelectorAll('main [role="status"]')].some(e=>e.getClientRects().length&&e.textContent.includes("Supabase is not configured")))window.staleConfigurationFrames++;};new MutationObserver(observe).observe(document,{subtree:true,childList:true,attributes:true});});
    const page=await c.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",error=>errors.push(error.message));
    for(const load of [()=>page.goto(base+"/projects",{waitUntil:"commit"}),()=>page.reload({waitUntil:"commit"})]){
      await load();await page.getByRole("heading",{name:"Projects",exact:true}).waitFor();
      await page.getByRole("link",{name:"Search fixture",exact:true}).waitFor();
      await page.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}).waitFor();
      await page.waitForTimeout(500);
      assert.equal(await page.evaluate(()=>window.staleConfigurationFrames),0,"build-time configuration warning must never be visible");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(errors,[],"project-list hydration must be error-free");
    }
    console.log(width,colorScheme,"project-list runtime configuration, cold load and refresh PASS");await c.close();
  }
}else if(process.argv.includes("--sepia-editor")){
  for(const width of [320,390,768,1280]){
   const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme:width<768?"dark":"light",reducedMotion:"reduce",serviceWorkers:"block"});
   await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
   await c.addInitScript(()=>{if(!localStorage.getItem("drashx-reader-prefs"))localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
   await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
   const page=await c.newPage(),errors=[];page.setDefaultTimeout(20000);page.on("pageerror",e=>errors.push(e.message));
   try{
    const href=base+"/projects/search-fixture/commentary/joel/3";
    await page.goto(href);await page.locator('[data-reader-sticky-header]:visible').first().waitFor();
    assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),"rgb(244, 239, 230)");
    const verse=page.locator('[data-reader-key="joel:3"] [data-studio-verse-card]').first();
    const trigger=verse.getByRole("button",{name:/Open commentary for/});await trigger.press("Enter");
    await page.getByText("Fixture commentary",{exact:true}).filter({visible:true}).first().waitFor();
    assert.equal(await verse.evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(239, 230, 213)");
    if(width<768){const panel=page.getByRole("dialog",{name:"Commentary",exact:true});await panel.waitFor();assert.equal(await panel.evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(251, 247, 240)");await panel.getByRole("button",{name:"Back to reader",exact:true}).click();await panel.waitFor({state:"hidden"});}
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.reload();await page.locator('[data-reader-sticky-header]:visible').first().waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");assert.deepEqual(errors,[]);
    console.log(width,"Sepia authenticated editor, actual commentary, warm selection/panel, reload, no overflow/pageerror PASS");
   }finally{await c.close();}
  }
}else if(process.argv.includes("--sticky-reader")){
  // Signed-in refresh regression: even before the independently streamed rail
  // mounts, the current route (from middleware) must suppress retired chrome.
  for(const width of [320,390,768,1280,1920]){
    const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,reducedMotion:"reduce",serviceWorkers:"block"});
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    await c.addInitScript(()=>{
      window.retiredHeaderFrames=0;
      const observe=()=>{const header=document.querySelector(".dx-site-header-frame");if(header&&[...header.querySelectorAll("[data-site-only-navigation]")].some(el=>el.getClientRects().length&&getComputedStyle(el).display!=="none"))window.retiredHeaderFrames++;};
      new MutationObserver(observe).observe(document,{subtree:true,childList:true,attributes:true});
    });
    const page=await c.newPage();page.setDefaultTimeout(20000);
    const target=base+"/projects/search-fixture/commentary/joel/1";
    await page.goto(target,{waitUntil:"commit"});
    const sticky=page.locator('[data-reader-sticky-header][data-reader-header-key="joel:1"]');
    await sticky.waitFor();
    await page.waitForFunction(()=>document.querySelector("[data-project-navigation]"));
    assert.equal(await page.evaluate(()=>window.retiredHeaderFrames),0,"retired top nav never appears");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const book=sticky.getByRole("button",{name:/Choose book and chapter:/});await book.click();
    const picker=page.locator('[role="dialog"],dialog[open]').filter({has:page.getByRole("button",{name:"Close book browser"})});
    await picker.waitFor();await picker.getByRole("heading",{name:"Yoel",exact:true}).waitFor();
    assert.equal(await picker.getByRole("button",{name:"Chapter 1",exact:true}).getAttribute("aria-current"),"location");
    for(const heading of ["Nevi'im","Tanakh","Judaism","All religions"]){
      assert.equal(await picker.getByRole("button",{name:"All religions",exact:true}).count(),0);
      await picker.getByRole("button",{name:"Go up one level"}).click();
      await picker.getByRole("heading",{name:heading,exact:true}).waitFor();
    }
    assert.equal(await picker.getByRole("button",{name:"Go up one level"}).count(),0);
    await page.keyboard.press("Escape");await picker.waitFor({state:"hidden"});
    assert(await book.evaluate(node=>node===document.activeElement));
    assert.equal(await page.getByRole("button",{name:"Page options",exact:true}).count(),0);
    await sticky.getByRole("button",{name:"Reader options",exact:true}).click();
    const options=page.getByRole("dialog",{name:"Reader options",exact:true});await options.waitFor();
    await page.keyboard.press("Escape");await options.waitFor({state:"hidden"});
    await sticky.getByRole("button",{name:/^Choose book and chapter: .+ 1$/}).click();
    await page.getByRole("button",{name:"Chapter 2",exact:true}).click();
    await page.waitForURL("**/projects/search-fixture/commentary/joel/2");
    await page.locator('[data-reader-sticky-header][data-reader-header-key="joel:2"]:visible').waitFor();
    await page.reload({waitUntil:"commit"});
    await page.locator('[data-reader-sticky-header][data-reader-header-key="joel:2"]:visible').waitFor();
    assert.equal(await page.evaluate(()=>window.retiredHeaderFrames),0);
    if(width===1280){
      numbering="english";
      await page.goto(base+"/projects/search-fixture/commentary/joel/2");
      const active=page.locator('[data-reader-sticky-header][data-reader-active="true"]:visible');
      await active.getByRole("button",{name:/^Choose book and chapter: .+ 2$/}).waitFor();
      await active.getByRole("button",{name:/^Choose book and chapter: .+ 2$/}).click();
      const dialog=page.getByRole("dialog",{name:"Yoel",exact:true});await dialog.waitFor();
      assert.equal(await dialog.getByRole("button",{name:"Chapter 4",exact:true}).count(),0);
      await dialog.getByRole("button",{name:"Chapter 3",exact:true}).click();
      await page.waitForURL(url=>url.pathname.endsWith("/joel/4"));
      await page.locator('[data-reader-sticky-header][data-reader-header-key="joel:4"]:visible').getByRole("button",{name:/^Choose book and chapter: .+ 3$/}).waitFor();
      numbering=undefined;
    }
    console.log(width,"signed-in sticky chapter options, project navigation and zero retired refresh frames PASS");
    await c.close();
  }
} else if(process.argv.includes("--resources-directory")){
 for(const [width,theme,signed] of [[320,"dark",false],[390,"light",true],[768,"dark",true],[1280,"light",true],[1280,"dark",false]]){
  const c=await browser.newContext({viewport:{width,height:820},isMobile:width<768,hasTouch:width<768,colorScheme:theme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(signed)await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+(signed?"/projects/search-fixture/commentary/genesis/1":"/browse"));
  const nav=page.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
  const library=nav.getByRole("link",{name:"Resources",exact:true});await library.waitFor();assert.equal(await library.getAttribute("href"),"/research/resources");
  if(width<768)await library.tap();else{await library.focus();await page.keyboard.press("Enter");}
  await page.waitForURL(url=>url.pathname==="/research/resources");
  const main=page.getByRole("main").filter({visible:true});
  await main.getByRole("heading",{name:"Resources",exact:true}).waitFor();
  assert.equal(await page.locator("footer:visible").count(),signed?0:1);
  assert.equal(await page.getByRole("button",{name:"Page options",exact:true}).filter({visible:true}).count(),0);assert.equal(await page.getByRole("button",{name:"Browse books",exact:true}).filter({visible:true}).count(),0);
  const hub=main.getByRole("list",{name:"Study tools"});
  assert.equal(await hub.getByRole("link",{name:"Books",exact:true}).getAttribute("href"),"/browse");
  assert.equal(await hub.getByRole("link",{name:/Two passages/}).getAttribute("href"),"/research/panels");
  assert.equal(await hub.getByRole("link",{name:"Resources",exact:true}).count(),0);
  assert(await hub.getByRole("link").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
  if(process.env.DRASHX_NAV_SHOTS)await page.screenshot({path:process.env.DRASHX_NAV_SHOTS+"/library-"+width+"-"+signed+".png"});
  await hub.getByRole("link",{name:"Books",exact:true}).click();
  await main.getByRole("heading",{name:"Books",exact:true}).waitFor();
  assert.equal(await main.getByRole("link",{name:/Encyclopedia|Strong’s concordance|Maps|Timeline|Offline reading|Verse of the day/}).count(),0);
  await main.getByRole("link",{name:"Back to Resources",exact:true}).click();
  await main.getByRole("heading",{name:"Resources",exact:true}).waitFor();
  assert.equal(await main.getByRole("list",{name:"Religions"}).count(),0);
  assert.equal(await main.getByRole("link",{name:/Judaism|Christianity|Islam|Latter Day Saints/}).count(),0);
  assert(await main.getByRole("list").getByRole("link").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
  assert.equal(await library.getAttribute("aria-current"),"page");assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(signed)await page.getByRole("button",{name:/^Project menu, current: Search fixture/}).filter({visible:true}).waitFor();
  await page.goto(base+"/library");await page.waitForURL(url=>url.pathname==="/research/resources");await hub.getByRole("link",{name:"Books",exact:true}).waitFor();
  await page.reload();await hub.getByRole("link",{name:"Books",exact:true}).waitFor();assert.equal(await library.getAttribute("aria-current"),"page");
  assert.deepEqual(errors,[]);await c.close();console.log(width,theme,signed?"signed":"guest","Direct Resources, Books, legacy redirect, back/reload, project context, 44px targets PASS");
 }
}else if(process.argv.includes("--delayed-interaction")){
 for(const [width,theme,delay] of [[320,"light",2000],[390,"dark",2000],[768,"light",2000],[1280,"dark",2000],[390,"light",0],[1280,"light",0]]){
  const mobile=width<768,c=await browser.newContext({viewport:{width,height:860},isMobile:mobile,hasTouch:mobile,colorScheme:theme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);
  const setProbe=async(selector,kind)=>p.evaluate(({selector,kind})=>{
   window.__probe={start:null,feedback:null,geometry:null,spinner:null,globalPill:false};
   const target=document.querySelector(selector);if(!target)throw Error("missing target "+selector);
   const measure=()=>{
    const el=document.querySelector(selector);if(!el||window.__probe.start===null)return;
    const globalPill=!!document.querySelector('[data-dx-route-skeleton=page]');
    if(globalPill)window.__probe.globalPill=true;
    if(document.querySelector('[data-dx-route-skeleton=panel]')&&window.__probe.spinner===null)window.__probe.spinner=performance.now()-window.__probe.start;
    const visible=kind==="route"?el.getAttribute("aria-busy")==="true":el.closest('[aria-busy="true"]');
    if(visible&&window.__probe.feedback===null){
      window.__probe.feedback=performance.now()-window.__probe.start;
      window.__probe.geometry=document.querySelector('main > p')?.getBoundingClientRect().y??null;
    }
   };
   target.addEventListener("click",()=>{window.__probe.start=performance.now();requestAnimationFrame(measure);},{capture:true,once:true});
   const mo=new MutationObserver(measure);mo.observe(document.body,{attributes:true,subtree:true,childList:true});
   setTimeout(()=>mo.disconnect(),8000);
  },{selector,kind});
  const results=[];
  // Every control of the header, the rail and the bottom bar stays on top of a placeholder, edge to edge.
  const clear=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll("header.sticky a,header.sticky button,[data-global-navigation] a,[data-global-navigation] button,[data-mobile-workspace-bar] a,[data-mobile-workspace-bar] button")].filter(el=>{
   const r=el.getBoundingClientRect();return r.width&&r.height&&r.top>=0&&r.bottom<=innerHeight&&[r.left+2,r.right-2].some(x=>document.elementFromPoint(x,r.top+r.height/2)?.closest("[data-dx-route-skeleton]"));}).map(el=>el.getAttribute("aria-label")||el.textContent)),[]);
  // The part a tab changes is drawn as loading: below the tabs, as wide as they are allowed to be, without covering them.
  const tabSkeleton=async tabs=>{
   const cover=p.locator("[data-dx-route-skeleton=panel]");await cover.waitFor();
   const [box,row]=await Promise.all([cover.boundingBox(),tabs.boundingBox()]);
   assert(box&&row&&box.y>=row.y+row.height-1&&box.y-row.y-row.height<4&&box.x>=0&&box.x+box.width<=width,JSON.stringify({box,row}));
   assert.equal(await cover.locator(".animate-spin").count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await clear();
   if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:`${process.env.DRASHX_NAV_SHOTS}/panel-skeleton-${width}-${theme}.png`});
  };
  await p.goto(base+"/projects/search-fixture?tab=people");const nav=p.getByRole("navigation",{name:"Project details sections"});await nav.waitFor();
  const tab=nav.getByRole("link",{name:"Settings",exact:true});
  const tabSelector='nav[aria-label="Project details sections"] a[href$="tab=settings"]';
  await p.route("**/projects/search-fixture?tab=settings*",async r=>{if(delay)await sleep(delay);await r.continue().catch(()=>{});});
  await setProbe(tabSelector,"route");const start=Date.now();
  if(mobile)await tab.tap();else{await tab.focus();await tab.press("Enter");}
  if(delay){
   await tabSkeleton(nav);assert.equal(await tab.getAttribute("aria-busy"),"true");assert.equal(await tab.getAttribute("aria-disabled"),"true");
   assert.equal(await p.locator(".route-pending-indicator").count(),0);
   const old=nav.getByRole("link",{name:"People",exact:true});assert.equal(await old.getAttribute("aria-current"),"page");
   assert.notEqual(await tab.getAttribute("aria-current"),"page");
  }
  await p.waitForURL(u=>u.searchParams.get("tab")==="settings");await nav.getByRole("link",{name:"Settings",exact:true}).waitFor();await p.locator("[data-dx-route-skeleton]").waitFor({state:"detached"});
  const routeProbe=await p.evaluate(()=>window.__probe);
  results.push({kind:"Project tab",feedbackMs:routeProbe.feedback,spinnerMs:routeProbe.spinner,completionMs:Date.now()-start});assert(!routeProbe.globalPill,"same-page tab never covers the whole page");if(delay){assert(routeProbe.feedback!==null&&routeProbe.feedback<=100,"Delayed project tab feedback exceeds 100ms");assert(routeProbe.spinner!==null&&routeProbe.spinner>=140,"skeleton flashed before delay");assert(Date.now()-start>=1800,"Delay fixture did not exercise a slow route");}else if(routeProbe.spinner!==null)assert(routeProbe.spinner>=140);
  await p.unroute("**/projects/search-fixture?tab=settings*");
  await p.goto(base+"/review?project=search-fixture");
  const modes=p.getByRole("navigation",{name:"Notification type"}),mention=modes.getByRole("link",{name:/^Social/});await mention.waitFor();
  const href=await mention.getAttribute("href"),modeSelector='nav[aria-label="Notification type"] a[href="'+href+'"]';
  await p.route("**"+href+"*",async r=>{if(delay)await sleep(delay);await r.continue().catch(()=>{});});
  await setProbe(modeSelector,"route");const startMode=Date.now();
  if(mobile)await mention.tap();else{await mention.focus();await mention.press("Enter");}
  if(delay){await tabSkeleton(modes);assert.equal(await mention.getAttribute("aria-busy"),"true");assert.notEqual(await mention.getAttribute("aria-current"),"page");}
  await p.waitForURL(u=>u.pathname==="/review"&&u.searchParams.get("tab")==="social");await mention.waitFor();await p.waitForFunction(()=>document.querySelector('nav[aria-label="Notification type"] a[aria-current="page"]')?.textContent?.includes("Social"));
  await p.locator("[data-dx-route-skeleton]").waitFor({state:"detached"});
  const modeProbe=await p.evaluate(()=>window.__probe);assert(!modeProbe.globalPill,"Review segmented filter never covers the whole page");if(delay){assert(modeProbe.feedback!==null&&modeProbe.feedback<=100);assert(modeProbe.spinner!==null&&modeProbe.spinner>=140);}else if(modeProbe.spinner!==null)assert(modeProbe.spinner>=140);
  results.push({kind:"Review segment",feedbackMs:modeProbe.feedback,spinnerMs:modeProbe.spinner,completionMs:Date.now()-startMode});await p.unroute("**"+href+"*");
  // A page whose own placeholder has not arrived yet: its shape is drawn over the old page, below the header and beside the rail.
  if(delay){
   await p.route(/\/projects(\?|$)/,async r=>{await sleep(delay);await r.continue().catch(()=>{});});
   await p.goto(base+"/projects/search-fixture?tab=people");const back=p.getByRole("link",{name:"Back to projects"}).filter({visible:true}).first();await back.waitFor();
   const pressed=Date.now();if(mobile)await back.tap();else await back.click();
   const cover=p.locator("[data-dx-route-skeleton=page]");await cover.waitFor({timeout:1500});const [box,head]=await Promise.all([cover.boundingBox(),p.locator("header.sticky:visible").first().boundingBox()]);
   assert(Math.abs(box.y-head.y-head.height)<2&&box.x>=0&&box.x+box.width<=width,JSON.stringify({box,head}));if(width===1280)assert(box.x>=56,"the rail stays in view");
   const bar=p.locator("[data-mobile-workspace-bar]").filter({visible:true});if(await bar.count())assert(box.y+box.height<=(await bar.boundingBox()).y+1,"the bottom bar stays in view");
   assert.equal(await cover.locator("main").count(),0);assert.equal(await p.locator("[data-dx-route-feedback] [role=status]").textContent(),"Opening page…");assert.equal(await p.locator("[data-dx-route-feedback] .animate-spin").count(),0);
   assert(await cover.locator(".skeleton-slot").first().evaluate(el=>getComputedStyle(el).opacity==="1"),"no blank moment before the bars");
   await clear();
   if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:`${process.env.DRASHX_NAV_SHOTS}/page-skeleton-${width}-${theme}.png`});
   await p.waitForURL(u=>u.pathname==="/projects");await p.getByRole("heading",{name:"Projects",exact:true}).filter({visible:true}).waitFor();await cover.waitFor({state:"detached"});
   results.push({kind:"New page",completionMs:Date.now()-pressed});await p.unroute(/\/projects(\?|$)/);
  }
  await p.goto(base+"/review?project=search-fixture");
  const sw=p.getByRole("switch",{name:"Current project only",exact:true});
  await sw.waitFor();const was=await sw.isChecked();
  const description=p.locator("main:visible > :last-child");const before=await description.boundingBox();assert(before);
  await p.route(/\/review\?.*_rsc/,async r=>{if(delay)await sleep(delay);await r.continue().catch(()=>{});});
  await setProbe('[role="switch"]',"filter");const startFilter=Date.now();
  if(mobile)await sw.tap();else{await sw.focus();await sw.press("Space");}
  if(delay){
   await p.waitForFunction(()=>document.querySelector('[role="switch"]')?.closest("[aria-busy=true]"));
   assert.equal(await sw.isChecked(),!was);assert.equal(await sw.isDisabled(),false);
   assert.equal(await p.getByRole("status").filter({hasText:"Updating notifications…"}).count(),1);
   const mid=await description.boundingBox();assert(mid);
   results.push({kind:"Review filter layout",deltaY:mid.y-before.y});assert(Math.abs(mid.y-before.y)<=1,"Pending filter feedback must not move the Review list");
  }
  await p.waitForURL(u=>u.search!=="?project=search-fixture");await p.waitForFunction(was=>document.querySelector('[role="switch"]')?.checked===!was,was);
  const filterProbe=await p.evaluate(()=>window.__probe);
  results.push({kind:"Review filter",feedbackMs:filterProbe.feedback,completionMs:Date.now()-startFilter});if(delay){assert(filterProbe.feedback!==null&&filterProbe.feedback<=100,"Delayed Review filter feedback exceeds 100ms");assert(Date.now()-startFilter>=1800,"Delay fixture did not exercise a slow filter");}
  console.log(JSON.stringify({width,theme,delay,results}));
  await c.close();
 }
}else if(process.argv.includes("--pricing-announcement")){
 for(const [width,theme,userId] of [[320,"light",null],[390,"dark",null],[430,"light",null],[768,"dark",null],[1280,"light",null],[320,"dark",jewish],[1280,"dark",jewish]]){
  const mobile=width<768,c=await browser.newContext({viewport:{width,height:860},isMobile:mobile,hasTouch:mobile,colorScheme:theme});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(userId)await c.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);await p.goto(base+"/pricing");
  await p.getByRole("heading",{name:"Pricing",exact:true}).waitFor();
  const main=p.getByRole("main"),copy=await main.innerText();
  for(const phrase of ["$0","$12","$120","Save $24","$10/month","2 months free","Per author","not each project","50,000 characters per article","150,000 characters per article","planned limits once Pro launches","No billing or new export limits are active today","Two formatted book PDF exports per month","Created with DrashX credit page","Editable Word (.docx) export stays free"])assert(copy.includes(phrase),phrase+" missing");
  assert.equal(await main.locator("form, button, input, [role=button]").count(),0,"Announced pricing does not start signup or checkout");
  const browse=main.getByRole("link",{name:"Browse the texts",exact:true});await browse.waitFor();const b=await browse.boundingBox();assert(b&&b.height>=44&&b.width>=44);
  assert.equal(await browse.getAttribute("href"),"/browse");assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await browse.focus();assert(await browse.evaluate(el=>document.activeElement===el));
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/pricing-${width}-${theme}-${userId?"signed":"guest"}.png`,fullPage:true});
  await c.close();console.log(width,theme,userId?"member":"guest","announced per-author monthly/annual, exact savings, planned limits, no billing or waitlist intake PASS");
 }
}else if(process.argv.includes("--sections-label")){
 // #434 / #332: compact but recognizable alternate library link. Exercise
 // the actual Browse route and empty section catalog with guest/member roles.
 for(const [width,theme,userId] of [[320,"light",null],[320,"dark",null],[390,"light",null],[390,"dark",null],[430,"light",null],[768,"dark",null],[1280,"light",null],[1280,"dark",null],[320,"dark",jewish],[390,"light",jewish],[1280,"dark",jewish]]){
  const mobile=width<768,c=await browser.newContext({viewport:{width,height:860},isMobile:mobile,hasTouch:mobile,colorScheme:theme});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(userId)await c.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);await p.goto(base+"/browse");
  const title=p.getByRole("heading",{name:"Books",exact:true}),action=p.getByRole("link",{name:"Works by section",exact:true});
  await title.waitFor();await action.waitFor();assert.equal(await action.count(),1);assert.equal(await action.getAttribute("href"),"/read/sections");
  assert.equal((await action.innerText()).trim(),width<640?"Sections":"Works by section","the link shows words, not only an icon");
  const t=await title.boundingBox(),a=await action.boundingBox();assert(t&&a&&a.width>=44&&a.height>=44);
  assert(t.height<=36,"Browse title retains one line");assert(Math.abs(t.y+t.height/2-a.y-a.height/2)<=2,"Secondary link stays on the title row");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/sections-label-${width}-${theme}-${userId?"signed":"guest"}.png`});
  if(mobile)await action.tap();else{await action.focus();assert(await action.evaluate(el=>document.activeElement===el));await action.press("Enter");}
  await p.waitForURL(u=>u.pathname==="/read/sections");await p.getByRole("heading",{name:"Section reader",exact:true}).waitFor();
  await p.getByText("No section-based works are available yet.",{exact:true}).waitFor();
  await p.getByRole("link",{name:"Back to Books",exact:true}).click();await title.waitFor();
  await p.goto(base+"/browse/tanakh/torah/genesis");await p.getByRole("heading",{name:"Genesis",exact:true}).waitFor();
  assert.equal(await p.getByRole("link",{name:"Works by section",exact:true}).count(),0);
  await p.getByRole("link",{name:"Genesis 1",exact:true}).waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await c.close();console.log(width,theme,userId?"member":"guest","visible Sections label, title geometry, single accessible action, actual empty destination/back and chapter path PASS");
 }
}else if(focusFixture){
 for(const width of [390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===768?"dark":"light"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);const p=await c.newPage();p.setDefaultTimeout(15000);
  await p.goto(base+"/projects/search-fixture?tab=people");await p.getByRole("navigation",{name:"Project details sections"}).waitFor();const tab=p.getByRole("navigation",{name:"Project details sections"}).getByRole("link",{name:"Settings",exact:true});await p.route("**/projects/search-fixture?tab=settings*",async r=>{await sleep(1400);await r.continue();});await tab.click();await p.locator("[data-dx-route-skeleton=panel]").waitFor({timeout:2500});assert.equal(await tab.getAttribute("aria-busy"),"true");await p.waitForURL(u=>u.searchParams.get("tab")==="settings");await p.unroute("**/projects/search-fixture?tab=settings*");
  if(width>=1280){const frame=await p.locator(".dx-site-header-frame").boundingBox(),parent=await p.locator(".dx-site-header-frame").evaluate(e=>e.parentElement.getBoundingClientRect().width);assert(frame&&Math.abs(frame.width-parent)<=2);}
  const trigger=p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true});await trigger.click();const picker=p.getByRole("dialog",{name:"Projects",exact:true});await picker.getByRole("heading",{name:"Current project"}).waitFor();await picker.getByRole("heading",{name:"Switch project"}).waitFor();assert.equal(await picker.locator("[data-current-project=search-fixture] [aria-current=true]").count(),1);assert.equal(await picker.getByRole("link",{name:"Search fixture",exact:true}).count(),0);await picker.getByRole("link",{name:"Project manager",exact:true}).waitFor();await p.keyboard.press("Escape");
  await p.goto(base+"/browse");await p.getByRole("heading",{name:"Christianity",exact:true}).waitFor();assert.equal(await p.getByRole("navigation",{name:"Filter by religion"}).count(),0);
  for(const name of ["Strong’s concordance","Encyclopedia","Maps","Timeline"])assert.equal(await p.getByRole("link",{name,exact:true}).filter({visible:true}).count(),0);
  assert.equal(await p.getByRole("link",{name:"Verse of the day",exact:true}).count(),0);
  await p.getByRole("link",{name:"Back to religions"}).click();await p.getByRole("list",{name:"Religions"}).waitFor();assert.equal(await p.getByRole("link",{name:"Verse of the day",exact:true}).filter({visible:true}).count(),0);await p.goto(base+"/research/resources");assert.equal(await p.getByRole("link",{name:/Verse of the day/}).count(),0);
  await p.goto(base+"/projects/search-fixture/commentary/genesis/1");await p.locator("[data-reader-sticky-header]").getByRole("button",{name:"Reader options",exact:true}).click();const readerOptions=p.getByRole("dialog",{name:"Reader options"});await readerOptions.waitFor();
  assert.equal(await readerOptions.getByRole("group",{name:"Layout",exact:true}).count(),width<1024?0:1);await p.keyboard.press("Escape");assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();console.log(width,"grouped project selector, authenticated header, project religion, valid layout controls PASS");
 }
}else if(process.argv.includes("--browse-religion")){
 // Browse texts (#448): where it opens for each kind of reader, and that looking elsewhere is temporary.
 const cases=[
  [["Christianity","","judaism"],"Judaism","light","ltr",1280],
  [["Judaism","",null],"Judaism","dark","ltr",390],
  [["Christianity","Baptist",null],"Christianity","light","rtl",768],
  [["Buddhism","",null],null,"dark","rtl",320],
  [["","",null],null,"light","ltr",1280],
  [null,null,"light","ltr",390],
  [["Islam","Sunni",null],"Islam","light","ltr",320],[["Christianity","Latter-day Saint",null],"Latter Day Saints","dark","ltr",1280],
 ];
 for(const [who,opens,theme,dir,width] of cases){
  browseReligion=who;const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<1024,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  const writes=[];await c.route("**/*",r=>{const q=r.request();if(q.method()!=="GET"&&!q.url().includes("/_next/"))writes.push(q.method()+" "+new URL(q.url()).pathname);return new URL(q.url()).origin===base?r.continue():r.abort();});
  if(who)await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  if(dir==="rtl")await c.addInitScript(()=>{document.addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";});});
  const p=await c.newPage();p.setDefaultTimeout(15000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const religions=p.getByRole("list",{name:"Religions"}).filter({visible:true}),collections=name=>p.getByRole("list",{name:name+" collections"}).filter({visible:true});
  const plain=async()=>{assert.equal(await p.getByRole("navigation",{name:"Filter by religion"}).count(),0);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no sideways scroll");};
  const start=async()=>{if(opens){await p.getByRole("heading",{name:opens,exact:true}).filter({visible:true}).waitFor();await collections(opens).waitFor();assert.equal(await religions.count(),0);}else await religions.waitFor();await plain();};
  await p.goto(base+"/browse");await start();await p.reload();await start();
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:`${process.env.DRASHX_NAV_SHOTS}/browse-${who?opens??"none":"guest"}-${width}.png`});
  if(opens){
   // One way back to the religions, then another religion, without changing any setting.
   const back=p.getByRole("main").filter({visible:true}).getByRole("link",{name:/^Back to /}).filter({visible:true});assert.equal(await back.count(),1);assert.equal(await back.getAttribute("aria-label"),"Back to religions");const box=await back.boundingBox();assert(box.width>=44&&box.height>=44);
   await back.click();await religions.waitFor();assert.equal(new URL(p.url()).search,"?tradition=all");await p.reload();await religions.waitFor();await p.waitForFunction(d=>(document.documentElement.dir||"ltr")===d,dir);
   assert.deepEqual(await back.evaluateAll(all=>all.map(el=>el.getAttribute("aria-label"))),["Back to Resources"]);const now=await back.boundingBox();assert(Math.abs(now.x-box.x)<1&&Math.abs(now.y-box.y)<1,"the arrow stays in place");
  }
  const other=opens==="Judaism"?"Christianity":"Judaism";
  await religions.getByRole("link",{name:other,exact:true}).click();await p.waitForURL(url=>url.pathname==="/browse/"+other.toLowerCase());await p.getByRole("heading",{name:other,exact:true}).filter({visible:true}).waitFor();await plain();
  await p.goBack();await religions.waitFor();
  // Direct links open what they name, at every level, for everyone.
  for(const [path,heading] of [["/browse/judaism","Judaism"],["/browse/christianity","Christianity"],["/browse/tanakh/torah","Torah"],["/browse/tanakh/torah/genesis","Genesis"]]){await p.goto(base+path);await p.getByRole("heading",{level:1,name:heading}).filter({visible:true}).waitFor();await plain();}
  await p.goto(base+"/browse");await start();
  assert.deepEqual(writes.filter(w=>!w.includes("/api/")),[],"browsing changes no setting");assert.deepEqual(errors,[]);
  await c.close();console.log(width,theme,dir,who?JSON.stringify(who):"guest","opens on",opens??"every religion","and back, refresh, direct links PASS");
 }
}else if(process.argv.includes("--mobile-avatar")){
 const beard={...startingAvatar,hat:"fedora",beard:"bushy",mustache:"classic",glasses:"round",outfitColor:"red",background:"blue"};
 const crown={...startingAvatar,face:"slim",hair:"long-waves",hat:"tiara",outfitColor:"green",background:"gray"};
 const veil={...startingAvatar,face:"slim",hat:"long-tichel",hatColor:"plum",outfit:"tallit",extra:"angel-wings"};
 for(const [width,height,theme,look] of [[320,720,"light",beard],[360,800,"light",beard],[390,850,"dark",beard],[430,860,"sepia",crown],[430,860,"light",veil],[844,390,"dark",crown],[390,850,"light",null]]){
  railAvatar=look;
  const c=await browser.newContext({viewport:{width,height},deviceScaleFactor:3,hasTouch:true,isMobile:true,colorScheme:theme==="dark"?"dark":"light",reducedMotion:"reduce",serviceWorkers:"block"});
  if(theme==="sepia")await c.addInitScript(()=>{localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const faults=[],requests=[];p.on("pageerror",e=>faults.push(e.message));p.on("request",r=>{const path=new URL(r.url()).pathname;if(path.startsWith("/avatars/"))requests.push(path);});
  try{
   const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}),profile=nav.getByRole("button",{name:"Profile",exact:true});
   const verify=async active=>{
    await nav.waitFor();await profile.waitFor();
    assert.equal(await profile.getAttribute("aria-label"),"Profile","avatar cannot change the Profile accessible name");
    if(active){
     await p.waitForFunction(()=>document.querySelector('[data-mobile-workspace-bar] button[title="Profile"]')?.getAttribute("aria-current")==="page");
     assert.equal(await profile.getAttribute("aria-current"),"page");
     assert.notEqual(await profile.evaluate(el=>getComputedStyle(el).backgroundColor),"rgba(0, 0, 0, 0)","selected pill, not portrait, carries active state");
    }else assert.equal(await profile.getAttribute("aria-current"),null);
    const portrait=profile.locator('[data-avatar="custom"]');
    if(look){
     await portrait.waitFor();
     await portrait.evaluate(img=>img.decode());
     const box=await portrait.boundingBox();
     assert(box&&box.width===24&&box.height===24,"balanced 24px square head-only portrait "+JSON.stringify(box));
     const glyph=await nav.getByRole("link",{name:"Articles",exact:true}).locator("svg").first().boundingBox(),host=await profile.boundingBox();
     assert(glyph&&box&&host&&box.height<=glyph.height*1.2,"avatar no more than 20% larger than a neighboring 20px glyph");
     assert(Math.abs(box.x+box.width/2-host.x-host.width/2)<=1&&Math.abs(box.y+box.height/2-host.y-host.height/2)<=1,"head remains centered within unchanged touch target");
     assert.equal(await portrait.getAttribute("src"),avatarSrc(look,"navigation"));assert.match(await portrait.getAttribute("src"),/-nav2\.svg$/u);
     assert.equal(await portrait.getAttribute("alt"),"");
     assert.deepEqual(await portrait.evaluate(img=>{const s=getComputedStyle(img);return [s.filter,s.opacity,s.backgroundColor,s.borderTopLeftRadius]}),["none","1","rgba(0, 0, 0, 0)","0px"],"portrait is full color and transparent in both states");
     // Both mounted rails use one immutable SVG URL, including the hidden desktop image.
     const all=await p.locator('[data-project-navigation] [data-avatar="custom"]').evaluateAll(images=>images.map(i=>i.getAttribute("src")));
     assert.equal(all.length,2);assert.deepEqual([...new Set(all)],[avatarSrc(look,"navigation")]);
    }else{
     assert.equal(await portrait.count(),0);const glyph=await profile.locator("svg").first().boundingBox();assert(glyph&&glyph.width===20&&glyph.height===20);
    }
    const bar=await nav.boundingBox(),tabs=await nav.locator(":scope > a,:scope > button").evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.width,r.height,r.x,r.y];}));
    assert(bar&&bar.height>=50&&bar.height<=56&&height-(bar.y+bar.height)>=7,"stable floating bar with bottom clearance");
    assert.equal(tabs.length,5);assert(tabs.every(([w,h])=>w>=44&&h>=44));assert(Math.max(...tabs.map(x=>x[0]))-Math.min(...tabs.map(x=>x[0]))<=1,"five symmetric hit targets");
    const badge=nav.locator('[data-review-badge="icon"]'),b=await badge.boundingBox(),profileBox=await profile.boundingBox();assert(b&&profileBox&&(width===360?profileBox.x+profileBox.width<b.x:b.x+b.width<profileBox.x),"review badge stays away from portrait");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));return tabs;
   };
   await p.goto(base+"/projects/search-fixture");
   if(width===360)await p.evaluate(()=>document.documentElement.dir="rtl");
   const inactive=await verify(false);
   if(process.env.DRASHX_NAV_SHOTS)await nav.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/mobile-avatar-inactive-${width}-${theme}-${Boolean(look)}.png`});
   if(look){assert.deepEqual([...new Set(requests)],[avatarSrc(look,"navigation")],"one navigation SVG, no full-art request");assert.equal(requests.length,1,"shared nav SVG fetched once");}
   const notifications=nav.getByRole("link",{name:/^Notifications(?:,|$)/});
   await notifications.waitFor();await notifications.focus();
   await notifications.press("Shift+Tab");await p.keyboard.press("Tab");
   assert(await notifications.evaluate(e=>document.activeElement===e),"keyboard focus returns to Notifications");
   const hint=notifications.getByText("Notifications",{exact:true});assert.equal(await hint.evaluate(e=>getComputedStyle(e).opacity),"1","full keyboard hint is visible");
   const hintBox=await hint.boundingBox();
   assert(hintBox&&hintBox.x>=-1&&hintBox.x+hintBox.width<=width+1,"full notification keyboard hint fits");
   await profile.focus();await profile.press("Enter");const sheet=p.getByRole("dialog",{name:"Profile",exact:true});await sheet.waitFor();
   const profileNav=sheet.getByRole("navigation",{name:"Profile navigation"});
   for(const name of ["View profile","Account","Settings"])await profileNav.getByRole("link",{name,exact:true}).waitFor();
   if(look){const regular=sheet.getByRole("link",{name:"View profile",exact:true}).locator('[data-avatar="custom"]');await regular.waitFor();assert.equal(await regular.getAttribute("src"),avatarSrc(look),"full avatar retained outside the icon bar");const full=await regular.boundingBox();assert(full&&full.width===28&&full.height===28,"profile sheet keeps its 28px full portrait");}
   await p.keyboard.press("Escape");await sheet.waitFor({state:"hidden"});await p.waitForFunction(()=>document.activeElement===document.querySelector('[data-mobile-workspace-bar] button[title="Profile"]'));
   await p.goto(base+"/profile/view");if(width===360)await p.evaluate(()=>document.documentElement.dir="rtl");let active;try{active=await verify(true);}catch(e){console.log("HEAD AVATAR ACTIVE DIAGNOSTIC",p.url(),await p.locator('[data-mobile-workspace-bar] button').evaluateAll(nodes=>nodes.map(n=>({title:n.title,current:n.getAttribute("aria-current"),html:n.outerHTML.slice(0,350)}))),faults);throw e;}
   assert.deepEqual(active,inactive,"active profile does not move or resize the bar");
   if(!look){
    await p.evaluate(avatar=>window.dispatchEvent(new CustomEvent("dx-avatar-saved",{detail:{avatar}})),beard);
    await profile.locator('[data-avatar="custom"]').waitFor();assert.equal(await profile.getAttribute("aria-label"),"Profile");
    await p.evaluate(()=>window.dispatchEvent(new CustomEvent("dx-avatar-saved",{detail:{avatar:null}})));
    await profile.locator('[data-avatar="custom"]').waitFor({state:"detached"});assert.equal(await profile.getAttribute("aria-label"),"Profile");
    await profile.tap();await sheet.waitFor();await sheet.getByRole("link",{name:"Account",exact:true}).waitFor();await sheet.getByRole("button",{name:"Close navigation",exact:true}).tap();await sheet.waitFor({state:"hidden"});
   }
   if(theme==="sepia")assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),"sepia");assert.deepEqual(faults,[]);
   if(process.env.DRASHX_NAV_SHOTS)await nav.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/mobile-avatar-${width}-${theme}-${Boolean(look)}.png`});
   console.log(width,height,theme,look?"custom":"default","24px transparent head-only SVG, active/inactive, shared request, keyboard, target geometry PASS");
  }finally{await c.close();}
 }
 for(const width of [320,360,390]){
  const c=await browser.newContext({viewport:{width,height:800},hasTouch:true,isMobile:true});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();await p.goto(base+"/read/joel/3");
  const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}),more=nav.getByRole("button",{name:"More",exact:true});
  await more.waitFor();assert.equal(await more.getAttribute("aria-label"),"More");
  await more.tap();const sheet=p.getByRole("dialog",{name:"More",exact:true});await sheet.waitFor();
  for(const name of ["Create project","Settings","Log in"])await sheet.getByRole("link",{name,exact:true}).waitFor();
  await sheet.getByRole("button",{name:"Close navigation",exact:true}).tap();await sheet.waitFor({state:"hidden"});await c.close();console.log(width,"guest More stable accessible name and touch destinations PASS");
 }
 assert.equal(profileWrites,0,"navigation never saves a profile recipe");
 }else if(wideReaderFixture){
 for(const [width,scale,colorScheme,dir] of [[320,100,"light","ltr"],[390,100,"dark","ltr"],[768,100,"light","ltr"],[1280,100,"dark","ltr"],[1440,100,"light","ltr"],[1600,100,"dark","ltr"],[1920,100,"light","ltr"],[720,200,"light","ltr"],[1440,200,"dark","ltr"],[1440,200,"light","rtl"]].filter(([width,scale])=>!process.env.DRASHX_TEST_WIDTH||width===Number(process.env.DRASHX_TEST_WIDTH)&&scale===Number(process.env.DRASHX_TEST_SCALE??200))){
  const c=await browser.newContext({viewport:{width,height:950},colorScheme,hasTouch:width<768,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  try{
   await p.goto(base+"/projects/search-fixture/commentary/joel/2?v=3");
   const content=p.locator("[data-reader-content]").first();await content.waitFor();
   await p.evaluate(({scale,dir})=>{document.documentElement.style.fontSize=scale+"%";document.documentElement.dir=dir;},{scale,dir});
   const trigger=p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true});
   await trigger.waitFor();const geometry=await trigger.evaluate(el=>{
    const b=el.getBoundingClientRect(), badge=el.querySelector("[data-project-badge]").getBoundingClientRect(),chevron=el.querySelector("svg.lucide-chevron-down")?.getBoundingClientRect();
    return {trigger:b.toJSON(),badge:badge.toJSON(),chevron:chevron?.toJSON(),rootWidth:document.documentElement.scrollWidth,viewport:innerWidth};
   });
   console.log(width,scale,dir,JSON.stringify(geometry));
   assert(geometry.badge.left>=geometry.trigger.left-1&&geometry.badge.right<=geometry.trigger.right+1,"project artwork fits target");
   if(geometry.chevron){assert(geometry.chevron.left>=geometry.trigger.left-1&&geometry.chevron.right<=geometry.trigger.right+1,"chevron fits target");assert(geometry.badge.right<=geometry.chevron.left+1||geometry.chevron.right<=geometry.badge.left+1,"no artwork/chevron overlap");}
   assert(geometry.rootWidth<=geometry.viewport,"no page overflow");
   await trigger.press("Enter");const menu=p.getByRole("dialog",{name:"Projects",exact:true});await menu.waitFor();
   const box=await menu.boundingBox();assert(box&&box.x>=-1&&box.x+box.width<=width+1,"menu within viewport");
   await p.keyboard.press("Escape");await menu.waitFor({state:"hidden"});
   await p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Project menu, current: Search fixture");
   const sticky=p.locator("[data-reader-sticky-header]:visible").first();
   const optionsTrigger=sticky.getByRole("button",{name:"Reader options",exact:true});
   await optionsTrigger.click();const options=p.getByRole("dialog",{name:"Reader options",exact:true});await options.waitFor();
   const layout=options.getByRole("group",{name:"Layout",exact:true});
   assert.equal(await layout.count(),width>=1024?1:0,"only eligible parallel layout choices");
   if(width>=1024){
    await layout.getByRole("button",{name:"Side by side",exact:true}).click();await p.waitForFunction(()=>document.querySelector("[data-reader-content]")?.getAttribute("data-reader-layout")==="parallel");
    await layout.getByRole("button",{name:"Stacked",exact:true}).click();await p.waitForFunction(()=>document.querySelector("[data-reader-content]")?.getAttribute("data-reader-layout")==="stacked");
   }
   await p.keyboard.press("Escape");await options.waitFor({state:"hidden"});
   if(width>=768){
    const panel=p.locator("[data-reader-workspace] > aside");const toggle=panel.getByRole("button",{name:/^(Expand|Collapse) commentary$/});
    await toggle.waitFor();const wasOpen=await toggle.getAttribute("aria-expanded");
    const before=await content.boundingBox(),beforePane=await content.locator("..").boundingBox();
    await toggle.click();await p.waitForFunction(old=>document.querySelector("[data-reader-workspace] > aside button[data-expand-collapse]")?.getAttribute("aria-expanded")!==old,wasOpen);
    const after=await content.boundingBox(),afterPane=await content.locator("..").boundingBox();
    assert(before&&after&&beforePane&&afterPane&&Math.abs(beforePane.width-afterPane.width)>10,"workspace allocates space to opened/closed commentary");
    const [opened,openPane]=wasOpen==="true"?[before,beforePane]:[after,afterPane];
    assert(opened.width<=openPane.width+1&&opened.width>=openPane.width*.85,"open commentary uses available reading width without huge gutters");
    console.log(width,scale,"reading width / allocated pane before/after",before.width,beforePane.width,after.width,afterPane.width);
    await toggle.click();
   }
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await trigger.click();await menu.getByRole("link",{name:"Second fixture",exact:true}).click();await p.waitForURL(u=>u.pathname==="/projects/second-fixture/commentary/joel/2");
   await p.getByRole("button",{name:"Project menu, current: Second fixture",exact:true}).filter({visible:true}).waitFor();
   assert.deepEqual(errors,[]);console.log(width,scale,dir,"reader and menu switch PASS");
  }finally{await c.close();}
 }
}else if(process.argv.includes("--sidebar-edge")){
 for(const [width,theme,forced,userId,custom,height=860] of [[1280,"light","none",jewish,true],[1440,"dark","none",jewish,true],[1280,"light","active",jewish,false],[1280,"light","none",null,false],[390,"light","none",jewish,true],[1280,"dark","none",jewish,true,360]]){
  railAvatar=custom?(theme==="dark"?{...startingAvatar,face:"slim",hat:"veil",hatColor:"plum",hair:"long-waves",extra:"demon-wings"}:{...startingAvatar,hat:"fedora",beard:"bushy",glasses:"round",outfit:"suit"}):null;
  const context=await browser.newContext({viewport:{width,height},colorScheme:theme,forcedColors:forced,isMobile:width<768,hasTouch:width<768});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(userId)await context.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const p=await context.newPage();p.setDefaultTimeout(15000);
  await p.goto(base+(userId?"/projects/search-fixture":"/read/genesis/1"));
  const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});await nav.waitFor();
  const edge=p.locator('[data-expand-collapse="edge"]:visible');
  if(width<1280){assert.equal(await edge.count(),0);assert(await nav.getByRole("button",{name:userId?"Profile":"More",exact:true}).isVisible());
   const bar=await nav.boundingBox(),tabs=await nav.locator(":scope > a, :scope > button").evaluateAll(items=>items.map(item=>{const r=item.getBoundingClientRect();return {width:r.width,height:r.height,title:item.title,hint:getComputedStyle(item.lastElementChild).opacity};}));
   assert(bar&&bar.height<=56,"compact bar");assert.equal(tabs.length,userId?5:4);assert(tabs.every(tab=>tab.width>=44&&tab.height>=44&&tab.title&&tab.hint==="0"),"icons only, named, 44px");
   await context.close();console.log("Phone bottom navigation PASS");continue;}
  await edge.waitFor();assert.equal(await edge.getAttribute("aria-label"),"Expand sidebar");assert.equal(await edge.getAttribute("aria-expanded"),"false");
  const rail=userId?p.locator('[data-project-navigation="wide"]'):p.locator('[data-global-navigation]:visible');
  const shape=async()=>({rail:await rail.boundingBox(),edge:await edge.boundingBox()});
  const collapsed=await shape();assert(collapsed.rail&&collapsed.edge&&collapsed.rail.width===56&&collapsed.edge.width>=44&&collapsed.edge.height>=44);
  const rowGeometry=()=>nav.locator("ul > li > a, ul > li > button, :scope > div > a").evaluateAll(items=>items.map(el=>{const r=el.getBoundingClientRect();const icon=el.querySelector('[data-avatar="custom"], svg');const i=icon?.getBoundingClientRect();return {height:r.height,center:r.y+r.height/2,iconHeight:i?.height};}));
  const verifyUtilityGroup=async()=>{
   const profile=nav.getByRole("link",{name:"Profile",exact:true}),settings=nav.getByRole("link",{name:"Settings",exact:true});
   assert.equal(await profile.count(),1,"one Profile destination");assert.equal(await settings.count(),1,"one Settings destination");
   const [a,b]=await Promise.all([profile.boundingBox(),settings.boundingBox()]);
   assert(a&&b&&a.y>=0&&Math.abs(b.y-(a.y+a.height)-4)<=1&&Math.abs(height-(b.y+b.height))<=12,"Profile and Settings are adjacent and pinned to viewport bottom");
   assert(await profile.evaluate(el=>Boolean(el.parentElement.nextElementSibling?.querySelector('a[href="/settings"]'))),"Profile precedes Settings in keyboard/DOM order");
   await profile.focus();await p.keyboard.press("Tab");assert(await settings.evaluate(el=>document.activeElement===el),"Profile tabs directly to Settings");
   if(height<500){const primary=nav.locator(":scope > ul").first();assert(await primary.evaluate(el=>el.scrollHeight>el.clientHeight),"short desktop primary group scrolls independently");await primary.evaluate(el=>el.scrollTop=el.scrollHeight);const after=await profile.boundingBox();assert.equal(after?.y,a.y,"scrolling primary leaves Profile pinned");await primary.evaluate(el=>el.scrollTop=0);}
  };
  const compactRows=userId?await rowGeometry():[];if(userId){assert(compactRows.length>=5);assert(compactRows.every(r=>Math.abs(r.height-48)<=1),"all compact rows are 48px");const portrait=nav.getByRole("link",{name:"Profile",exact:true});if(custom){const img=portrait.locator('[data-avatar="custom"]');await img.waitFor();const box=await img.boundingBox();assert(box&&box.height===20&&box.width===20,"custom portrait has the size of the other icons: "+JSON.stringify(box));const host=await portrait.boundingBox();assert(host&&box&&Math.abs(box.y+box.height/2-host.y-host.height/2)<=1&&Math.abs(box.x+box.width/2-host.x-host.width/2)<=1,"compact portrait stays centered without changing the row");assert.equal(await img.getAttribute("src"),avatarSrc(railAvatar,"navigation"));assert.match(await img.getAttribute("src"),/-nav2\.svg$/u);await img.evaluate(image=>image.decode());}else assert.equal(await portrait.locator('[data-avatar="custom"]').count(),0);await verifyUtilityGroup();}
  assert(Math.abs(collapsed.edge.x+collapsed.edge.width/2-(collapsed.rail.x+collapsed.rail.width))<=2,"chevron sits on outer rail edge");
  const firstIcon=await nav.getByRole("link",{name:userId?"Editor":"Read",exact:true}).locator("svg").first().boundingBox();assert(firstIcon&&Math.abs(firstIcon.x+firstIcon.width/2-(collapsed.rail.x+collapsed.rail.width/2))<=2,"collapsed destination icon centered");
  assert.equal(await nav.locator('[data-expand-collapse="edge"]').count(),0);assert.equal(await p.getByRole("button",{name:"Compact workspace sidebar"}).count(),0);
  const logo=await p.getByRole("link",{name:"DrashX home",exact:true}).filter({visible:true}).locator("svg,img").first().boundingBox();assert(logo&&Math.abs(logo.x+logo.width/2-(firstIcon.x+firstIcon.width/2))<=1.5,"brand sits over the rail icons");
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/collapsed-${width}-${theme}-${forced}-${Boolean(userId)}.png`});
  await edge.focus();await edge.press("Enter");await p.waitForFunction(()=>document.querySelector('[data-expand-collapse="edge"]')?.getAttribute("aria-expanded")==="true");
  const expanded=await shape();assert(expanded.rail&&expanded.rail.width===208&&expanded.edge);assert(Math.abs(expanded.edge.x+expanded.edge.width/2-(expanded.rail.x+expanded.rail.width))<=2);
  if(userId){const expandedRows=await rowGeometry();assert.equal(expandedRows.length,compactRows.length);for(const [i,row] of expandedRows.entries()){assert(Math.abs(row.height-compactRows[i].height)<=1,"rail row height changed");assert(Math.abs((row.center-expandedRows[0].center)-(compactRows[i].center-compactRows[0].center))<=1,"rail rhythm changed");assert.equal(row.iconHeight,compactRows[i].iconHeight,"icon size changed");}const portrait=nav.getByRole("link",{name:"Profile",exact:true});if(custom){const box=await portrait.locator('[data-avatar="custom"]').boundingBox();assert(box&&box.height===20&&box.width===20,"expanded custom portrait keeps that size: "+JSON.stringify(box));}await verifyUtilityGroup();}
  const link=nav.getByRole("link",{name:userId?"Editor":"Read",exact:true});assert(await link.locator(".dx-nav-label").isVisible());assert.equal(await link.evaluate(el=>getComputedStyle(el).flexDirection),"row");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(userId){const review=nav.getByRole("link",{name:/Review, 1 items need review/});await review.waitFor();assert(await review.getByText("1",{exact:true}).isVisible());await p.evaluate(()=>document.documentElement.dir="rtl");const rtl=await shape();assert(rtl.rail&&rtl.edge&&Math.abs(rtl.edge.x+rtl.edge.width/2-rtl.rail.x)<=2,"RTL chevron follows outer boundary");await verifyUtilityGroup();await p.evaluate(()=>document.documentElement.dir="ltr");}
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/expanded-${width}-${theme}-${forced}-${Boolean(userId)}.png`});
  if(userId){await p.getByRole("button",{name:/Project menu, current:/}).filter({visible:true}).click();const menu=p.getByRole("dialog",{name:"Projects",exact:true});await menu.waitFor();const box=await menu.boundingBox();assert(box&&box.x>=0&&box.x+box.width<=width);await p.keyboard.press("Escape");await menu.waitFor({state:"hidden"});}
  await nav.getByRole("link",{name:"Settings",exact:true}).click();await p.waitForURL(url=>url.pathname==="/settings");assert.equal(await edge.getAttribute("aria-expanded"),"true","intentional expansion survives route navigation");
  await edge.focus();await edge.press("Enter");assert.equal(await edge.getAttribute("aria-expanded"),"false");await edge.click();await p.reload();await edge.waitFor();assert.equal(await edge.getAttribute("aria-expanded"),"false","fresh page starts collapsed");
  if(userId&&custom){await p.goto(base+"/profile/view");const active=nav.getByRole("link",{name:"Profile",exact:true});await active.waitFor();await p.waitForFunction(()=>document.querySelector('[data-project-navigation="wide"] a[href="/profile/view"]')?.getAttribute("aria-current")==="page");const img=active.locator('[data-avatar="custom"]');await img.evaluate(image=>image.decode());const box=await img.boundingBox();assert(box&&box.width===20&&box.height===20);assert.equal(await img.getAttribute("src"),avatarSrc(railAvatar,"navigation"));assert.deepEqual(await img.evaluate(image=>{const s=getComputedStyle(image);return [s.filter,s.opacity,s.backgroundColor,s.borderTopLeftRadius]}),["none","1","rgba(0, 0, 0, 0)","0px"]);await verifyUtilityGroup();if(process.env.DRASHX_NAV_SHOTS)await rail.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/desktop-head-active-${width}-${height}-${theme}.png`});}
  await context.close();console.log(width,height,theme,forced,userId?"member":"guest","edge-only toggle, collapsed default, horizontal labels, project menu, navigation and no overflow PASS");
 }
}else if(roundtrip){
 for(const width of process.env.DRASHX_PROFILE_WIDTH?[Number(process.env.DRASHX_PROFILE_WIDTH)]:[320,390,1280]){
  savedProfile=initialProfile();revisionCounter=0;profileWrites=0;profileReadError=false;
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);const p=await c.newPage(),stale=await c.newPage();const errors=[];for(const tab of [p,stale]){tab.setDefaultTimeout(15000);tab.on("pageerror",e=>errors.push(e.message));}
  const editor=base+"/profile";await p.goto(editor);await stale.goto(editor);
  const open=async(tab,title)=>{const panel=tab.locator("#profile-editor").filter({visible:true}).locator("details").filter({has:tab.locator("summary").filter({hasText:title})});if(await panel.getAttribute("open")===null){await panel.locator("summary").click();try{await tab.waitForFunction(text=>[...document.querySelectorAll("#profile-editor details")].some(el=>el.open&&el.querySelector("summary")?.textContent.includes(text)),title,{timeout:5000});}catch(e){console.log("PROFILE PANEL DIAGNOSTIC",width,title,await tab.locator("#profile-editor details").evaluateAll(els=>els.map(el=>({name:el.querySelector("summary")?.textContent,open:el.open,rect:el.getBoundingClientRect().toJSON()}))));if(process.env.DRASHX_NAV_SHOTS)await tab.screenshot({path:process.env.DRASHX_NAV_SHOTS+"/profile-panel-failed.png"});throw e;}}return panel;};
  const form=p.locator("#profile-editor").filter({visible:true});await form.waitFor();await stale.locator("#profile-editor").filter({visible:true}).waitFor();assert.equal(await p.locator("[data-profile-editor-sections] > details").count(),3);assert.equal(await p.getByRole("button",{name:"Live preview",exact:true}).count(),0);await p.locator("aside#profile-preview").filter({visible:true}).waitFor();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);const management=p.getByRole("navigation",{name:"Profile management"});await management.waitFor();const identity=await p.getByRole("region",{name:"Profile identity"}).boundingBox();const manage=await management.boundingBox();assert(identity&&manage&&manage.y>identity.y);if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+"/profile-313-"+width+".png",fullPage:true});
  await open(p,"Privacy");const privacyPanel=form.locator("details").filter({has:p.locator("summary").filter({hasText:"Privacy"})});const privateChoice=privacyPanel.getByRole("radio",{name:"Private",exact:true}),linkChoice=privacyPanel.getByRole("radio",{name:"Unlisted",exact:true}),publicChoice=privacyPanel.getByRole("radio",{name:"Public",exact:true});assert(await linkChoice.isChecked());
  const visibility=()=>form.evaluate(el=>{const d=new FormData(el);return [d.has("published"),d.has("search_discoverable")];});
  assert.deepEqual(await visibility(),[true,false]);await publicChoice.locator("..").click();assert.deepEqual(await visibility(),[true,true]);await privateChoice.locator("..").click();assert.deepEqual(await visibility(),[false,false]);await linkChoice.locator("..").click();assert.deepEqual(await visibility(),[true,false]);assert.equal(profileWrites,0);
  assert.equal(await privacyPanel.locator('input[name="public_name"]').count(),0);assert.equal(await p.locator('[aria-label="Profile identity"] input[name="public_name"]').count(),1);
  await p.locator('input[name="public_name"]').fill("Saved Fixture Author");await p.getByRole("textbox",{name:"Bio",exact:true}).fill("Saved synthetic biography");
  await open(p,"About you");await p.getByRole("textbox",{name:"Status update",exact:true}).fill("Saved status");await selectMenuValue(form.getByRole("combobox",{name:"Primary language",exact:true}),"en");
  await open(p,"Websites");await form.getByRole("textbox",{name:"Author website",exact:true}).fill("https://example.test/");await form.getByRole("textbox",{name:"Organization name",exact:true}).fill("Fixture organization");
  await open(p,"About you");await selectMenuValue(form.getByRole("combobox",{name:"Religion",exact:true}),"Judaism");await open(p,"Privacy");await form.getByRole("switch",{name:"Religion",exact:true}).check();const pick=form.getByLabel("Search fixture",{exact:true});assert.equal(await pick.isVisible(),false);await form.getByRole("switch",{name:"Project titles",exact:true}).check();await pick.check();const shotPart=async name=>{assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:`${process.env.DRASHX_NAV_SHOTS}/profile-${name}-${width}.png`,fullPage:true});};await shotPart("privacy");
  await open(p,"About you");await form.getByLabel("History",{exact:true}).check();await shotPart("about");if(width<1024){assert.equal(profileWrites,0,"nothing is saved before Save changes");await open(p,"About you");assert.equal(await readMenuValue(form.getByRole("combobox",{name:"Primary language",exact:true})),"en");assert.equal(await p.getByRole("textbox",{name:"Status update",exact:true}).inputValue(),"Saved status");await open(p,"About you");assert(await form.getByLabel("History",{exact:true}).isChecked());}await p.getByRole("button",{name:"Save changes",exact:true}).click();const pending=p.getByRole("button",{name:"Saving…",exact:true});await pending.waitFor();assert.equal(await pending.getAttribute("aria-disabled"),"true");await p.waitForURL(/\/people\/fixture-author/);await p.getByRole("article",{name:"Public profile",exact:true}).getByRole("heading",{name:"Saved Fixture Author",exact:true}).waitFor();await p.getByRole("article",{name:"Public profile",exact:true}).getByText("English",{exact:true}).waitFor();assert.equal(profileWrites,1);assert.equal(savedProfile.primary_language,"en");assert.equal(savedProfile.bio,"Saved synthetic biography");
  await p.getByRole("link",{name:/^Edit( profile)?$/}).click();await p.waitForURL(url=>url.pathname==="/profile");await form.waitFor();await open(p,"Privacy");assert.equal(await p.locator('input[name="public_name"]').inputValue(),"Saved Fixture Author");assert.equal(await p.locator('textarea[name="bio"]').inputValue(),"Saved synthetic biography");
  await open(p,"About you");assert.equal(await p.getByRole("textbox",{name:"Status update",exact:true}).inputValue(),"Saved status");assert.equal(await readMenuValue(form.getByRole("combobox",{name:"Primary language",exact:true})),"en");
  await open(p,"Websites");assert.equal(await form.getByRole("textbox",{name:"Author website",exact:true}).inputValue(),"https://example.test/");assert.equal(await form.getByRole("textbox",{name:"Organization name",exact:true}).inputValue(),"Fixture organization");
  await open(p,"About you");assert.equal(await readMenuValue(form.getByRole("combobox",{name:"Religion",exact:true})),"Judaism");await open(p,"Privacy");assert(await form.getByRole("switch",{name:"Religion",exact:true}).isChecked());assert(await form.getByLabel("Search fixture",{exact:true}).isChecked());await open(p,"About you");assert(await form.getByLabel("History",{exact:true}).isChecked());
  await stale.getByRole("textbox",{name:"Bio",exact:true}).fill("Typed in the older tab");await stale.getByRole("button",{name:"Save changes",exact:true}).click();await stale.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();assert.equal(await stale.getByRole("textbox",{name:"Bio",exact:true}).inputValue(),"Typed in the older tab","a refused save keeps what was typed");assert.equal(profileWrites,1,"stale editor must not overwrite a more recent saved profile");assert.equal(savedProfile.primary_language,"en");
  await p.reload();await open(p,"About you");assert.equal(await readMenuValue(form.getByRole("combobox",{name:"Primary language",exact:true})),"en");if(width<1024){await open(p,"About you");assert.equal(await p.getByRole("textbox",{name:"Status update",exact:true}).inputValue(),"Saved status");assert.equal(await readMenuValue(form.getByRole("combobox",{name:"Primary language",exact:true})),"en");}await p.getByRole("textbox",{name:"Status update",exact:true}).fill("");assert.equal(savedProfile.show_religion,true);await open(p,"About you");await selectMenuValue(form.getByRole("combobox",{name:"Religion",exact:true}),"");await p.getByRole("button",{name:"Save changes",exact:true}).click();const pendingClear=p.getByRole("button",{name:"Saving…",exact:true});await pendingClear.waitFor();assert.equal(await pendingClear.getAttribute("aria-disabled"),"true");await p.waitForURL(/\/people\/fixture-author/);assert.equal(savedProfile.status,"");assert.equal(savedProfile.primary_language,"en");assert.equal(savedProfile.bio,"Saved synthetic biography");
  // Clearing a religion ends its public choice: one added later stays private.
  assert.equal(savedProfile.religion,"");assert.equal(savedProfile.show_religion,false,"cleared religion is not left public");
  await p.goto(editor);await form.waitFor();await open(p,"Privacy");assert(!await form.getByRole("switch",{name:"Religion",exact:true}).isChecked());await open(p,"About you");await selectMenuValue(form.getByRole("combobox",{name:"Religion",exact:true}),"Islam");await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(/\/people\/fixture-author/);assert.equal(savedProfile.religion,"Islam");assert.equal(savedProfile.show_religion,false,"a new religion is private until shown again");assert.equal(await p.getByRole("article",{name:"Public profile",exact:true}).getByText("Islam",{exact:true}).count(),0);
  profileReadError=true;await p.goto(editor);await p.getByText(/Your saved profile could not be loaded/).waitFor();assert.equal(await p.getByRole("button",{name:"Save changes",exact:true}).count(),0);profileReadError=false;assert.deepEqual(errors,[]);await c.close();console.log(width,"save/public/reopen, text and selection restored, stale save refused, intentional clear PASS");
 }
} else if(process.argv.includes("--workspace-footer")){
 for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
  const ctx=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme,serviceWorkers:"block"});await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const p=await ctx.newPage();p.setDefaultTimeout(15000);const errors=[];p.on("pageerror",e=>errors.push(e.message));const footer=p.getByRole("navigation",{name:"Footer",exact:true});
  await p.goto(base);await footer.waitFor();await p.goto(base+"/read/genesis/1");await footer.waitFor();assert(await footer.getByRole("link",{name:"Email support"}).isVisible());
  // A signed-out cold profile request must redirect to the correct login return path.
  await p.goto(base+"/profile/view");await p.waitForURL(u=>u.pathname==="/login"&&u.searchParams.get("next")==="/profile/view");assert.equal(await p.getByText("Synthetic private draft",{exact:true}).count(),0);
  await ctx.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  for(const path of ["/projects","/projects/search-fixture","/projects/search-fixture/commentary/genesis/1","/settings","/profile/view","/review","/browse","/read/genesis/1"]){console.log(width,path);await p.goto(base+path);const check=async()=>{await p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true}).waitFor();await footer.waitFor({state:"hidden"});await p.waitForURL(u=>u.pathname===(path==="/read/genesis/1"?"/projects/search-fixture/commentary/genesis/1":path));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(path==="/profile/view"){await p.getByText("Only you can see this.",{exact:true}).waitFor();await p.getByText("Synthetic private draft",{exact:true}).waitFor();assert.equal(await p.getByRole("link",{name:"Edit profile",exact:true}).count(),1);}};try{await check();}catch(e){if(!String(e.message).includes("Execution context was destroyed"))throw e;await p.waitForLoadState("domcontentloaded");await check();}}
  await p.goto(base+"/settings");const tabs=p.getByRole("tablist",{name:"Settings sections"});await tabs.waitFor();await tabs.getByRole("tab",{name:"Help"}).click();const help=p.getByRole("tabpanel",{name:"Help"});for(const label of ["User Guide","Keyboard shortcuts","Email support","Changelog","Pricing"])assert(await help.getByRole("link",{name:label,exact:true}).isVisible());await tabs.getByRole("tab",{name:"Legal"}).click();const legal=p.getByRole("tabpanel",{name:"Legal"});for(const label of ["Privacy Policy","Terms of Service","Acceptable Use","Attributions"])assert(await legal.getByRole("link",{name:label,exact:true}).isVisible());assert.equal(await legal.getByRole("button",{name:"Analytics preferences"}).count(),0,"dormant analytics controls stay off");
  await legal.getByRole("link",{name:"Privacy Policy",exact:true}).click();await p.waitForURL(/\/legal\/privacy/);await footer.waitFor();await p.goBack();await p.waitForURL(/\/settings/);await footer.waitFor({state:"hidden"});
  await p.goto(base);await p.waitForURL(/\/projects\/search-fixture\/commentary\//);await footer.waitFor({state:"hidden"});
  for(const path of ["/pricing","/help/user-guide","/changelog"]){await p.goto(base+path);await footer.waitFor();await p.waitForURL(u=>u.pathname===path);}
  // A new cold request after session removal may not expose the previously loaded owner profile.
  await ctx.clearCookies();await p.goto(base+"/profile/view");await p.waitForURL(u=>u.pathname==="/login"&&u.searchParams.get("next")==="/profile/view");assert.equal(await p.getByText("Synthetic private draft",{exact:true}).count(),0);
  assert.deepEqual(errors,[]);await ctx.close();console.log(width,colorScheme,"workspace footer absent, public footer preserved, help/legal reachable, transition and dormant analytics PASS");
 }
} else if(mobileProjectHeaderFixture){
 for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[768,"light"],[1024,"dark"],[1280,"light"]].filter(([width])=>!process.env.DRASHX_TEST_WIDTH||width===Number(process.env.DRASHX_TEST_WIDTH))){
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const context=p.locator("[data-project-context]:visible");
  const trigger=context.getByRole("button",{name:"Project menu, current: Search fixture",exact:true});
  const menu=p.getByRole("dialog",{name:"Projects",exact:true});
  async function geometry(){
    await p.locator("header[data-workspace-route]").waitFor();
    await trigger.waitFor();
    assert.equal(await context.count(),1);
    const header=await p.locator("header[data-workspace-route]").boundingBox();
    const search=await p.locator("[data-search-field]").boundingBox();
    const icon=await trigger.boundingBox();
    assert(header&&search&&icon);
    assert(header.height<72,"one header row: "+JSON.stringify(header));
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"no horizontal overflow");
    assert(search.width>=Math.min(width-170,180),"flexible search remains usable: "+JSON.stringify(search));
    if(width<1280){
      assert.equal(await trigger.evaluate(el=>!!el.closest("[data-header-navigation]")),true,"switcher beside global search");
      assert(icon.width>=60&&icon.height>=44,"prominent project switcher");assert(await trigger.evaluate(el=>{const css=getComputedStyle(el);return css.backgroundColor==="rgba(0, 0, 0, 0)"&&parseFloat(css.borderTopWidth)===0&&css.boxShadow==="none";}),"project selector rests flat against header");const artwork=await trigger.locator("[data-project-badge]").boundingBox();assert(artwork&&artwork.width>=36,"36px project icon");
      assert(icon.x>=search.x+search.width-1,"switcher to right of search");
      assert(Math.abs((icon.y+icon.height/2)-(search.y+search.height/2))<4,"single aligned top row");
    }else assert.equal(await context.getAttribute("data-project-context"),"rail","desktop rail unchanged");
  }
  await p.goto(base+"/projects/search-fixture/commentary/genesis/1");
  await geometry();
  const reader=p.locator("[data-reader-sticky-header]").first();await reader.waitFor();
  if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+"/prominent-project-switcher-"+width+".png"});
  await p.waitForFunction(()=>document.documentElement.style.getPropertyValue("--site-header-height").length>0);
  assert(await reader.evaluate(el=>Math.abs(parseFloat(getComputedStyle(el).top)-document.querySelector("header[data-workspace-route]").getBoundingClientRect().height)<2),"sticky row below measured site header");
  await trigger.press("Enter");await menu.waitFor();
  assert(await menu.getByText("Search fixture",{exact:true}).isVisible());
  assert.equal(await menu.getByRole("link",{name:"Project manager",exact:true}).getAttribute("href"),"/projects");
  assert(await menu.getByRole("link",{name:"Create new project",exact:true}).isVisible());
  assert(await menu.getByRole("link",{name:"View details for Search fixture",exact:true}).isVisible());
  await p.keyboard.press("Escape");await menu.waitFor({state:"hidden"});await p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Project menu, current: Search fixture");
  const dirtyURL=p.url();await p.evaluate(()=>{const form=document.createElement("form");form.id="project-header-fixture-draft";form.dataset.dxAuthoringEditor="";form.dataset.dxAuthoringDirty="true";form.style.height="1px";document.body.append(form);});
  await trigger.click();await menu.getByRole("link",{name:"Second fixture",exact:true}).click();
  const confirm=p.getByRole("dialog",{name:"Leave this editor?"});await confirm.waitFor();await confirm.getByRole("button",{name:"Cancel",exact:true}).click();await confirm.waitFor({state:"hidden"});
  assert.equal(p.url(),dirtyURL);assert(await menu.isVisible());await p.evaluate(()=>document.getElementById("project-header-fixture-draft").remove());
  await menu.getByRole("link",{name:"Second fixture",exact:true}).click();await p.waitForURL(/\/projects\/second-fixture\/commentary\//);
  const switched=context.getByRole("button",{name:"Project menu, current: Second fixture",exact:true});await switched.waitFor();assert(await switched.locator("[data-project-badge]").isVisible());
  await p.reload();await switched.waitFor();
  if(!process.env.DRASHX_HEADER_READER_ONLY){
   for(const path of ["/projects/search-fixture","/projects","/settings","/profile/view"]){
     await p.goto(base+path);await context.getByRole("button",{name:/Project menu, current:/}).waitFor();
     assert.equal(await context.count(),1);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert((await p.locator("header[data-workspace-route]").boundingBox()).height<72);
   }
   if(width<1280){
    await c.addCookies([{name:"sb-127-auth-token",value:session(Object.keys(accounts)[2]),url:base}]);
    await p.goto(base+"/settings");
    const empty=context.getByRole("button",{name:"Project menu, no current project, 2 pending project invitations",exact:true});await empty.waitFor();assert(await empty.getByText("2",{exact:true}).isVisible());await empty.click();await menu.waitFor();
    assert.equal(await menu.getByRole("link",{name:/Project invitations/}).getAttribute("href"),"/projects#invitations");
    assert.equal(await menu.getByRole("link",{name:"Project manager",exact:true}).getAttribute("href"),"/projects");
    assert.equal(await menu.getByRole("link",{name:"Create new project",exact:true}).getAttribute("href"),"/projects/new");
   }
  }
  assert.deepEqual(errors,[]);await c.close();console.log(width,colorScheme,"single top row, compact project selector, menu, draft guard, switch/reload PASS");
 }
} else if(process.argv.includes("--locked-no-project")){
 const emptyUser=Object.keys(accounts)[2];
 for(const [width,theme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"light"],[1440,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:850},deviceScaleFactor:width<768?3:1,isMobile:width<768,hasTouch:width<768,colorScheme:theme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(emptyUser),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);const faults=[];p.on("pageerror",e=>faults.push(e.message));
  const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
  const locked=label=>nav.getByRole("button",{name:`${label}, requires a project`,exact:true});
  const modal=p.getByRole("dialog",{name:"Create a project",exact:true});
  const assertModal=async()=>{
    await modal.waitFor();await modal.getByText("Create a project to start writing commentary and articles.",{exact:true}).waitFor();
    assert(await modal.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>document.activeElement===el),"Cancel receives initial focus");
    const box=await modal.boundingBox();
    assert(box&&box.x>=0&&box.x+box.width<=width+1,"dialog fits at phone/desktop widths");
    assert.equal(await p.locator("dialog[open]").count(),1);
  };
  const open=async(label,method="keyboard")=>{
    const button=locked(label);await button.waitFor();assert(await button.isEnabled());
    assert.equal(await button.getAttribute("aria-disabled"),null);assert.equal(await button.getAttribute("aria-haspopup"),"dialog");
    const b=await button.boundingBox();assert(b&&b.width>=(width>=1280?42:44)&&b.height>=(width>=1280?48:44),"unchanged desktop rail/mobile touch geometry "+JSON.stringify(b));assert.equal(await button.locator("svg").count(),2,"lock remains visible");
    if(method==="tap")await button.tap();else{await button.focus();await button.press("Enter");}
    await assertModal();return button;
  };
  try{
   await p.goto(base+"/settings?section=help");
   await nav.waitFor();await locked("Editor").waitFor();await locked("Articles").waitFor();
   assert.equal(await nav.locator('a[href^="/projects/"]').count(),0,"no unauthorized project links");
   let trigger=await open("Editor",width<768?"tap":"keyboard");
   await p.keyboard.press("Escape");await modal.waitFor({state:"hidden"});await p.waitForFunction(el=>document.activeElement===el,await trigger.elementHandle());
   assert.equal(new URL(p.url()).pathname,"/settings");
   trigger=await open("Articles");await modal.getByRole("button",{name:"Cancel",exact:true}).click();await modal.waitFor({state:"hidden"});await p.waitForFunction(el=>document.activeElement===el,await trigger.elementHandle());
   if(width>=1280){
    await p.getByRole("button",{name:"Expand sidebar",exact:true}).click();
    await p.waitForFunction(()=>document.querySelector('[data-project-navigation="wide"]')?.getAttribute("data-collapsed")==="false");
    await open("Editor");await modal.getByRole("button",{name:"Cancel",exact:true}).click();await modal.waitFor({state:"hidden"});
   }
   await nav.getByRole("link",{name:"Resources",exact:true}).click();await p.waitForURL(u=>u.pathname==="/research/resources");
   await p.goto(base+"/read/genesis/1?v=1&resume=0");
   await open("Articles",width<768?"tap":"keyboard");
   const callToAction=modal.getByRole("button",{name:"Create project",exact:true});await callToAction.click();
   await p.waitForURL(u=>u.pathname==="/projects/new"&&u.searchParams.get("book")==="genesis"&&u.searchParams.get("chapter")==="1"&&u.searchParams.get("v")==="1");
   await p.getByRole("heading",{name:"New project",exact:true}).waitFor();const title=p.locator('main:visible input[name="title"]');await title.fill("Unsaved project name");await title.evaluate(el=>el.blur()); // The mobile nav intentionally hides while a text field has focus.
   await open("Editor");await callToAction.click();await modal.waitFor({state:"hidden"});
   await p.waitForFunction(el=>document.activeElement===el,await title.elementHandle());
   assert.equal(await title.inputValue(),"Unsaved project name","already-open project form is not reset");
   assert.equal(projectWrites,0,"CTA never creates a project before form submission");
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await c.addCookies([{name:"sb-127-auth-token",value:session(christian),url:base}]);await p.goto(base+"/settings");
   await nav.getByRole("link",{name:"Editor",exact:true}).waitFor();await nav.getByRole("link",{name:"Articles",exact:true}).waitFor();
   assert.equal(await locked("Editor").count(),0,"existing viewer projects retain reader access and no creation prompt");
   assert.deepEqual(faults,[]);
   console.log(width,theme,"confirmed-empty lock buttons, shared dialog, Cancel/Escape focus, safe CTA/start passage, existing member access PASS");
  }finally{await c.close();}
 }
 const c=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(emptyUser),url:base}]);
 membershipLoadError=true;const p=await c.newPage();await p.goto(base+"/settings");
 const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
 await nav.getByRole("button",{name:"Editor unavailable",exact:true}).waitFor();assert(await nav.getByRole("button",{name:"Editor unavailable",exact:true}).isDisabled());assert.equal(await nav.getByRole("button",{name:"Editor, requires a project",exact:true}).count(),0);await c.close();
 membershipLoadError=false;
 const guest=await browser.newContext({viewport:{width:390,height:850},isMobile:true,hasTouch:true});await guest.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const gp=await guest.newPage();await gp.goto(base+"/read/genesis/1");
 const gn=gp.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});await gn.getByRole("link",{name:"Read",exact:true}).waitFor();assert.equal(await gn.getByRole("button",{name:/requires a project/}).count(),0);await guest.close();
 assert.equal(projectWrites,0);console.log("Membership outage remains unavailable, guests retain read-only navigation, no project writes PASS");
} else if(process.argv.includes("--mobile-parity")){
 for(const [width,height,colorScheme] of [[320,860,"light"],[390,860,"dark"],[430,860,"light"],[844,390,"light"],[1280,860,"light"]].filter(([width])=>!process.env.DRASHX_TEST_WIDTH||width===Number(process.env.DRASHX_TEST_WIDTH))){
  const c=await browser.newContext({viewport:{width,height},isMobile:width<768,hasTouch:width<768,colorScheme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);const faults=[];p.on("pageerror",e=>{faults.push(e.message);console.log("PAGE FAULT",p.url(),e.message);});
  const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
  const more=p.getByRole("navigation",{name:"Profile navigation"});
  const openMore=async()=>{if(width<1280){await nav.getByRole("button",{name:"Profile",exact:true}).click();await more.waitFor();return more;}return nav;};
  const closeMore=async()=>{if(width<1280){await p.getByRole("button",{name:"Close navigation"}).click();await more.waitFor({state:"hidden"});}};
  const names=async()=>{await nav.waitFor();const list=await nav.locator("a,button").evaluateAll(nodes=>nodes.map(el=>el.getAttribute("aria-label")??el.textContent.trim()).map(x=>x.replace(/ unavailable$|, requires a project$/,"")));assert.deepEqual(list,width<1280?["Resources","Articles","Editor","Notifications","Profile"]:["Editor","Articles","Resources","Review","Pin resources to sidebar","Profile","Settings"]);assert.equal(await p.locator("[data-global-navigation]:visible").count(),1);assert.equal(await p.locator("[data-project-context]:visible").count(),1);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(width>=1280){const b=await nav.getByRole("link",{name:"Settings",exact:true}).boundingBox();assert(b&&Math.abs(b.y+b.height-height)<20,"Settings pinned to bottom");}else {const b=await nav.boundingBox();assert(b&&height-(b.y+b.height)>=7&&height-(b.y+b.height)<50&&b.height>=50&&b.height<=56&&b.width<=width-15,"stable floating bottom bar");}};
  for(const path of ["/projects/search-fixture","/projects/search-fixture/commentary/genesis/1","/projects","/settings","/profile/view","/projects/new","/browse","/read/genesis/1"]){
    console.log(width,path);await p.goto(base+path);try{await names();}catch(e){if(!String(e.message).includes("Execution context was destroyed"))throw e;await p.waitForLoadState("domcontentloaded");await names();}
    await p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true}).waitFor();
    assert.match(await nav.getByRole("link",{name:"Editor",exact:true}).getAttribute("href"),/^\/projects\/search-fixture\/commentary\//);
    assert.equal(await nav.getByRole("link",{name:"Articles",exact:true}).getAttribute("href"),"/projects/search-fixture/articles");const secondary=await openMore();
    assert.equal(await secondary.getByRole("link",{name:width<1280?"View profile":"Profile",exact:true}).getAttribute("href"),"/profile/view");assert.equal(await secondary.getByRole("link",{name:"Settings",exact:true}).getAttribute("href"),width<1280?"/settings?section=security":"/settings");if(width<1280)assert.equal(await secondary.getByRole("link",{name:"Account",exact:true}).getAttribute("href"),"/settings?section=account");assert.equal(await secondary.getByRole("link",{name:"Export",exact:true}).count(),0);await closeMore();
  }
  await nav.getByRole("link",{name:"Resources",exact:true}).click();await p.getByRole("list",{name:"Study tools"}).waitFor();
  assert.equal(await p.getByRole("list",{name:"Study tools"}).getByRole("link",{name:"Books",exact:true}).getAttribute("href"),"/browse");assert.equal(await p.getByRole("list",{name:"Study tools"}).getByRole("link",{name:/Two passages/}).getAttribute("href"),"/research/panels");await names();
  await p.reload();await names();
  await p.goto(base+"/projects/search-fixture/commentary/genesis/1");await names();
  if(process.env.DRASHX_NAV_SHOTS&&[390,430,1280].includes(width)){await p.getByRole("heading",{name:/Bereishit 1/}).first().waitFor();await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/project-context-${width}.png`});await p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true}).click();await p.getByRole("dialog",{name:"Projects",exact:true}).waitFor();await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/project-menu-${width}.png`});await p.keyboard.press("Escape");await p.getByRole("dialog",{name:"Projects",exact:true}).waitFor({state:"hidden"});}
  if(width<768){const sticky=p.locator("[data-reader-sticky-header]");await sticky.waitFor();assert.equal(await p.getByRole("button",{name:"Page options",exact:true}).count(),0);assert.equal(await p.locator("[data-mobile-header-direct]:visible").count(),0);const field=await p.locator("[data-search-field]").boundingBox();assert(field&&field.width>=width-146,JSON.stringify(field));
   const book=sticky.getByRole("button",{name:/Choose book and chapter:/});await book.click();const library=p.locator("dialog[open]").filter({has:p.getByRole("button",{name:"Close book browser"})});await library.waitFor();await p.keyboard.press("Escape");await library.waitFor({state:"hidden"});
   await sticky.getByRole("button",{name:"Reader options",exact:true}).click();const options=p.getByRole("dialog",{name:"Reader options"});await options.waitFor();await p.keyboard.press("Escape");await options.waitFor({state:"hidden"});
   const input=p.getByRole("combobox",{name:"Search DrashX"});await input.focus();await p.getByRole("button",{name:"Search type: All"}).waitFor();await input.fill("Matthew 1");await input.press("Enter");await p.waitForURL(/\/commentary\/matthew\/1/);await names();
  }
  const projectTrigger=p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true});await projectTrigger.click();const picker=p.getByRole("dialog",{name:"Projects",exact:true});await picker.waitFor();assert.equal(await picker.getByRole("link",{name:"Project manager",exact:true}).getAttribute("href"),"/projects");assert.equal(await picker.locator("[data-current-project=search-fixture] [aria-current=true]").count(),1);assert.equal(await picker.getByRole("link",{name:"Search fixture",exact:true}).count(),0);assert.match(await picker.getByRole("link",{name:"Second fixture",exact:true}).getAttribute("href"),/\/projects\/second-fixture\/commentary\//);await picker.getByRole("link",{name:"Second fixture",exact:true}).click();await p.waitForURL(/\/projects\/second-fixture\/commentary\//);await p.getByRole("button",{name:"Project menu, current: Second fixture",exact:true}).filter({visible:true}).waitFor();await p.goto(base+"/settings");await p.getByRole("button",{name:"Project menu, current: Second fixture",exact:true}).filter({visible:true}).waitFor();await p.reload();await p.getByRole("button",{name:"Project menu, current: Second fixture",exact:true}).filter({visible:true}).waitFor();assert.equal(await p.locator("[data-project-context]:visible").count(),1);
  await c.addCookies([{name:"sb-127-auth-token",value:session(Object.keys(accounts)[2]),url:base}]);await p.goto(base+"/settings");await names();
  assert(await nav.getByRole("button",{name:"Editor, requires a project",exact:true}).isEnabled());assert(await nav.getByRole("button",{name:"Articles, requires a project",exact:true}).isEnabled());
  assert.equal(await nav.locator('a[href^="/projects/"]').count(),0);if(width<1280){await p.locator("[data-project-context]:visible").getByRole("button",{name:"Project menu, no current project",exact:true}).click();const empty=p.getByRole("dialog",{name:"Projects",exact:true});await empty.waitFor();assert.equal(await empty.getByRole("link",{name:"Create new project",exact:true}).getAttribute("href"),"/projects/new");await p.keyboard.press("Escape");await empty.waitFor({state:"hidden"});}else assert.equal(await p.locator("[data-project-context]:visible").getByRole("link",{name:"Create project",exact:true}).getAttribute("href"),"/projects/new");assert.equal(await p.getByRole("button",{name:/Project menu, current:/}).count(),0);assert.deepEqual(faults,[]);console.log(width,colorScheme,"persistent bottom navigation, nested sheets, header overflow, project access, search and desktop PASS");await c.close();
 }
} else if(process.argv.includes("--mobile-audit")){
 // #390: on every phone page the header and bar fit, are easy to tap, and never cover the end of the page.
 const routes=["/projects/search-fixture","/projects/search-fixture?tab=people","/projects/search-fixture?tab=settings","/projects/search-fixture/articles","/projects/search-fixture/commentary/genesis/1","/projects","/projects/new","/review","/browse","/research/resources","/settings","/profile/view","/read/genesis/1"];
 const found=[];
 for(const [width,height,colorScheme] of [[320,650,"dark"],[390,844,"light"],[844,390,"dark"]].filter(([width])=>!process.env.DRASHX_TEST_WIDTH||width===Number(process.env.DRASHX_TEST_WIDTH))){
  const c=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue().catch(()=>{}):r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(15000);let place=null;
  for(const path of routes){
   await p.goto(base+path);const bar=p.locator("[data-mobile-workspace-bar]:visible");await bar.waitFor();await p.waitForTimeout(500);
   assert.equal(await p.getByRole("heading",{name:"Page not found"}).filter({visible:true}).count(),0,path);
   if(path==="/review")assert.equal(await p.locator('[id^="notification-commentary"]:visible').count(),12);
   const say=text=>found.push(width+" "+path+": "+text);
   const at=await bar.evaluate(el=>{const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round).join()});
   if(place!==null&&place!==at)say("bar moved "+place+" to "+at);place=at;
   if(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth))say("page scrolls sideways");
   for(const text of await p.evaluate(()=>[...document.querySelectorAll("[data-mobile-workspace-bar] :is(a,button),header :is(a,button,input,select)")].filter(el=>el.checkVisibility({visibilityProperty:true})&&!el.closest("main,[aria-hidden=true],[inert]")).flatMap(el=>{const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&(r.width<43.5||r.height<43.5)?[(el.getAttribute("aria-label")||el.textContent||el.tagName).trim().slice(0,40)+" "+Math.round(r.width)+"x"+Math.round(r.height)]:[];})))say("small control "+text);
   if(process.env.DRASHX_NAV_SHOTS&&width!==844)await p.screenshot({path:process.env.DRASHX_NAV_SHOTS+`/audit-${width}-${routes.indexOf(path)}.png`});
   // The reader keeps loading chapters, so it has no last line to reach.
   if(!/genesis/.test(path)){
    await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));await p.waitForTimeout(150);
    const hidden=await p.evaluate(()=>{const top=[...document.querySelectorAll("[data-mobile-workspace-bar]")].find(el=>el.checkVisibility()).getBoundingClientRect().top;
     return [...document.querySelectorAll("main :is(a,button,input,select,textarea,p,li,h2,h3,label),footer :is(a,button,p)")].filter(el=>el.checkVisibility({visibilityProperty:true})&&!el.closest("[data-mobile-workspace-bar],dialog,.sr-only")).map(el=>[el,el.getBoundingClientRect()]).filter(([,r])=>r.width>1&&r.height>1&&r.bottom>top+1).map(([el,r])=>(el.textContent||el.tagName).trim().slice(0,40)+" by "+Math.round(r.bottom-top)+"px").slice(0,3);});
    if(hidden.length)say("covered at the end: "+hidden.join("; "));
   }
  }
  await c.close();console.log(width+"px "+routes.length+" pages checked");
 }
 assert.deepEqual(found,[]);console.log("Phone pages: bar in one place, 44px targets, no sideways scroll, nothing hidden behind the bar PASS");
} else if(process.argv.includes("--project-menus")){
  for(const width of [320,390,1280]){
    numbering="hebrew";fixtureEdition="standard";
    const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light"});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(15000);
    const formValue=async(control,name)=>control.evaluate((el,n)=>new FormData(el.closest("form")).get(n),name);
    await p.goto(base+"/projects/search-fixture?tab=settings");
    const verse=p.getByRole("combobox",{name:"Verse numbering",exact:true});
    await verse.waitFor();await selectMenuValue(verse,"english");assert.equal(await formValue(verse,"numbering"),"english");
    await p.getByRole("button",{name:"Save verse numbering"}).click();await p.getByText("Verse numbering saved.",{exact:true}).waitFor();assert.equal(numbering,"english");
    const edition=p.getByRole("combobox",{name:"Base edition",exact:true});await selectMenuValue(edition,"asv-1901");assert.equal(await formValue(edition,"edition"),"asv-1901");
    await p.getByRole("button",{name:"Save base translation"}).click();await p.getByText("Base translation saved.",{exact:true}).waitFor();assert.equal(fixtureEdition,"asv-1901");
    await p.goto(base+"/projects/search-fixture?tab=people");
    await p.getByText("Invite collaborators",{exact:true}).click();
    const invite=p.locator("form").filter({has:p.getByRole("button",{name:"Create link",exact:true})});const access=invite.getByRole("combobox",{name:"Access level",exact:true});await selectMenuValue(access,"custom");assert.equal(await formValue(access,"accessLevel"),"custom");await invite.getByText("Custom permissions",{exact:true}).waitFor();
    await p.goto(base+"/projects/search-fixture");
    await p.getByText("Book coverage",{exact:true}).click();const sort=p.getByRole("combobox",{name:"Sort by",exact:true});await selectMenuValue(sort,"progress");assert.equal(await readMenuValue(sort),"progress");
    const ranked=await p.locator("[data-book-slug]").evaluateAll(rows=>rows.map(row=>row.dataset.bookSlug));assert.deepEqual(ranked,["genesis","joel"]);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.close();console.log(width,"project menus, form values, owner saves, custom access, sort PASS");
  }
} else if(profileLive) {
  // The private editor: edits show in the preview at once, nothing is stored before Save changes, and no step publishes anything.
  for(const width of [320,390,768,1280]){
    savedProfile={...initialProfile(),published:false,publication_consent_at:null,search_discoverable:false,show_religion:false,show_denomination:false};
    const handleBefore=savedProfile.handle;revisionCounter=0;profileWrites=0;profileReadError=false;
    const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:width===390?"dark":"light"});
    await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
    await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
    const p=await c.newPage();p.setDefaultTimeout(12000);
    const errors=[];p.on("pageerror",e=>errors.push(e.message));
    await p.addInitScript(()=>{Intl.DisplayNames=class { of(){return undefined;} };});
    const form=p.locator("#profile-editor").filter({visible:true}), preview=p.getByRole("article",{name:"Profile preview",exact:true}).filter({visible:true});
    const field=name=>p.getByRole("textbox",{name,exact:true}).filter({visible:true});
    const ready=async()=>{await p.goto(base+"/profile");await form.waitFor();await p.waitForFunction(()=>{const e=document.querySelector("#profile-editor");return e&&Object.keys(e).some(k=>k.startsWith("__reactFiber"));});};
    const open=async label=>{const box=form.locator("details").filter({has:p.locator("summary").filter({hasText:label})});if(await box.getAttribute("open")===null)await box.locator("summary").click();await p.waitForFunction(text=>{const all=[...document.querySelectorAll('#profile-editor details[name="profile-panel"][open]')];return all.length===1&&all[0].querySelector("summary").textContent.includes(text);},label);return box;};
    const shown=text=>preview.getByText(text,{exact:true});
    const stillPrivate=()=>{assert.equal(savedProfile.published,false);assert.equal(savedProfile.search_discoverable,false);assert.equal(savedProfile.publication_consent_at,null);assert.equal(savedProfile.handle,handleBefore);};
    const save=async()=>{const before=profileWrites;await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile/view");await p.getByText("Only you can see this.",{exact:true}).waitFor();assert.equal(profileWrites,before+1);stillPrivate();};
    await ready();
    assert.deepEqual(await form.locator('details[name="profile-panel"] > summary').evaluateAll(all=>all.map(e=>e.textContent.trim())),["Privacy","About you","Websites"]);
    assert.equal(await form.locator('details[name="profile-panel"][open]').count(),0,"sections start closed; the name and bio are always in view");
    await field("Name").fill("Preview Alice");await field("Bio").fill("Edited private preview bio");await field("Status update").fill("Updated status");
    await preview.getByRole("heading",{name:"Preview Alice",exact:true}).waitFor();
    const privacy=await open("Privacy"),choose=name=>privacy.getByRole("radio",{name,exact:true}).locator("..").click(),toggle=name=>privacy.getByRole("switch",{name,exact:true});
    assert(await privacy.getByRole("radio",{name:"Private",exact:true}).isChecked());await privacy.getByText("Only you can see your profile.",{exact:true}).waitFor();
    assert.equal(await privacy.locator("[data-public-details]").isVisible(),false,"choices about a public page wait until there is one");
    // Trying the public choices stores nothing, and going back to Private keeps them for later.
    await choose("Public");await privacy.getByText("Anyone can find and view your selected public details.",{exact:true}).waitFor();
    for(const name of ["Bio","Status update","Primary language"])await toggle(name).check();
    await shown("Edited private preview bio").waitFor();await shown("Updated status").waitFor();
    await toggle("Bio").uncheck();await shown("Edited private preview bio").waitFor({state:"detached"});await toggle("Bio").check();await shown("Edited private preview bio").waitFor();
    const about=await open("About you");
    await selectMenuValue(about.getByRole("combobox",{name:"Primary language",exact:true}),"es");await shown("Spanish").waitFor();
    await selectMenuValue(about.getByRole("combobox",{name:"Religion",exact:true}),"Christianity");await selectMenuValue(about.getByRole("combobox",{name:"Denomination or tradition",exact:true}),"Baptist");
    await p.waitForTimeout(150);assert.equal(await shown("Christianity").count(),0,"a religion is not shown until its own switch is on");assert.equal(await shown("Baptist").count(),0);
    await open("Privacy");await toggle("Religion").check();await shown("Christianity").waitFor();await toggle("Denomination or tradition").check();await shown("Baptist").waitFor();
    await toggle("Religion").uncheck();await shown("Christianity").waitFor({state:"detached"});await toggle("Religion").check();await shown("Christianity").waitFor();
    await choose("Private");assert.deepEqual(await form.evaluate(el=>{const d=new FormData(el);return [d.has("published"),d.has("search_discoverable")];}),[false,false]);
    assert.equal(profileWrites,0,"nothing is stored before Save changes");
    if(process.env.DRASHX_NAV_SHOTS)await p.screenshot({path:`${process.env.DRASHX_NAV_SHOTS}/profile-live-${width}.png`,fullPage:true});
    // A website that is not an address opens its own section, keeps everything typed, and saves nothing.
    const websites=await open("Websites");await websites.getByLabel("Author website",{exact:true}).fill("invalid");await open("About you");
    await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForFunction(()=>document.querySelector('#profile-editor details[data-panel="websites"]').open);assert.equal(profileWrites,0);assert.equal(await field("Name").inputValue(),"Preview Alice");
    await websites.getByLabel("Author website",{exact:true}).fill("https://example.test/");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await save();assert.equal(savedProfile.religion,"Christianity");assert.equal(savedProfile.show_religion,true);assert.equal(savedProfile.denomination,"Baptist");assert.equal(savedProfile.primary_language,"es");
    // Saved choices come back, still private.
    await ready();await open("Privacy");assert(await privacy.getByRole("radio",{name:"Private",exact:true}).isChecked());assert.equal(await privacy.locator("[data-public-details]").isVisible(),false);assert(await form.evaluate(el=>new FormData(el).has("show_religion")),"the hidden choice is kept");
    await open("About you");assert.equal(await readMenuValue(about.getByRole("combobox",{name:"Religion",exact:true})),"Christianity");assert.equal(await field("Bio").inputValue(),"Edited private preview bio");await shown("Christianity").waitFor();
    // Clearing the religion takes it out of the preview and ends its public choice; one chosen later starts hidden.
    await selectMenuValue(about.getByRole("combobox",{name:"Religion",exact:true}),"");await shown("Christianity").waitFor({state:"detached"});await shown("Baptist").waitFor({state:"detached"});
    await save();assert.deepEqual([savedProfile.religion,savedProfile.show_religion,savedProfile.denomination,savedProfile.show_denomination],["",false,"",false]);assert.equal(savedProfile.bio,"Edited private preview bio");
    await ready();await open("About you");await selectMenuValue(about.getByRole("combobox",{name:"Religion",exact:true}),"Islam");await p.waitForTimeout(150);assert.equal(await shown("Islam").count(),0);
    await save();assert.equal(savedProfile.religion,"Islam");assert.equal(savedProfile.show_religion,false);
    // A visitor still finds nothing at the address.
    const guest=await browser.newContext({viewport:{width,height:860}}),g=await guest.newPage();await g.goto(base+"/people/"+handleBefore);assert.equal(await g.getByText("Preview Alice",{exact:true}).count(),0);await guest.close();
    assert.deepEqual(errors,[],"profile hydration must not depend on browser ICU labels");
    console.log(width,"private live preview, public choices tried without saving, religion shown, cleared and hidden, invalid website, save and reload stay private PASS");
    await c.close();
  }
} else for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
 ownerPublished=false;ownerBio="Synthetic private draft";profileWrites=0;
 const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme,serviceWorkers:"block"});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(12000);
 const globalRail=p.locator("[data-global-navigation]:visible");
 const projectRail=p.locator(width<1280?'[data-project-navigation="compact"]:visible':'[data-project-rail]:visible');
 const check=async(kind)=>{
  if(kind==="global"){try{await globalRail.first().waitFor();}catch(e){console.log("DIAGNOSTIC",await p.evaluate(()=>({path:location.pathname,markers:[...document.querySelectorAll("[data-global-navigation]")].map(el=>({class:el.className,hidden:el.hidden,display:getComputedStyle(el).display,rect:el.getBoundingClientRect().toJSON(),anc:[...function*(e){for(let x=e.parentElement;x;x=x.parentElement)yield x;}(el)].slice(0,7).map(x=>({tag:x.tagName,hidden:x.hidden,style:x.getAttribute("style"),display:getComputedStyle(x).display,ariaHidden:x.getAttribute("aria-hidden")}))}))})));throw e;}assert.equal(await globalRail.count(),1);}
  if(kind==="project"){await projectRail.first().waitFor();assert.equal(await projectRail.count(),1);assert.equal(await globalRail.count(),1);}
  if(kind==="home"){await p.locator("#drashx-hero").waitFor();assert.equal(await globalRail.count(),0);}
  if(kind!=="home"){
   assert.equal(await p.locator("[data-mobile-header-overflow]:visible,[data-project-books-trigger]:visible").count(),0,"no redundant top book control or empty overflow");
   assert.equal(await p.locator("[data-site-only-navigation]:visible").count(),0,"no duplicated navigation");
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"no horizontal overflow");
 };
 await p.goto(base);await check("home");
 if(width<1280){const guestNav=p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});await guestNav.waitFor();assert.deepEqual(await guestNav.locator("a,button").evaluateAll(items=>items.map(el=>el.textContent.trim())),["Home","Read","Resources","More"]);assert.equal(await p.locator("[data-project-context]:visible").count(),0);}
 for(const path of ["/browse","/read/genesis/1","/login","/help/user-guide","/legal/terms"]){
  await p.goto(base+path);await check("global");
  assert.equal(await p.getByRole("link",{name:"Search fixture",exact:true}).count(),0,"no guest project data");
 }
 await p.goto(base+"/browse");await p.reload();await check("global");
 if(width<1280){await p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true}).waitFor();assert.equal(await p.locator("[data-project-context]:visible").count(),0);}
 await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 for(const path of ["/projects","/projects/new","/settings","/profile"]){await p.goto(base+path);await check("global");}
 await p.goto(base+"/settings");await check("global");
 const tabs=p.getByRole("tablist",{name:"Settings sections"});await tabs.waitFor();
 const pencil=p.getByRole("button",{name:"Edit full name",exact:true});await pencil.waitFor();
 await pencil.click();const nameField=p.getByLabel("Full name",{exact:true});await nameField.waitFor();await nameField.fill("Unsubmitted text");await nameField.press("Escape");await pencil.waitFor();
 const accountTab=tabs.getByRole("tab",{name:"Account"});await accountTab.focus();await accountTab.press("ArrowRight");
 assert.equal(await tabs.getByRole("tab",{name:"Security"}).getAttribute("aria-selected"),"true");
 await tabs.getByRole("tab",{name:"Help"}).click();await p.getByRole("link",{name:"User Guide",exact:true}).waitFor();assert.equal(await nameField.isVisible(),false);
 await tabs.getByRole("tab",{name:"Legal"}).click();await p.getByRole("tabpanel",{name:"Legal"}).getByRole("link",{name:"Privacy Policy",exact:true}).waitFor();
 await accountTab.click();await pencil.waitFor();assert.equal(await nameField.count(),0);await pencil.click();assert.equal(await nameField.inputValue(),"Fixture Account");await nameField.press("Escape");
 await p.getByRole("main").getByRole("button",{name:"Log out",exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.goto(base+"/profile/view");await p.getByText("Only you can see this.",{exact:true}).waitFor();await p.getByText("Synthetic private draft",{exact:true}).waitFor();
 assert.equal(await p.getByText("sample@example.test",{exact:true}).count(),0);
 await p.getByRole("link",{name:"Edit profile",exact:true}).click();await p.getByRole("textbox",{name:"Name",exact:true}).waitFor();
 await p.getByRole("link",{name:"Back to Profile",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile/view");await p.getByText("Only you can see this.",{exact:true}).waitFor();
 await p.getByRole("link",{name:"Edit profile",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile");await p.locator('textarea[name="bio"]').fill("Updated synthetic private draft");await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile/view");await p.getByText("Only you can see this.",{exact:true}).waitFor();await p.getByRole("article",{name:"Profile preview",exact:true}).getByText("Updated synthetic private draft",{exact:true}).waitFor();assert.equal(profileWrites,1);assert.equal(ownerPublished,false);
 const guest=await browser.newContext({viewport:{width,height:860}});await guest.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const other=await guest.newPage();other.setDefaultTimeout(12000);await other.goto(base+"/people/fixture-author");assert.equal(await other.getByText("Synthetic private draft",{exact:true}).count(),0);assert.equal(await other.getByRole("link",{name:"Edit profile",exact:true}).count(),0);
 ownerPublished=true;await p.goto(base+"/profile/view");await p.waitForURL(url=>url.pathname==="/people/fixture-author");await p.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();await p.getByRole("link",{name:"Edit profile",exact:true}).waitFor();
 await other.goto(base+"/people/fixture-author");await other.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();assert.equal(await other.getByRole("link",{name:"Edit profile",exact:true}).count(),0);
 await guest.addCookies([{name:"sb-127-auth-token",value:session(christian),url:base}]);await other.reload();await other.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();assert.equal(await other.getByRole("link",{name:"Edit profile",exact:true}).count(),0);
 await guest.close();ownerPublished=false;
 await p.goto(base+"/projects/search-fixture");await p.getByRole("heading",{name:"Search fixture",exact:true}).waitFor();await check("project");
 await p.reload();await check("project");
 const pn=p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});
 if(width<1280)await pn.getByRole("button",{name:"Profile",exact:true}).click();
 const utility=width<1280?p.getByRole("navigation",{name:"Profile navigation"}):pn;
 assert.equal(await utility.getByRole("link",{name:"Settings",exact:true}).getAttribute("href"),width<1280?"/settings?section=security":"/settings");
 assert.equal(await utility.getByRole("link",{name:width<1280?"View profile":"Profile",exact:true}).getAttribute("href"),"/profile/view");
 if(width<1280)await p.getByRole("button",{name:"Close navigation"}).click();
 const projectMenu=p.getByRole("button",{name:"Project menu, current: Search fixture",exact:true}).filter({visible:true});await projectMenu.click();const menu=p.getByRole("dialog",{name:"Projects",exact:true});await menu.getByRole("link",{name:"Project manager",exact:true}).click();await p.getByRole("heading",{name:"Projects",exact:true}).waitFor();await check("global");
 const research=p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true}).getByRole("link",{name:"Resources",exact:true});
 await research.focus();await p.keyboard.press("Enter");await p.getByRole("list",{name:"Study tools"}).getByRole("link",{name:"Books",exact:true}).click();
 await p.getByRole("heading",{name:"Books",exact:true}).waitFor();await check("global");
 await p.goto(base+"/projects/unauthorized-fixture");await check("global");
 console.log(width,colorScheme,"global/authorized/guest navigation, refresh and transition PASS");
 await c.close();
}
}finally{await browser?.close();app.kill();api.close();}
