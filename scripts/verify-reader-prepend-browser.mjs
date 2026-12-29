import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
let fixtureEdition="standard";
let ownerPublished=false;
let ownerBio="Synthetic private draft";
let ownerUpdatedAt="2026-01-01T00:00:00Z";
let needsDetails=false;
const roundtrip=process.argv.includes("--profile-roundtrip");
const focusFixture=process.argv.includes("--dec23-focus");
const delayedFixture=process.argv.includes("--delayed-interaction");
const attentionFixture=process.argv.includes("--reader-attention");
const joelSource=attentionFixture?JSON.parse(readFileSync("data/texts/tanakh/joel.json","utf8")).verses:[];
const receiptCalls=[],receipts=new Map();
let attentionReady=true,replyResolved=false,lateAdded=false;
const discussion={id:152,author_id:christian,body:"Synthetic open reply",created_at:"2026-12-01T12:00:00Z",resolved_at:null,reply_to_id:null,thread_root_id:null};
const card=(id,verse,author,title,replies=[])=>({id,verse_id:verse,author_id:author,title,kind:"note",body:"Synthetic collaborative note "+id,project_commentary_discussions:replies,commentary_footnotes:[]});
const attentionCards=()=>[
 card(101,301,jewish,"Own commentary"),
 card(102,302,christian,"New only"),
 card(103,303,christian,"New and review",[{...discussion,resolved_at:replyResolved?"2026-12-02":null}]),
 card(104,304,jewish,"Review only",[{...discussion,id:153}]),
 ...Array.from({length:18},(_,i)=>card(200+i,305,christian,"Scrollable note "+(i+1))),
 ...(lateAdded?[card(300,302,christian,"Arrived after reading")]:[]),
];
const contextFixture=attentionFixture||delayedFixture||focusFixture||process.argv.includes("--mobile-parity")||process.argv.includes("--sidebar-edge")||process.argv.includes("--resources-directory")||process.argv.includes("--project-resume");
// Model the expanded profile schema while remaining compatible with the
// legacy release candidate, which never requests these columns/RPCs.
const profileSchemaDefaults=()=>({show_bio_public:false,show_status_public:false,
  show_primary_language_public:false,show_interests_public:false,show_author_website_public:false,
  show_organization_name_public:false,show_organization_website_public:false,show_photo_public:false,
  show_followers_public:false,show_following_public:false,bookstore_url:"",show_bookstore_public:false,
  avatar_look:null});
const initialProfile=()=>({...profileSchemaDefaults(),public_name:"Fixture Author",handle:"fixture-author",bio:"",status:"",religion:"",show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:true,publication_consent_at:"2026-01-01T00:00:00Z",author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:"2026-01-01T00:00:00Z"});
let savedProfile=initialProfile(),revisionCounter=0;let profileReadError=false;

