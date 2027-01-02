import {checkArt,checkShare,stubShare} from "./public-share-checks.mjs";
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
const [jewish,christian,admin]=Object.keys(accounts);
const newReader="10000000-0000-4000-8000-000000000004";accounts[newReader]="Judaism";
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}

const writingQueries=[];
const publicId='a1500000-0000-4000-8000-000000000001',announcementId='a1500000-0000-4000-8000-000000000002';
let enabled=true,visible=true,entries=[],following=new Set(),scopeSummary=null;
const workMode=process.argv.includes("--published-work-only");
const workId="72000000-0000-4000-8000-000000000001",alternateId="72000000-0000-4000-8000-000000000002",linkId="72000000-0000-4000-8000-000000000003";
const publicNote={id:workId,kind:"commentary",title:"Public selected commentary",body:"Only the approved commentary.",reference:"Genesis 1:1",footnotes:[],byline:"Approved byline",book_slug:"genesis",chapter_number:1,project_public_id:publicId,published_at:"2026-12-28T00:00:00Z"};
const publicArticle={...publicNote,id:alternateId,kind:"article",title:"Public alternate article",body:"Only the approved article.",reference:"Project article",book_slug:null,chapter_number:null};
const relatedId="72000000-0000-4000-8000-000000000009";
let showPublicWorks=true,relatedVisible=true;
const socialMode=process.argv.includes("--interaction-social-only");let socialLiked=false,socialComments=[],socialWrites=[];
const socialSummary=()=>({id:announcementId,like_count:Number(socialLiked),comment_count:socialComments.length,liked:socialLiked,can_interact:true});
const publication={enabled:true,published:true,public_id:publicId,revision:1,current_title:'Search fixture',current_about:'Public description',current_icon:null,published_title:'Search fixture',published_about:'Public description',published_icon:null};

