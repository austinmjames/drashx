// Actual locally restored DB through browser and Next routes; no hosted services.
// Run optimized local build first, install PGlite separately, and set DRASHX_PGLITE_MODULE.
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,readdirSync} from "node:fs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const modulePath=process.env.DRASHX_PGLITE_MODULE;
assert(modulePath,"Use a disposable PGlite installation");
const {PGlite}=await import(modulePath),db=new PGlite();
const owner="19400000-0000-4000-8000-000000000001",editor="19400000-0000-4000-8000-000000000002";
const makeUser=id=>({id,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
let queue=Promise.resolve();
function asActor(id,callback){
 const run=queue.then(async()=>{
  await db.exec("begin");
  try{
    await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
    await db.exec("set local role authenticated");
    const result=await callback();await db.exec("commit");return result;
  }catch(e){await db.exec("rollback");throw e;}
 });
 queue=run.catch(()=>{});return run;
}
let api,app,browser;
const base=`http://127.0.0.1:${process.env.DRASHX_TEST_PORT??"4598"}`,apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT??"4597");
try{
 await db.exec(readFileSync("supabase/tests/auth_stub.sql","utf8"));
 for(const f of readdirSync("supabase/migrations").filter(x=>x.endsWith(".sql")).sort())await db.exec(readFileSync("supabase/migrations/"+f,"utf8"));
 const fixture=readFileSync("supabase/tests/project_backup.sql","utf8").split("set local role authenticated;")[0];
 await db.exec(fixture+"\nupdate private.project_backup_controls set enabled=true;commit;");
 api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost"),endpoint=path.pathname.split("/").at(-1),params=path.searchParams;
  let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const signed=[owner,editor].includes(id);
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  try{
   switch(endpoint){
    case "user":return signed?send(makeUser(id)):send({message:"Sign in"},401);
    case "profiles":return send(signed?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents":return send(fixturePublication);
    case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "project_members":return send(signed?await asActor(id,async()=>{
      const result=(await db.query("select * from public.project_members")).rows;
      return result.filter(row=>(!params.has("project_id")||params.get("project_id")==="eq."+row.project_id)&&(!params.has("user_id")||params.get("user_id")==="eq."+row.user_id));
    }):[]);
    case "projects":return send(signed?await asActor(id,async()=>{
      const result=(await db.query("select id,slug,title,description,owner_id,created_at,updated_at,export_settings from public.projects")).rows;
      return result.filter(row=>(!params.has("slug")||params.get("slug")==="eq."+row.slug)&&(!params.has("id")||params.get("id")==="eq."+row.id||params.get("id").startsWith("in.")));
    }):[]);
    case "project_backup_available":{const a=signed&&await asActor(id,async()=>(await db.query("select public.project_backup_available() r")).rows[0].r);return send(a);}
    case "download_project_backup":
    case "preview_project_backup":
    case "restore_project_backup":{
      if(!signed)return send({code:"42501",message:"Forbidden"},403);
      const chunks=[];for await(const c of req)chunks.push(c);
      const input=JSON.parse(Buffer.concat(chunks).toString());
      const result=await asActor(id,async()=>{
        if(endpoint==="download_project_backup")return (await db.query("select public.download_project_backup($1::bigint) r",[input.p_project])).rows[0].r;
        if(endpoint==="preview_project_backup")return (await db.query("select public.preview_project_backup($1::text) r",[input.p_archive])).rows[0].r;
        return (await db.query("select public.restore_project_backup($1::text,$2::text,$3::text,$4::uuid) r",[input.p_archive,input.p_title,input.p_slug,input.p_request])).rows[0].r;
      });
      return send(result);
    }
    case "project_progress":{
      const chunks=[];for await(const c of req)chunks.push(c);
      const input=JSON.parse(Buffer.concat(chunks).toString());
      return send(signed?await asActor(id,async()=>(await db.query("select public.project_progress($1::bigint) r",[input.p_project_id])).rows[0].r):null);
    }
    case "project_books":return send([]);
    case "accept_my_invites":return send(null);
    case "my_project_invitations":return send([]);
    case "public_profile_drafts":return send([]);
    default:return send([]);
   }
  }catch(e){console.error("fixture",endpoint,e.code,e.message);return send({code:e.code??"XX000",message:"Fixture error"},e.code==="42501"?403:409);}
 });
 api.listen(apiPort,"127.0.0.1");await once(api,"listening");
 app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(new URL(base).port)],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PROJECT_BACKUP_ENABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${apiPort}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"]
 });
 let ready=false;
 for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(2000)})).ok;}catch{}if(!ready)await sleep(150);}
 assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 let file;
 const original=await asActor(owner,async()=>(await db.query("select public.download_project_backup((select id from public.projects where slug='backup-fixture')) r")).rows[0].r);
 for(const [width,color] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]]){
  const ctx=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:color,serviceWorkers:"block",acceptDownloads:true});
  await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await ctx.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);
  const page=await ctx.newPage();page.setDefaultTimeout(15000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/projects/backup-fixture?tab=settings");
  const backupButton=page.getByRole("button",{name:"Download backup"});await backupButton.waitFor();
  const downloaded=page.waitForEvent("download");await backupButton.click();
  const backup=await downloaded;file=readFileSync(await backup.path());
  assert.equal(file.toString("utf8"),original);
  assert.equal(backup.suggestedFilename(),"backup-fixture-drashx-backup-v1.json");
  await page.goto(base+"/projects");await page.getByRole("link",{name:"Restore backup",exact:true}).click();
  await page.getByRole("heading",{name:"Restore a backup"}).waitFor();
  await page.getByLabel("Backup JSON file").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:file});
  await page.getByRole("heading",{name:"Backup preview"}).waitFor().catch(async e=>{console.log(await page.getByRole("region",{name:"Backup file restoration"}).innerText());throw e;});
  await page.getByText("1 commentary entry",{exact:true}).waitFor();
  await page.getByText("2 translation entries",{exact:true}).waitFor();
  await page.getByText("1 article",{exact:true}).waitFor();
  const confirm=page.getByRole("button",{name:"Restore as new project"});
  await page.getByLabel("New private project name").fill(`Restored fixture ${width}`);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  await confirm.click();await page.waitForURL(/\/projects\/restored-fixture-/u);
  const slug=new URL(page.url()).pathname.split("/").at(-1);
  await page.getByRole("heading",{name:`Restored fixture ${width}`,exact:true}).waitFor().catch(async e=>{console.log(await page.locator("body").innerText());throw e;});
  const restored=(await db.query("select id from public.projects where slug=$1",[slug])).rows[0];
  assert(restored);
  const counts=(await db.query("select (select count(*)::int from public.commentaries where project_id=$1) notes,(select count(*)::int from public.project_members where project_id=$1) members,(select count(*)::int from private.project_publications where project_id=$1) public_rows",[restored.id])).rows[0];
  assert.deepEqual(counts,{notes:1,members:1,public_rows:0});
  assert.deepEqual(errors,[]);await ctx.close();
  console.log(width,color,"owner download + real DB preview and private restore PASS");
 }
 assert.equal(await asActor(owner,async()=>(await db.query("select public.download_project_backup((select id from public.projects where slug='backup-fixture')) r")).rows[0].r),original);
 const ctx=await browser.newContext({viewport:{width:390,height:860},serviceWorkers:"block"});
 await ctx.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await ctx.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
 const page=await ctx.newPage();await page.goto(base+"/projects/backup-fixture?tab=settings");
 assert.equal(await page.getByRole("button",{name:"Download backup"}).count(),0);
 assert.equal((await page.request.get(base+"/projects/backup-fixture/backup")).status(),404);
 await page.goto(base+"/projects/import/backup");
 await page.getByLabel("Backup JSON file").setInputFiles({name:"not-yours.json",mimeType:"application/json",buffer:file});
 await page.getByRole("alert").getByText(/not made for your account/).waitFor();
 assert.equal(await page.getByRole("button",{name:"Restore as new project"}).count(),0);
 await ctx.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);
 await page.reload();
 await page.getByLabel("Backup JSON file").setInputFiles({name:"tampered.json",mimeType:"application/json",buffer:Buffer.from(file.toString().replace("Greek λόγος","Forged by test"))});
 await page.getByRole("alert").getByText(/invalid/).waitFor();
 const forbidden=await page.request.post(base+"/api/project-backup?mode=preview",{headers:{"origin":"https://untrusted.example","content-type":"application/json","x-drashx-backup-intent":"1"},data:file.toString()});
 assert.equal(forbidden.status(),403);
 await ctx.close();
 console.log("Editor denied, tamper denied, cross-origin denied, original archive unchanged PASS");
}finally{await browser?.close();if(app?.exitCode===null){app.kill();await once(app,"exit").catch(()=>{})}api?.close();await db.close()}
