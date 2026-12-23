// Local-only synthetic signup provider. Never contacts hosted auth or sends mail.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
let attempts=[],release,mode="cooldown",identity=true,server,browser;
const email="signup-fixture@example.invalid",user={id:"a4280001-0000-4000-8000-000000000001",email,aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{},identities:[]};
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 if(name==="legal_documents")return send(legal);
 if(name==="collaboration_identity_available")return send(identity);
 if(name==="user")return send({message:"Not signed in"},401);
 if(name==="signup"){
   let raw="";for await(const part of req)raw+=part;
   const data=JSON.parse(raw);
   attempts.push({data,redirect:url.searchParams.get("redirect_to")});
   await new Promise(r=>{release=r;});release=null;
   if(mode==="cooldown")return send({error_code:"over_email_send_rate_limit",msg:"You can only request this after 2 seconds."},429);
   if(mode==="delivery")return send({error_code:"email_send_failed",msg:"Synthetic raw provider detail not for the user"},400);
   return send(user);
 }
 return send([]);
});
fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4587),base="http://127.0.0.1:"+port;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/register")).ok;}catch{await wait(100);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[430,"dark"],[768,"light"],[1280,"dark"]]){
   const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,colorScheme:scheme,reducedMotion:"reduce"}),p=await c.newPage();
   p.setDefaultTimeout(12000); const target="/help/user-guide";
   await p.goto(base+"/register?next="+encodeURIComponent(target));const submit=p.getByRole("button",{name:"Create account",exact:true});await submit.waitFor();await p.waitForTimeout(300);
   const name=p.getByLabel("Private account name",{exact:true}),display=p.getByLabel("Collaboration display name",{exact:true}),mail=p.getByLabel("Email",{exact:true}),password=p.getByLabel("Password",{exact:true}),agree=p.locator('input[name="agree"]');
   assert.equal(await mail.getAttribute("autocapitalize"),"none");assert.equal(await mail.getAttribute("autocomplete"),"email");assert.equal(await password.getAttribute("autocomplete"),"new-password");assert.equal(await agree.isChecked(),false);
   await name.fill("Private Fixture");await display.fill("Study Fixture אור");await mail.fill(email);await password.fill("SyntheticPass123");
   await p.getByRole("radio",{name:"book",exact:true}).check();const before=attempts.length;
   await submit.click();assert.equal(attempts.length,before);assert.equal(await agree.evaluate(el=>el.validity.valueMissing),true);
   await agree.check();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const runAttempt=async(nextMode)=>{mode=nextMode;const prior=attempts.length;await submit.click();for(let i=0;i<80&&!release;i++)await wait(50);assert(release);const progress=p.getByRole("button",{name:"Creating account…",exact:true});await progress.waitFor();assert(await progress.isDisabled());assert.equal(await progress.getAttribute("aria-busy"),"true");assert.equal(attempts.length,prior+1);release();};
   await runAttempt("cooldown");await p.getByText(/Check your inbox and spam for an earlier confirmation/).waitFor();
   assert(await p.getByRole("button",{name:/Try again in/}).isDisabled());assert.equal(await mail.inputValue(),email);assert.equal(await display.inputValue(),"Study Fixture אור");assert.equal(await agree.isChecked(),true);await submit.waitFor();
   await runAttempt("delivery");await p.getByText(/couldn’t send the confirmation email/).waitFor();assert.equal(await p.getByText("Synthetic raw provider detail not for the user").count(),0);assert.equal(await name.inputValue(),"Private Fixture");assert.equal(await password.inputValue(),"SyntheticPass123");
   await runAttempt("success");await p.getByRole("heading",{name:"Confirm your email",exact:true}).waitFor();
   assert.equal(new URL(p.url()).searchParams.get("next"),target);assert.equal(await p.getByRole("link",{name:"Use a different email"}).getAttribute("href"),"/register?next="+encodeURIComponent(target));assert.equal(await p.getByRole("link",{name:"Go to log in"}).getAttribute("href"),"/login?next="+encodeURIComponent(target));
   for(const a of attempts.slice(before)){assert.equal(a.data.email,email);assert.equal(a.data.data.full_name,"Private Fixture");assert.equal(a.data.data.collaboration_name,"Study Fixture אור");assert(a.data.data.legal_acceptance);assert(a.redirect.endsWith("/auth/confirm?next="+encodeURIComponent(target)));assert.equal(a.data.data.is_public,undefined);}
   assert.equal(attempts.length,before+3);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.close();console.log("Signup",width,scheme,"unticked consent, retained retry fields, disabled pending/cooldown, safe delivery error, exact confirmation links PASS");
 }
 identity=false;const c=await browser.newContext();const p=await c.newPage();await p.goto(base+"/register?next=https://example.invalid");await p.getByText("Registration is temporarily unavailable. Please try again shortly.").waitFor();assert.equal(await p.getByRole("button",{name:"Create account"}).count(),0);await c.close();console.log("Missing required identity capability fails closed PASS");
}finally{await browser?.close();if(server&&server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