const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01",description:"Public description",updated_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian || id===admin;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?(workMode?notice.version:"2026-12-20.1"):"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role,access_level:id===admin?"admin":null,permissions:[]}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": return send([]);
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"בְּרֵאשִׁית λόγος Fixture commentary",kind:"note",body:"The matching private commentary. בְּרֵאשִׁית λόγος %_",sort_order:0,author_id:jewish,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "read_published_project": return send(visible?{public_id:publicId,title:project.title,about:project.description,icon:null,start_date:"2026-01-01",collaborator_count:2,progress:null,show_public_works:workMode&&showPublicWorks,scope_summary:scopeSummary}:null);
    case "read_published_work": {let raw="";for await(const chunk of req)raw+=chunk;const {p_public_id}=JSON.parse(raw||"{}");return send(workMode&&visible?(p_public_id===workId?publicNote:p_public_id===alternateId?publicArticle:null):null);}
    case "list_related_public_works": return send(workMode&&visible&&relatedVisible?[{...publicArticle,id:relatedId,title:"Related work אחר"}]:[]);
    case "list_public_project_works": return send(workMode&&visible&&showPublicWorks?[publicNote,publicArticle]:[]);
    case "read_link_share": {let raw="";for await(const chunk of req)raw+=chunk;const {p_id}=JSON.parse(raw||"{}");return send(workMode&&p_id===linkId?{...publicNote,id:linkId,project_tag:null,religion_tag:null,shared_at:publicNote.published_at}:null);}
    case "managed_public_project": return send(visible&&(id===jewish||id===admin)?project.slug:null);
    case "my_project_publication": return send(id===jewish?publication:null);
    case "read_project_community": return send(enabled&&visible?{announcements:entries.filter(e=>e.active).map(({id,title,body,updated_at})=>({id,title,body,updated_at})),can_follow:!!accounts[id],following:following.has(id)}:null);
    case "my_project_community": return send(enabled&&(id===jewish||id===admin)?{published:visible,announcements:entries}:null);
    case "read_project_announcement_discussion_summaries": return send(socialMode?[socialSummary()]:[]);
    case "read_project_announcement_comments": if(socialMode){await sleep(700);return send({summary:socialSummary(),comments:socialComments});}return send(null);
    case "set_project_announcement_like": {if(!socialMode||!authorized)return send(null);let raw="";for await(const c of req)raw+=c;const v=JSON.parse(raw);socialWrites.push("like");await sleep(700);socialLiked=v.p_liked;return send(socialSummary());}
    case "set_project_announcement_comment_reply": {if(!socialMode||!authorized)return send(false);let raw="";for await(const c of req)raw+=c;const v=JSON.parse(raw);socialWrites.push(v.p_mode);await sleep(700);const now="2026-12-24T00:00:00Z";if(v.p_mode==="create"){socialComments.push({id:v.p_comment,body:v.p_body,created_at:now,updated_at:now,revision:1,name:"Reader",handle:null,contributor:true,is_mine:true,can_edit:true,can_delete:true,parent_id:v.p_parent,depth:v.p_parent?1:0,reply_to_name:v.p_parent?"Reader":null});}else if(v.p_mode==="edit"){socialComments=socialComments.map(c=>c.id===v.p_comment?{...c,body:v.p_body,revision:c.revision+1}:c);}else if(v.p_mode==="delete"){socialComments=socialComments.filter(c=>c.id!==v.p_comment);}return send(true);}
    case "set_project_following": {let raw='';for await(const c of req)raw+=c;const v=JSON.parse(raw);if(!enabled||!visible||!accounts[id]||v.p_public_id!==publicId)return send(false);if(v.p_follow)following.add(id);else following.delete(id);return send(true);}
    case "set_project_announcement": {let raw='';for await(const c of req)raw+=c;const v=JSON.parse(raw);if((id!==jewish&&id!==admin)||!enabled)return send(false);if(v.p_mode==='delete'){entries=[];return send(true);}if(!visible)return send(false);entries=[{id:announcementId,title:v.p_title,body:v.p_body,updated_at:new Date().toISOString(),revision:(entries[0]?.revision??0)+1,active:true}];return send(true);}
    case "link_share_available": return send(authorized);
    case "work_publication_available": return send(false);
    case "my_link_share": return send(id===jewish?{enabled:true,can_author:true,can_owner:true,state:"none",revision:0,id:null,visible:false,source_changed:false,source_hash:"a".repeat(64),source:{title:"Fixture article",body:"The matching private article.",reference:"Joel 3",footnotes:[]},snapshot:null}:null);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "search_project_writing": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));
      writingQueries.push({id,slug:info.p_slug,query:info.p_query,type:info.p_type});
      if(!authorized || info.p_slug!==project.slug) return send([]);
      return send([
        {kind:"article",entry_id:18,book:"joel",chapter:3,label:"Fixture article"},
        {kind:"commentary",entry_id:22,book:"joel",chapter:3,verse:1,label:"בְּרֵאשִׁית λόγος Fixture commentary"},
      ].filter(row=>(info.p_type==="all"||info.p_type===row.kind)&&(row.label+(row.kind==="commentary"?" The matching private commentary %_":" The matching private article")).includes(info.p_query)));
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4574",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  cwd:process.env.DRASHX_TEST_APP_ROOT??process.cwd(),
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});





