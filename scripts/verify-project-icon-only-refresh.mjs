// Local-only browser fixture; no hosted credentials or network. Run after optimized build.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const owner="41500000-0000-4000-8000-000000000001",viewer="41500000-0000-4000-8000-000000000002",publicId="41500000-0000-4000-8000-000000000003";
const makeUser=id=>({id,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});}
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const project={id:10,slug:"icon-fixture",title:"Icon fixture",description:"Fixture project",owner_id:owner,created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-02T00:00:00Z"};
const initial={project_id:10,shape:"folder",fill:"gold",symbol:"letter",ink:"navy",letter:"ש",icon_config:null};
let badge={...initial},enabled=true,writes=0,approved={shape:"folder",fill:"gold",symbol:"letter",ink:"navy",letter:"ש"},publicationRevision=1,publicationWrites=0,iconWrites=0,rejectIcon=false;
const publishedTitle="Approved project title",publishedAbout="Approved project description";
const api=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost");let id;
 try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const signed=id===owner||id===viewer;
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{let raw="";for await(const c of req)raw+=c;return JSON.parse(raw||"{}");};
 switch(path.pathname.split("/").at(-1)){
 case "user":return signed?send(makeUser(id)):send({message:"Not signed in"},401);
 case "profiles":return send(signed?[{id,full_name:"Fixture Author",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
 case "my_username_status":return send(signed?{handle:"fixture-author",has_claimed:true}:null);
 case "project_members":return send(signed?[{project_id:10,user_id:id,role:id===owner?"owner":"viewer",access_level:id===owner?"admin":"read_only",permissions:[] }]:[]);
 case "projects":return send(signed&&(!path.searchParams.has("owner_id")||id===owner)?[project]:[]);
 case "project_icon_builder_available":return send(signed&&enabled);
 case "project_badges":
  if(req.method==="POST"){if(id!==owner||!enabled)return send({message:"not allowed"},403);const incoming=await body();badge=Array.isArray(incoming)?incoming[0]:incoming;writes++;return send([{project_id:10}]);}
  if(req.method==="DELETE"){if(id!==owner)return send({message:"not allowed"},403);badge=null;writes++;return send([]);}
  return send(signed&&badge?[badge]:[]);
 case "read_published_project":return send(approved?{public_id:publicId,title:publishedTitle,about:publishedAbout,badge:approved,start_date:"2026-01-01",collaborator_count:1,progress:null,show_public_works:false}:null);
 case "my_project_publication":{if(id!==owner)return send(null);const current={...badge};delete current.project_id;if(!current.icon_config)delete current.icon_config;return send({enabled:true,published:true,public_id:publicId,revision:publicationRevision,icon_refresh_ready:true,current_title:project.title,current_about:project.description,current_badge:current,current_start_date:"2026-01-01",current_collaborator_count:1,current_progress:{verses:1,commentary:2,articles:3},published_title:publishedTitle,published_about:publishedAbout,published_badge:approved,published_start_date:"2026-01-01",published_collaborator_count:1,published_progress:null,show_public_works:false});}
 case "set_my_project_publication_icon":{if(id!==owner)return send(false);const input=await body();if(rejectIcon)return send(false);assert.equal(input.p_project,10);assert.equal(input.p_revision,publicationRevision);assert.deepEqual(input.p_previous_badge,approved);assert.deepEqual(input.p_badge.icon_config,badge.icon_config);approved=input.p_badge;publicationRevision++;iconWrites++;return send(true);}
 case "set_my_project_publication_details":{if(id!==owner)return send(false);const input=await body();assert.equal(input.p_revision,publicationRevision);assert.deepEqual(input.p_badge.icon_config,badge.icon_config);approved=input.p_badge;publicationRevision++;publicationWrites++;return send(true);}
 case "project_progress":return send(null);
 default:return send([]);
 }
});
api.listen(0,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4770),base="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});

let browser;
try{
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/login")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]});
 for(const width of [390,1280]){
 badge={...initial};approved={shape:"folder",fill:"gold",symbol:"letter",ink:"navy",letter:"ש"};publicationRevision=1;writes=0;publicationWrites=0;iconWrites=0;rejectIcon=false;
 const c=await browser.newContext({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:"block"});await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await c.newPage();page.setDefaultTimeout(30000);
 await page.goto(base+"/projects/icon-fixture");await page.getByRole("button",{name:"Edit project icon"}).click();
 const dlg=page.getByRole("dialog",{name:"Project icon"});await dlg.getByRole("img",{name:"Icon fixture icon preview"}).waitFor();await dlg.getByRole("tab",{name:"Logo"}).click();await dlg.getByRole("slider",{name:"Logo scale"}).press("End");await dlg.getByRole("button",{name:"Save",exact:true}).click();await dlg.waitFor({state:"hidden"});
 assert.equal(writes,1);assert.equal(publicationWrites,0);await page.getByRole("link",{name:/Update public icon/}).waitFor();await page.reload();await page.getByRole("link",{name:/Update public icon/}).waitFor();
 const g=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"}),gp=await g.newPage();await gp.goto(base+"/published-projects/"+publicId);await gp.getByRole("heading",{name:publishedTitle}).waitFor();await gp.getByText(publishedAbout,{exact:true}).waitFor();assert.equal(await gp.locator("[aria-label='Public project header'] [data-rich-project-badge]").count(),0);assert.equal(await gp.getByRole("link",{name:/Update public icon/}).count(),0);
 await page.getByRole("link",{name:/Update public icon/}).click();const review=page.locator("[data-public-icon-review]");await review.waitFor();assert.equal(await review.locator("[data-rich-project-badge]").count(),1);assert.equal(await page.locator("#project-publication details").evaluate(e=>e.open),false);
 rejectIcon=true;await review.getByRole("button",{name:"Publish icon only"}).click();await page.getByText("The public icon was not changed. Refresh and review it again.",{exact:true}).waitFor();assert.equal(iconWrites,0);assert.equal(publicationWrites,0);await gp.reload();assert.equal(await gp.locator("[aria-label='Public project header'] [data-rich-project-badge]").count(),0);
 rejectIcon=false;await page.reload();await page.getByRole("button",{name:"Publish icon only"}).click();await page.getByText("Public project icon updated.",{exact:true}).waitFor();assert.equal(iconWrites,1);assert.equal(publicationWrites,0);
 await gp.reload();await gp.locator("[aria-label='Public project header'] [data-rich-project-badge]").waitFor();await gp.getByRole("heading",{name:publishedTitle}).waitFor();await gp.getByText(publishedAbout,{exact:true}).waitFor();assert.equal(await page.getByRole("link",{name:/Update public icon/}).count(),0);assert.equal(await page.locator("#project-publication details").evaluate(e=>e.open),false);
 await g.close();await c.close();console.log("PASS "+width+"px icon-only owner consent; rejection leaves approved snapshot intact; success preserves unrelated published title/about, full details stay collapsed.");
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}api.closeAllConnections();api.close();}
