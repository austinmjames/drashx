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

const writingQueries=[];
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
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
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"בְּרֵאשִׁית λόγος Fixture commentary",kind:"note",body:"The matching private commentary. בְּרֵאשִׁית λόγος %_",sort_order:0,author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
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
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,userId] of [[390,jewish],[1280,christian]]){
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(userId),url:base}]);
  const page=await c.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  // The previous chapter is added above without moving the reader off the chapter that was opened, or blanking it.
  await page.addInitScript(()=>{window.blanked=0;const watch=()=>{const x=document.querySelector("[data-reader-content]");if(x&&window.shown&&!x.getClientRects().length)window.blanked++;if(x?.getClientRects().length)window.shown=true;requestAnimationFrame(watch);};watch();});
  await page.goto(base+"/projects/search-fixture/commentary/joel/3");
  await page.locator('[data-reader-chapter][data-chapter="2"]').waitFor();await page.locator('[data-reader-loading="prev"]').waitFor({state:"detached"});await sleep(500);
  assert.equal(new URL(page.url()).pathname,"/projects/search-fixture/commentary/joel/3","stays on the opened chapter");
  assert.match(await page.locator("h1").first().innerText(),/Joel\s*3/);
  assert.ok(Math.abs(await page.locator('[data-reader-chapter][data-chapter="3"]').evaluate(x=>x.getBoundingClientRect().top)-140)<80,"opened chapter keeps its place");
  assert.equal(await page.evaluate(()=>window.blanked),0,"reader never blanks");
  const search=page.getByRole("search",{name:"DrashX search"}).filter({visible:true});await search.waitFor();
  const trigger=search.getByRole("button",{name:"Search type: All",exact:true});
  await trigger.click();await search.getByRole("menuitemradio",{name:"Commentary",exact:true}).click();
  const input=search.getByRole("combobox",{name:"Search DrashX",exact:true});await input.fill("λόγος");
  const results=search.getByRole("listbox",{name:"Search results"});await results.waitFor();
  const result=results.getByRole("option").filter({hasText:"Fixture commentary"});await result.waitFor();
  assert.equal(await results.getByRole("option").count(),1);assert.equal(await results.getByText("בְּרֵאשִׁית λόγος Fixture commentary",{exact:true}).count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  if(width===390)await result.click();else{await input.press("ArrowDown");await input.press("Enter");}
  await page.waitForURL(u=>u.pathname==="/projects/search-fixture/commentary/joel/3"&&u.searchParams.get("v")==="1"&&u.searchParams.get("commentary")==="22"&&u.hash==="#commentary-22");
  const note=page.locator("#commentary-22");await note.waitFor();assert.match(await note.innerText(),/Fixture commentary/);
  assert(writingQueries.some(q=>q.id===userId&&q.slug===project.slug&&q.query==="λόγος"&&q.type==="commentary"));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const res=await c.request.post(base+"/api/search",{data:{q:"%_",type:"commentary",project:project.slug}});
  assert.equal(res.status(),200);assert.match(res.headers()["cache-control"],/private.*no-store/);assert.match(res.headers()["vary"],/Cookie/i);
  const own=(await res.json()).results;assert.equal(own.length,1);assert.equal(own[0].href,"/projects/search-fixture/commentary/joel/3?v=1&commentary=22#commentary-22");
  const before=writingQueries.length;
  assert.deepEqual((await (await c.request.post(base+"/api/search",{data:{q:"λόγος",type:"commentary",project:"private-other"}})).json()).results,[]);
  assert.equal(writingQueries.length,before,"No RPC for another project");
  assert.deepEqual(errors,[]);await c.close();
  console.log(width+"px authorized "+(userId===jewish?"owner":"viewer")+" Greek/RTL title, type filter, verse/entry deep-link, literal matching and private headers PASS");
 }
 for(const actor of [null,Object.keys(accounts)[2]]){
  const c=await browser.newContext();
  if(actor)await c.addCookies([{name:"sb-127-auth-token",value:session(actor),url:base}]);
  const before=writingQueries.length;
  const res=await c.request.post(base+"/api/search",{data:{q:"λόγος",type:"commentary",project:project.slug}});
  assert.deepEqual((await res.json()).results,[]);assert.equal(writingQueries.length,before);
  await c.close();
 }
 console.log("Guest and nonmember cannot invoke project-writing RPC or receive results.");
}finally{await browser?.close();app.kill();api.close();}