let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
 if(workMode){
  const path="/published-works/"+workId,raw=await (await fetch(base+path,{headers:{"user-agent":"Twitterbot/1.0"}})).text();assert(raw.includes("Public selected commentary")&&raw.includes("og:image")&&raw.includes("card.png"));
  const image=await fetch(base+path+"/card.png");assert.equal(image.status,200);assert.equal(image.headers.get("content-type"),"image/png");
  for(const width of [320,390,768,1280]){
   enabled=true;visible=true;showPublicWorks=true;following.clear();
   const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768});await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const p=await c.newPage();p.setDefaultTimeout(15000);
   await p.goto(base+path);await p.getByRole('heading',{name:publicNote.title}).waitFor();assert(await p.getByRole('region',{name:'Referenced public Scripture'}).isVisible());await p.getByRole('button',{name:'Follow this project',exact:true}).waitFor();assert.equal(await p.getByRole('link',{name:'Back to project'}).getAttribute('href'),'/published-projects/'+publicId);assert(!await p.getByText(publicArticle.body,{exact:true}).count());
   const more=p.locator('section').filter({has:p.getByRole('heading',{name:'Read more',exact:true})}).last(),related=more.getByRole('link',{name:/Related work/});await related.waitFor();assert.equal(await related.getAttribute('href'),'/published-works/'+relatedId);assert((await related.boundingBox()).height>=44);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.DRASHX_SHOTS){await more.scrollIntoViewIfNeeded();await p.screenshot({path:process.env.DRASHX_SHOTS+'/more-'+width+'.png'});}
   if(width===390){relatedVisible=false;await p.reload();await p.getByRole('heading',{name:publicNote.title}).waitFor();await p.waitForTimeout(300);assert.equal(await p.getByRole('heading',{name:'Read more',exact:true}).count(),0);relatedVisible=true;await p.reload();await related.waitFor();}

   if(width<1024){assert(!await p.getByRole('navigation',{name:'Browse published project work'}).isVisible());await p.getByText('Browse published work (2)',{exact:true}).click();}
   const nav=p.getByRole('navigation',{name:'Browse published project work'});await nav.waitFor();assert.equal(await nav.getByRole('link',{name:/Public selected commentary/}).getAttribute('aria-current'),'page');await nav.getByRole('link',{name:/Public alternate article/}).click();await p.getByRole('heading',{name:publicArticle.title}).waitFor();assert(!await p.getByRole('region',{name:'Referenced public Scripture'}).count());assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goto(base+path);await p.getByRole('button',{name:'Follow this project',exact:true}).click();await p.waitForURL(/\/register\?next=/);const next=new URL(p.url()).searchParams.get('next');assert(next?.startsWith('/community-intent?'));assert(!following.size);
   await c.addCookies([{name:'sb-127-auth-token',value:session(newReader),url:base}]);await p.goto(base+next);await p.waitForURL(/\/published-projects\//);assert(following.has(newReader));await p.getByRole("link",{name:"Start your own commentary"}).waitFor();assert.equal(await p.getByRole("link",{name:"Start your own commentary"}).getAttribute("href"),"/projects/new");await p.goto(base+path);await p.getByRole('button',{name:'Unfollow',exact:true}).click();await p.getByRole('button',{name:'Follow this project',exact:true}).waitFor();assert(!following.has(newReader));
   await c.addCookies([{name:'sb-127-auth-token',value:session(jewish),url:base}]);await p.goto(base+path);await p.getByRole('button',{name:'Follow this project',exact:true}).click();await p.getByRole('button',{name:'Unfollow',exact:true}).waitFor();assert(following.has(jewish));await p.goto(base+'/published-projects/'+publicId);await p.getByRole('button',{name:'Unfollow',exact:true}).waitFor();assert(!await p.getByRole('link',{name:'Start your own commentary'}).count());
   await p.goto(base+path);showPublicWorks=false;await p.reload();await p.getByRole('heading',{name:publicNote.title}).waitFor();assert(!await p.getByRole('navigation',{name:'Browse published project work'}).count());
   await p.goto(base+'/shared-works/'+linkId);await p.getByRole('heading',{name:publicNote.title}).waitFor();assert(!await p.getByRole('region',{name:'Discover the project'}).count());assert(!await p.getByRole('button',{name:'Follow this project'}).count());
   visible=false;await p.goto(base+path);await p.getByText(/not found|unavailable/i).first().waitFor();assert(!await p.getByRole('button',{name:'Follow this project'}).count());await c.close();console.log(width+'px published commentary and article selector, guest follow intent, signed-in follow/unfollow, hidden works, existing-member CTA suppression, link-only isolation PASS');
  }
 }else if(socialMode){
  entries=[{id:announcementId,title:"Delayed public update",body:"Synthetic update",updated_at:"2026-12-24T00:00:00Z",revision:1,active:true}];
  const c=await browser.newContext({viewport:{width:390,height:860},colorScheme:"dark",hasTouch:true,isMobile:true});
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);const p=await c.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.goto(base+"/published-projects/"+publicId);const discussion=p.locator("[data-announcement-discussion]");
  const like=discussion.getByRole("button",{name:"Like announcement, 0 likes",exact:true});await like.click();await discussion.getByText("Adding like…",{exact:true}).waitFor();assert(await discussion.getByRole("button",{name:"Unlike announcement, 1 likes",exact:true}).isDisabled());await discussion.getByText("Adding like…",{exact:true}).waitFor({state:"hidden"});assert.deepEqual(socialWrites,["like"]);
  await discussion.getByRole("button",{name:"0 comments",exact:true}).click();await discussion.getByText("Loading comments…",{exact:true}).waitFor();await discussion.getByText("No comments yet.",{exact:true}).waitFor();
  const composer=discussion.getByRole("textbox",{name:"Write a public comment"});await composer.fill("Synthetic public comment");await discussion.getByRole("button",{name:"Post comment",exact:true}).click();await discussion.getByText("Posting comment…",{exact:true}).waitFor();assert(await composer.isDisabled());assert(await discussion.getByRole("button",{name:"Posting…",exact:true}).isDisabled());await discussion.locator("li p").filter({hasText:/^Synthetic public comment$/}).waitFor();await discussion.getByText("Posting comment…",{exact:true}).waitFor({state:"hidden"});assert.deepEqual([...socialWrites],["like","create"]);
  await discussion.getByRole("button",{name:"Edit comment",exact:true}).click();await discussion.getByRole("textbox",{name:"Edit public comment"}).fill("Synthetic amended comment");await discussion.getByRole("button",{name:"Save edit",exact:true}).click();await discussion.getByText("Saving comment…",{exact:true}).waitFor();await discussion.getByRole("textbox",{name:"Edit public comment"}).waitFor({state:"hidden"});await discussion.locator("li p").filter({hasText:/^Synthetic amended comment$/}).waitFor();await discussion.getByText("Saving comment…",{exact:true}).waitFor({state:"hidden"});assert.deepEqual([...socialWrites],["like","create","edit"]);
  await discussion.getByRole("button",{name:"Delete your comment",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Remove comment",exact:true}).click();await discussion.getByText("Removing comment…",{exact:true}).waitFor();await discussion.getByText("No comments yet.",{exact:true}).waitFor();await discussion.getByText("Removing comment…",{exact:true}).waitFor({state:"hidden"});assert.deepEqual([...socialWrites],["like","create","edit","delete"]);
  assert.deepEqual(errors,[]);await c.close();console.log("Delayed public social actions: immediate pending labels, single writes, edit/delete confirmation and cleanup PASS");
 }else if(process.argv.includes("--compact-public-only")){
  project.description="";scopeSummary={scope:true,completion:true,names:true,items:[{title:"Matthew",total:1071,covered:89,translation:"Fixture New Testament"},{title:"Luke",total:1150,covered:1,translation:"Fixture New Testament"}],total:{total:2221,covered:90}};
  for(const [width,scheme,signedIn] of [[320,"light",false],[390,"dark",true],[390,"light",false],[768,"dark",false],[1280,"light",true]]){
   project.description=width===390?"A verse by verse study of Matthew and Luke.":"";
   const c=await browser.newContext({viewport:{width,height:880},colorScheme:scheme,hasTouch:width<768,isMobile:width<768});
   if(signedIn)await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
   await stubShare(c);const p=await c.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.goto(base+"/published-projects/"+publicId);
   await p.getByRole("heading",{name:project.title,exact:true}).waitFor();
   assert.equal(await p.locator('header[aria-label="Public project header"]').getByText("Started",{exact:true}).count(),1);
   assert.equal(await p.locator('header[aria-label="Public project header"]').getByText("Collaborators",{exact:true}).count(),1);
   const edit=p.getByRole("link",{name:"Edit project",exact:true});if(signedIn){await edit.waitFor();assert.equal(await edit.getAttribute("href"),"/projects/search-fixture#project-details");
    const follow=await p.getByRole("button",{name:"Follow project",exact:true}).boundingBox(),box=await edit.boundingBox();assert(box.height>=44&&box.y===follow.y&&box.x+box.width<=follow.x,"Edit sits just before Follow");}
   else assert.equal(await edit.count(),0,"Guests see no Edit");
   assert.equal(await p.getByRole("heading",{name:"About",exact:true}).count(),0);
   const top=p.locator('header[aria-label="Public project header"]');await checkArt(top,"[data-project-badge]",width);if(project.description){assert.equal(await top.getByText(project.description,{exact:true}).count(),1);assert.equal(await p.getByRole("main").getByText(project.description,{exact:true}).count(),1);}
   const followed=await top.getByRole("button",{name:"Follow project",exact:true}).boundingBox(),shared=await top.getByRole("button",{name:"Share project",exact:true}).boundingBox();assert(followed.x+followed.width<=shared.x&&Math.abs(followed.y-shared.y)<2,"Share sits just after Follow");
   assert.equal(await p.getByRole("region",{name:"Project announcements"}).count(),0);
   const scope=p.getByRole("region",{name:"Project scope and completion"});await scope.waitFor();
   const expand=scope.getByRole("button",{name:"Expand project scope breakdown",exact:true});assert.equal(await expand.getAttribute("aria-expanded"),"false");assert.equal(await scope.getByRole("progressbar").count(),1);assert.equal(await scope.getByRole("heading",{name:"Matthew",exact:true}).count(),0);assert(await expand.evaluate(el=>el.getBoundingClientRect().height>=44));
   if(width<768)await expand.tap();else{await expand.focus();await expand.press("Enter");}
   assert.equal(await scope.getByRole("button",{name:"Collapse project scope breakdown"}).getAttribute("aria-expanded"),"true");assert.equal(await scope.getByRole("heading",{name:"Matthew",exact:true}).count(),1);
   assert.equal(await scope.getByText("<0.1% complete",{exact:true}).count(),1);
   assert.equal(await scope.getByText("1 / 1,150 verses",{exact:true}).count(),1);
   const progress=scope.getByRole("progressbar").first();assert.equal(await progress.getAttribute("value"),"90");
   assert.equal(await progress.getAttribute("max"),"2221");
   const styles=await progress.evaluate(e=>({fill:getComputedStyle(e,"::-webkit-progress-value").backgroundColor,primary:getComputedStyle(e).getPropertyValue("--md-sys-color-primary").trim(),height:e.getBoundingClientRect().height,top:e.getBoundingClientRect().top}));
   assert(styles.height<=8&&styles.height>=4,"compact progress");if(width<768)assert(styles.top<420,"scope no longer buried beneath empty placeholders");
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await scope.getByRole("button",{name:"Collapse project scope breakdown"}).click();assert.equal(await scope.getByRole("progressbar").count(),1);assert.equal(await scope.getByRole("heading",{name:"Luke",exact:true}).count(),0);
   await p.screenshot({path:(process.env.SHOTS??"/tmp")+"/public-project-condensed-"+width+"-"+scheme+"-"+(signedIn?"member":"guest")+".png"});
   await checkShare(p,{label:"Share project",path:"/published-projects/"+publicId,title:project.title});assert.equal(await p.locator('link[rel="canonical"]').getAttribute("href").then(href=>new URL(href).pathname),"/published-projects/"+publicId);
   visible=false;await p.reload();await p.getByRole("heading",{name:"This project is private."}).waitFor();assert.equal(await p.getByRole("progressbar").count(),0);assert.equal(await p.getByRole("button",{name:"Share project"}).count(),0,"Nothing to share when private");visible=true;
   assert.deepEqual(errors,[]);await c.close();console.log(width+"px "+scheme+" condensed public project, compact progress and private isolation PASS",styles);
  }
 }else{
 // Longer than one line, so it keeps its own About section below the header.
 project.description="Public description\nof a verse by verse study.";
 for(const width of [320,390,1280]){
  entries=[];following.clear();enabled=true;visible=true;
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme:width===390?'dark':'light',forcedColors:width===390?'active':'none',serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:'sb-127-auth-token',value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/projects/search-fixture');await p.getByText('Announcements',{exact:true}).click();await p.getByRole('button',{name:'New announcement'}).click();await p.getByLabel('Title',{exact:true}).fill('Hebrew update בְּרֵאשִׁית');await p.getByLabel('Announcement',{exact:true}).fill('A public scholarly update.');await p.getByRole('button',{name:'Publish',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'Publish',exact:true}).click();await p.getByRole('button',{name:/Edit Hebrew update/}).waitFor();assert.equal(entries.length,1);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.getByRole('button',{name:/Edit Hebrew update/}).click();await p.getByLabel('Title',{exact:true}).fill('Revised note');await p.getByRole('button',{name:'Publish',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'Publish',exact:true}).click();await p.getByRole('button',{name:'Edit Revised note'}).waitFor();
  await p.goto(base+'/published-projects/'+publicId);await p.getByRole('heading',{name:'Revised note'}).waitFor();await p.locator('header[aria-label="Public project header"]').getByRole('button',{name:'Follow project'}).click();await p.getByRole('button',{name:'Unfollow'}).waitFor();assert(following.has(jewish));await p.getByRole('button',{name:'Unfollow'}).click();await p.getByRole('button',{name:'Follow project'}).waitFor();assert(!following.has(jewish));const savedEntry=entries[0];entries=[...Array.from({length:6},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i+100).padStart(12,'0'),title:'Prior update '+i,body:'Old synthetic update',updated_at:'2026-01-0'+(i+1)+'T00:00:00.000Z',revision:1,active:true})),savedEntry];await p.reload();const board=p.getByRole('region',{name:'Project announcements'});await board.getByRole('heading',{name:'Revised note'}).waitFor();assert.equal(await board.locator('li:visible').count(),width<768?1:7);assert.equal(await board.locator('li:visible').first().getByRole('heading').innerText(),'Revised note');if(width<768){await board.getByRole('button',{name:'Previous updates'}).click();assert.equal(await board.locator('li:visible').count(),7);}else{const bounds=await board.boundingBox();const about=await p.getByRole('heading',{name:'About',exact:true}).boundingBox();assert(bounds.x>about.x);}entries=[savedEntry];assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(base+'/projects/search-fixture');await p.getByText('Announcements',{exact:true}).click();await p.getByRole('button',{name:'Delete Revised note'}).click();await p.keyboard.press('Escape');assert.equal(entries.length,1);await p.getByRole('button',{name:'Delete Revised note'}).click();await p.getByRole('dialog').getByRole('button',{name:'Delete',exact:true}).click();await p.getByText('No announcements yet.').waitFor();assert.equal(entries.length,0);assert.deepEqual(errors,[]);await c.close();console.log(width+'px owner CRUD/cancel, public read, follow/unfollow PASS');
 }
 for(const [user,expected] of [[christian,false],[admin,true]]){const c=await browser.newContext({viewport:{width:390,height:860}});await c.addCookies([{name:'sb-127-auth-token',value:session(user),url:base}]);const p=await c.newPage();await p.goto(base+'/projects/search-fixture');await p.getByRole('region',{name:'Project details',exact:true}).waitFor();assert.equal(await p.getByText('Announcements',{exact:true}).count(),Number(expected));if(expected){await p.getByText('Announcements',{exact:true}).click();await p.getByRole('button',{name:'New announcement'}).waitFor();}await c.close();}console.log('Granular project Admin vs viewer controls PASS');
 const anon=await browser.newContext({viewport:{width:390,height:850}});const p=await anon.newPage();await p.goto(base+'/published-projects/'+publicId);await p.getByRole('button',{name:'Follow project'}).waitFor();assert.equal(await p.getByRole('link',{name:'Edit project'}).count(),0);enabled=false;await p.reload();await p.getByRole('heading',{name:project.title}).waitFor();assert.equal(await p.getByRole('region',{name:'Project announcements'}).count(),0);visible=false;await p.reload();assert.equal(await p.getByRole('heading',{name:project.title}).count(),0);await anon.close();console.log('Anonymous sign-in CTA, gate-off and hidden fail-closed PASS');
 }
}finally{await browser?.close();app.kill();api.close();}
