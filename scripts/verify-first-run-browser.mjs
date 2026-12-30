// Local-only confirmation and legal acceptance, no sends or hosted writes.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const uid="10000000-0000-4000-8000-000000000804",email="first-run@example.invalid";
const encode=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const user={id:uid,email,aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{},identities:[]};
const token=[encode({alg:"HS256"}),encode({sub:uid,exp:Math.floor(Date.now()/1000)+3600}),"fixture"].join(".");
let accepted=[],signup=null,profile=null,verifications=0,redirectTo="";
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1),signed=req.headers.authorization==="Bearer "+token;
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 const body=async()=>{let x="";for await(const part of req)x+=part;return JSON.parse(x||"{}");};
 if(name==="signup"){signup=await body();redirectTo=url.searchParams.get("redirect_to");assert.equal(signup.email,email);assert.equal(signup.data.profile_details_seen,true);profile={id:uid,full_name:null,details_prompted_at:"2026-12-28T09:00:00Z",collaboration_name:signup.data.collaboration_name};return send({...user,user_metadata:signup.data});}
 if(name==="verify"){const data=await body();assert.equal(data.token_hash,"synthetic-only");assert(signup);verifications++;return send({access_token:token,token_type:"bearer",expires_in:3600,refresh_token:"test-refresh",user:{...user,user_metadata:signup.data}});}
 if(name==="user")return signed?send({...user,user_metadata:signup?.data??{}}):send({message:"Not authenticated"},401);
 if(name==="legal_documents")return send(legal);
 if(name==="legal_acceptances"){
  if(req.method==="POST"){assert(signed);accepted=await body();assert(accepted.every(row=>row.user_id===uid));return send(null,201);}
  return send(signed?accepted:[]);
 }
 if(name==="profiles")return send(signed&&profile?[profile]:[]);
 if(name==="collaboration_identity_available"||name==="registration_look_available")return send(true);
 if(name==="my_username_status")return send(signed?{handle:"first-run",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"}:null);
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4843),base="http://localhost:"+port;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 for(let i=0;i<80;i++){try{if((await fetch(base+"/register")).ok)break;}catch{}await sleep(100);}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,target] of [[390,"/projects/new"],[1280,"/read/genesis/1?v=4"]]){
  accepted=[];signup=null;profile=null;redirectTo="";
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await c.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  if(width===390){
   await page.goto(base);
   const link=page.getByRole("link",{name:"Get Started",exact:true}).first();
   await link.click();await page.waitForURL(u=>u.pathname==="/register"&&u.searchParams.get("next")===target);
  }else await page.goto(base+"/register?next="+encodeURIComponent(target));
  await page.getByLabel("Name",{exact:true}).fill("First run fixture");
  await page.getByLabel("Email",{exact:true}).fill(email);
  await page.getByLabel("Password",{exact:true}).fill("SyntheticPass123");
  await page.locator('input[name="agree"]').check();
  await page.getByRole("button",{name:"Create account",exact:true}).click();
  await page.getByRole("heading",{name:"Confirm your email",exact:true}).waitFor();
  assert.equal(new URL(redirectTo).searchParams.get("next"),target);
  const confirmation = new URL("/auth/confirm?token_hash=synthetic-only", base);
  confirmation.searchParams.set("type", width === 390 ? "signup" : "email");
  if (width === 390) confirmation.searchParams.set("next", target);
  else confirmation.searchParams.set("redirect_to", redirectTo);
  await page.goto(confirmation.href);
  await page.waitForURL(url=>url.pathname==="/legal/accept"&&url.searchParams.get("next")===target);
  assert.equal(accepted.length,0);
  assert(await page.getByRole("button",{name:"Accept terms"}).isDisabled());
  await page.locator('input[name="agree"]').check();
  await page.getByRole("button",{name:"Accept terms"}).click();
  await page.waitForURL(url=>url.pathname+url.search===target);
  if(width===390)await page.getByRole("heading",{name:"New project"}).waitFor();
  else await page.locator("article[id='Gen.1.4']").waitFor();
  assert.equal(accepted.length,3);
  assert.equal(await page.getByRole("heading",{name:"Your account",exact:true}).count(),0);
  assert.deepEqual(errors,[]);
  await c.close();
  console.log(width+"px new registration, exact confirmed return, explicit legal acceptance, no legacy name/settings detour PASS: "+target);
 }
 assert.equal(verifications,2);
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