const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const secondProject={...project,id:11,slug:"second-fixture",title:"Second fixture"};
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
    case "my_username_status": return send(accounts[id]?{handle:id===jewish?"fixture-author":"fixture-reader",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"}:null);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",updated_at:"2026-01-01T00:00:00Z",details_prompted_at:needsDetails?null:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": {
      if(roundtrip){
        if(id!==jewish)return send([]);
        if(req.method==="PATCH"){const chunks=[];for await(const chunk of req)chunks.push(chunk);const payload=JSON.parse(Buffer.concat(chunks));if(params.get("updated_at")!=="eq."+savedProfile.updated_at)return send([]);savedProfile={...savedProfile,...payload,updated_at:new Date(Date.UTC(2026,0,1,0,0,++revisionCounter)).toISOString()};return send([{user_id:id}]);}
        if(profileReadError&&params.get("select")?.includes("public_name")&&params.get("select")?.includes("bio"))return send({code:"XX000",message:"Synthetic read failure"},500);
        return send([savedProfile]);
      }
      if(req.method==="PATCH"){
        assert.equal(id,jewish);assert.equal(params.get("user_id"),"eq."+jewish);
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));assert.equal(row.published,false);assert.equal(row.publication_consent_at,null);assert.equal(row.search_discoverable,false);
        ownerBio=row.bio;ownerUpdatedAt=new Date(Date.parse(ownerUpdatedAt)+1000).toISOString();return send([{user_id:id}]);
      }
      return send(accounts[id]?[{...profileSchemaDefaults(),show_bio_public:id===jewish,public_name:"Fixture Author",handle:id===jewish?"fixture-author":null,bio:id===jewish?ownerBio:"",status:"",religion:accounts[id],show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:id===jewish&&ownerPublished,publication_consent_at:id===jewish&&ownerPublished?"2026-01-01":null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:ownerUpdatedAt}]:[]);
    }
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role},...(contextFixture?[{project_id:11,user_id:id,role}]:[])].filter(p=>!params.has("project_id")||params.get("project_id")==="eq."+p.project_id):[]);
    case "project_browse_traditions":return send(authorized&&focusFixture?[{tradition:"christianity",projects:{slug:project.slug}}]:[]);
    case "projects": return send(authorized?[project,...(contextFixture?[secondProject]:[])].filter(p=>(!params.has("slug")||params.get("slug")==="eq."+p.slug)&&(!params.has("id")||!params.get("id").startsWith("eq.")||params.get("id")==="eq."+p.id)):[]);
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
    case "books": {
      const books=[{id:1,work_id:1,slug:"joel",title:"Joel",osis_code:"Joel",sort_order:29,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[1,2,3,4].map(number=>({number}))},
        {id:2,work_id:2,slug:"jarom",title:"Jarom",osis_code:"Jarom",sort_order:5,works:{title:"Book of Mormon",language_code:"en",sort_order:3},chapters:[{number:1}]},
        {id:3,work_id:2,slug:"omni",title:"Omni",osis_code:"Omni",sort_order:6,works:{title:"Book of Mormon",language_code:"en",sort_order:3},chapters:[{number:1}]}];
      return send(books.filter(b=>(!params.has("osis_code")||params.get("osis_code")==="eq."+b.osis_code)&&(!params.has("slug")||params.get("slug")==="eq."+b.slug)&&(!params.has("id")||params.get("id")==="eq."+b.id)));
    }
    case "reply_thread_capability": case "review_filter_capability": return send(delayedFixture&&authorized);
    case "reply_branch_capability": return send(false);
    case "review_activity_summary": return send(delayedFixture?[{unresolved:0,activity:0,unread:0,attention:0}]:[]);
    case "review_filtered_authors": return send([]);
    case "review_filtered_page": return send([]);
    case "personal_review_summary": return process.argv.includes("--sidebar-edge")&&authorized?send([{unresolved:1,mentions:0,unread:1,attention:1}]):send([]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send(process.argv.includes("--project-menus")?{books:[{id:1,slug:"joel",title:"Joel",work:"tanakh",chapter:1,total:20,covered:2,translated:1},{id:2,slug:"genesis",title:"Genesis",work:"tanakh",chapter:1,total:10,covered:5,translated:4}],commentaries:5,unresolvedReplies:0}: {books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      const bid=Number(params.get("book_id")?.slice(3));
      if(bid===2||bid===3){if(bid===2)await sleep(700);return send([{id:bid===2?201:301,number:1}]);}
      if(params.has("number")&&params.get("number").startsWith("eq.")) {if(n===3)await sleep(700);return send([{id:n,number:n}]);}
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send([1,2,3,4].filter(number=>number>=low&&number<=high).map(number=>({id:number,number})));
    }
    case "verses": if(attentionFixture)return send(joelSource.filter(row=>row.chapter===n&&(!params.has("id")||params.get("id")==="eq."+(n*100+row.number))).map(row=>({id:n*100+row.number,number:row.number,suffix:"",osis_id:row.osisId,original_text:row.original,verse_translations:[{body:row.translation,translation_id:1}]}))); if(n===201||n===301){const osis=n===201?"Jarom":"Omni";return send(Array.from({length:n===201?15:30},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`${osis}.1.${i+1}`,original_text:`Synthetic ${osis} passage ${i+1}`,verse_translations:[{body:`Synthetic ${osis} translation ${i+1}`,translation_id:1}]})));}return send(Array.from({length:[0,20,27,5,21][n]??1},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`Joel.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:n===3&&i===0?"SPIRIT BOUNDARY TEXT":("Sample verse text "+(i+1)),translation_id:1}]})));
    case "work_base_translations": return send([{work_id:1,translation_id:1},{work_id:2,translation_id:1}]);
    case "translations": return send([{id:1,slug:"jps-1917",title:"JPS 1917"}]);
    case "reader_chapter_commentary_unread": {
      if(!attentionFixture)return send([]);
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const p=JSON.parse(Buffer.concat(chunks));
      if(!attentionReady)return send({code:"PGRST202",message:"missing fixture migration"},404);
      return send(authorized&&p.p_project===10&&p.p_chapter===3?attentionCards().filter(c=>c.author_id!==id&&!receipts.get(id)?.has(c.id)).map(c=>({commentary_id:c.id})):[]);
    }
    case "mark_reader_commentaries_read": {
      const chunks=[];for await(const chunk of req)chunks.push(chunk);const p=JSON.parse(Buffer.concat(chunks));
      if(!attentionFixture||!authorized||p.p_project!==10||p.p_chapter!==3||!p.p_commentary_ids.every(cid=>attentionCards().some(c=>c.id===cid&&c.verse_id===p.p_verse&&c.author_id!==id)))return send(null);
      const read=receipts.get(id)??new Set();receipts.set(id,read);p.p_commentary_ids.forEach(cid=>read.add(cid));receiptCalls.push({id,...p});
      return send(p.p_commentary_ids);
    }
    case "project_commentary_discussions": {
      if(!attentionFixture)return send([]);
      const rid=Number(params.get("id")?.slice(3));
      if(rid!==152&&rid!==153)return send([]);
      if(req.method==="PATCH"){const chunks=[];for await(const chunk of req)chunks.push(chunk);const row=JSON.parse(Buffer.concat(chunks));assert.equal(id,jewish);assert.equal(rid,152);replyResolved=row.resolved_at!==null;return send([{id:rid}]);}
      return send([{...discussion,id:rid,resolved_at:rid===152&&replyResolved?"2026-12-02":null}]);
    }
    case "commentaries": if(attentionFixture){
      const verse=params.get("verse_id"),selected=params.get("id");
      return send(authorized&&params.get("project_id")==="eq.10"?attentionCards().filter(c=>(!selected||selected==="eq."+c.id)&&(!verse||verse==="eq."+c.verse_id||verse.startsWith("in.(")&&verse.slice(4,-1).split(",").includes(String(c.verse_id)))):[]);
    } return send(authorized?[{id:22,verse_id:301,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": if(roundtrip)return send(savedProfile.published?{public_name:savedProfile.public_name,handle:savedProfile.handle,bio:savedProfile.bio,status:savedProfile.status,image_data:savedProfile.image_data,author_url:savedProfile.author_url,organization_name:savedProfile.organization_name,organization_url:savedProfile.organization_url,religion:savedProfile.show_religion?savedProfile.religion:"",denomination:savedProfile.show_denomination?savedProfile.denomination:"",project_titles:savedProfile.show_projects?savedProfile.project_titles:[],interests:savedProfile.interests,primary_language:savedProfile.primary_language}:null);return send(ownerPublished?{public_name:"Fixture Author",handle:"fixture-author",bio:"Synthetic author biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"Judaism",denomination:"",project_titles:[],interests:[],primary_language:"en"}:null);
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
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});




let browser;
try {
let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});

if(attentionFixture){
 for(const width of [320,390,768,1280]){
  receipts.clear();receiptCalls.length=0;replyResolved=false;lateAdded=false;attentionReady=true;
  const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,reducedMotion:"reduce",colorScheme:width===390||width===768?"dark":"light",serviceWorkers:"block"});
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();const faults=[];p.on("pageerror",e=>faults.push(e.message));p.setDefaultTimeout(12000);
  const path="/projects/search-fixture/commentary/joel/3";
  const verse=n=>p.locator('[id="Joel.3.'+n+'"]');
  const marker=n=>verse(n).locator("[data-verse-attention]");
  const trigger=n=>verse(n).locator(".verse-commentary-trigger");
  const hasMarker=async(n,kind)=>{await marker(n).waitFor();assert.equal(await marker(n).getAttribute("data-verse-attention"),kind);};
  const saved=id=>receipts.get(jewish)?.has(id);
  const closePane=async()=>{if(width<768){const sheet=p.locator("dialog.studio-commentary-sheet");await sheet.getByRole("button",{name:"Back to reader",exact:true}).click();await sheet.waitFor({state:"hidden"});}};
  const waitRead=async id=>{for(let n=0;n<50&&!saved(id);n++)await sleep(100);assert(saved(id),"visible card receipt missing "+id);};
  try{
   await p.goto(base+path);await hasMarker(2,"new");await hasMarker(3,"review");await hasMarker(4,"review");await hasMarker(5,"new");
   assert.equal(await marker(1).count(),0);
   assert.match(await trigger(3).getAttribute("aria-label"),/New collaborator commentary; Unresolved replies/);
   assert.match(await trigger(4).getAttribute("aria-label"),/Unresolved replies/);
   await sleep(400);assert.equal(receiptCalls.length,0,"prefetched/hidden cards must not be marked read");
   const before=await verse(3).locator('[data-verse-coverage="commentary"]').count();assert.equal(before,1);
   // Actual full pointed Hebrew and exact translation from the repository.
   const source=joelSource.find(row=>row.chapter===3&&row.number===3);
   assert(source&&source.original.length>10);
   assert((await verse(3).innerText()).includes(source.translation));
   const geom=await trigger(3).boundingBox();assert(geom&&geom.width>=44&&geom.height>=44);
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert(!overflow);
   const appearance=await p.evaluate(()=>{
    const a=document.querySelector('[id="Joel.3.2"] [data-verse-attention]'),b=document.querySelector('[id="Joel.3.3"] [data-verse-attention]');
    const styles=[a,b].map(el=>{const style=getComputedStyle(el),box=el.getBoundingClientRect();return {text:el.textContent,width:box.width,height:box.height,fill:style.backgroundColor,ink:style.color,radius:style.borderRadius,pointerEvents:style.pointerEvents,hidden:el.getAttribute("aria-hidden")};});
    return styles;
   });
   assert.equal(appearance[0].text,"");assert.equal(appearance[1].text,"!");
   assert(appearance[1].width>appearance[0].width&&appearance[1].height>appearance[0].height);
   assert(appearance[1].fill!==appearance[1].ink&&appearance[1].fill!==appearance[0].fill&&appearance[1].radius==="50%");
   assert(appearance.every(a=>a.pointerEvents==="none"&&a.hidden==="true"));
   await p.emulateMedia({forcedColors:"active"});
   assert(await marker(3).evaluate(el=>{const st=getComputedStyle(el);return st.backgroundColor!==st.color&&st.forcedColorAdjust==="none"&&el.textContent==="!";}),"forced colors preserve ! inside badge");
   await p.emulateMedia({forcedColors:"none"});
   if(width===390||width===1280){
     await p.waitForTimeout(1000);
     await verse(2).evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));await sleep(350);
     await p.evaluate(()=>window.scrollBy({top:-120,behavior:"instant"}));await sleep(500);
     const badge=await marker(3).boundingBox(),dot=await marker(2).boundingBox();assert(dot&&dot.y>=100&&dot.y<720&&badge&&badge.y>=100&&badge.y<720,JSON.stringify({dot,badge}));
     await p.screenshot({path:"/tmp/drashx-reader-attention/reader-attention-filled-"+width+".png",fullPage:false});
   }
   if(width===768)await p.evaluate(()=>document.documentElement.dir="rtl");
   // Click/keyboard activation is the same existing commentary button, not a separate target.
   await trigger(2).scrollIntoViewIfNeeded();if(width>=768){await trigger(2).focus();await p.keyboard.press("Enter");}else await trigger(2).tap();
   await p.locator('[data-commentary-card][id="commentary-102"]:visible').waitFor();
   await waitRead(102);await closePane();await marker(2).waitFor({state:"detached"});
   assert(!saved(103)&&!saved(200),"opening one verse marked another");
   assert.equal(await verse(2).locator('[data-verse-coverage="commentary"]').count(),1);
   assert(receiptCalls.every(call=>call.p_project===10&&call.p_chapter===3&&call.p_verse===302),"receipt scope");
   // Review has priority and remains after reading; current panel and marker share resolution data.
   await trigger(3).click();await p.locator('[data-commentary-card][id="commentary-103"]:visible').waitFor();await waitRead(103);
   await closePane();await hasMarker(3,"review");
   assert(!((await trigger(3).getAttribute("aria-label"))??"").includes("New collaborator"));
   // Long pane: only visible cards are read; a far-off card remains unread.
   await trigger(5).click();await p.locator('[data-commentary-card][id="commentary-200"]:visible').waitFor();await waitRead(200);
   assert(!saved(217),"offscreen card marked read");
   await closePane();
   // Same account reading persists on refresh/new device; new note remains unread.
   lateAdded=true;replyResolved=true;
   await p.goto(base+path);await hasMarker(2,"new");await marker(3).waitFor({state:"detached"});
   replyResolved=false;await p.reload();await hasMarker(3,"review");
   // Switch active project: no stale markers; absent database migration falls closed.
   await p.goto(base+"/projects/second-fixture/commentary/joel/3");await trigger(2).waitFor();assert.equal(await p.locator("[data-verse-attention]").count(),0);
   attentionReady=false;await p.goto(base+path);await trigger(2).waitFor();assert.equal(await p.locator("[data-verse-attention]").count(),0);assert.equal(await verse(2).locator('[data-verse-coverage="commentary"]').count(),1);
   assert.deepEqual(faults,[]);
   console.log(width,"attention shape priority/accessible label, rails, visible card-only account receipts, refresh/reopen, project boundary and missing migration PASS");
  }finally{await c.close();}
 }
}else
for(const width of [390,1280]){
 const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,reducedMotion:"reduce",serviceWorkers:"block"});
 await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 const p=await c.newPage();p.setDefaultTimeout(30000);const faults=[];p.on("pageerror",e=>faults.push(e.message));
 const root="/projects/search-fixture/commentary/";
 const sticky=(key)=>p.locator(`[data-reader-sticky-header][data-reader-header-key="${key}"]`);
 try{
 for(const [first,second,path,label1,label2] of [["jarom:1","omni:1","omni/1",1,1],["joel:3","joel:4","joel/4",2,3]]){
  numbering=path.startsWith("joel")?"english":undefined;
  await p.goto(base+root+path);await sticky(second).waitFor();
  await p.waitForFunction(()=>Boolean(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height")));
  const previous=p.locator(`[data-reader-key="${first}"]`),opened=p.locator(`[data-reader-key="${second}"]`);
  await p.waitForFunction(key=>document.cookie.split("; ").some(s=>s.startsWith("dx-reader-")&&s.includes(`~${key.split(":")[0]}~${key.split(":")[1]}`)),second);
  const readCookie=()=>p.evaluate(()=>document.cookie.split("; ").find(s=>s.startsWith("dx-reader-"))??"");
  const beforeCookie=await readCookie();
  const before=await opened.locator("[data-reader-chapter-intro]").boundingBox();
  await previous.waitFor();await p.locator('[data-reader-loading="prev"]').waitFor({state:"hidden"});
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

  await sticky(second).waitFor({timeout:5000});assert.equal(await sticky(second).getByRole("button",{name:new RegExp(`^Choose book and chapter: .+ ${label2}$`)}).count(),1);
  await p.waitForURL(`**${root}${path}`);
  const after=await opened.locator("[data-reader-chapter-intro]").boundingBox();
  assert(before&&after&&Math.abs(before.y-after.y)<=2,JSON.stringify({width,second,before,after}));
  assert.equal(await readCookie(),beforeCookie,"Automatic prepend must not rewrite the direct resume cookie");
  console.log(width,second,"direct/prepend anchor Y",before.y,after.y);
  const heading=opened.locator("[data-reader-chapter-heading]");assert.equal(await heading.getAttribute("data-reader-heading-hidden"),null);
  const place=async(gap)=>heading.evaluate(async(el,gap)=>{const h=document.querySelector("[data-reader-sticky-header]");window.scrollBy({top:el.getBoundingClientRect().top-h.getBoundingClientRect().bottom-gap,behavior:"instant"});await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},gap);
  const originalGap=await heading.evaluate(el=>el.getBoundingClientRect().top-document.querySelector("[data-reader-sticky-header]").getBoundingClientRect().bottom);
  if(originalGap>16){await place(originalGap-8);await sticky(second).waitFor();assert.equal(new URL(p.url()).pathname,root+path);}
  await place(Math.max(96,originalGap+64));await sticky(first).waitFor();await sticky(first).getByRole("button",{name:new RegExp(`^Choose book and chapter: .+ ${label1}$`)}).waitFor();
  await place(-8);await sticky(second).waitFor();await sticky(second).getByRole("button",{name:new RegExp(`^Choose book and chapter: .+ ${label2}$`)}).waitFor();
  assert.equal(await p.locator("[data-reader-sticky-header]").count(),1);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(width,first,"→",second,"signed direct route, automatic prepend, both crossing directions, numbering and unchanged cookie PASS");
  await p.goto(base+root+path+"?resume=5");await sticky(second).waitFor();
  await p.waitForFunction(key=>{const verse=document.querySelector(`[data-reader-key="${key}"] [data-reading-verse="5"] article`),h=document.querySelector("[data-reader-sticky-header]");return verse&&h&&verse.getBoundingClientRect().top>=h.getBoundingClientRect().bottom-1&&verse.getBoundingClientRect().top<innerHeight;},second);
  assert.equal(new URL(p.url()).pathname,root+path);
 }
 assert.deepEqual(faults,[]);
 }finally{await c.close();}
}
}finally{await browser?.close();app.kill();api.close();}
