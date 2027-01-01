// Local-only synthetic provider. No hosted requests, real accounts or mail.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";

const targetId = "a2770001-0000-4000-8000-000000000001", otherId = "a2770001-0000-4000-8000-000000000002";
const makeUser = id => ({ id, email: id === targetId ? "known@example.invalid" : "other@example.invalid",
  aud: "authenticated", role: "authenticated", app_metadata: {provider:"email"}, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00.000Z" });
const enc = input => Buffer.from(JSON.stringify(input)).toString("base64url");
const exp = Math.floor(Date.now()/1000)+3600;
const access = id => [enc({alg:"HS256",typ:"JWT"}),enc({sub:id,exp}),"fixture"].join(".");
const session = id => ({access_token:access(id),token_type:"bearer",refresh_token:"fixture-"+id,expires_in:3600,expires_at:exp,user:makeUser(id)});
const cookie = "base64-" + enc(session(otherId));
const tokens = new Map();
// Different throwaway passwords are generated at runtime; no credential literals.
const fixturePassword = randomBytes(18).toString("base64url");
const mismatchPassword = randomBytes(18).toString("base64url");
const replayPassword = randomBytes(18).toString("base64url");
let calls = { recover: [], verify: [], change: [], logout: [] }, server, offServer, browser;
const fixture = createServer(async (req,res) => {
  const u = new URL(req.url, "http://127.0.0.1"), name = u.pathname.split("/").at(-1);
  const send = (v,code=200) => { if (req.headers.accept?.includes("object") && Array.isArray(v)) v=v[0]??null; res.writeHead(code,{"content-type":"application/json"}).end(JSON.stringify(v)); };
  let raw="";for await (const part of req) raw+=part;
  const body=raw?JSON.parse(raw):{};
  const authenticated = req.headers.authorization === "Bearer "+access(targetId) ? targetId :
    req.headers.authorization === "Bearer "+access(otherId) ? otherId : null;
  if(name==="recover") {
    calls.recover.push({email:body.email,redirect:u.searchParams.get("redirect_to")});
    if(body.email==="known@example.invalid") return send({});
    return send({error_code:"email_send_failed",msg:"Provider detail that must not appear"},400);
  }
  if(name==="verify"){
    calls.verify.push(body);
    if(body.type!=="recovery" || tokens.get(body.token_hash)!=="valid") return send({error_code:"otp_expired",msg:"Provider detail that must not appear"},403);
    tokens.set(body.token_hash,"used");return send(session(targetId));
  }
  if(name==="user" && req.method==="PUT"){
    calls.change.push({id:authenticated,password:body.password});
    assert.equal(authenticated,targetId);return send(makeUser(targetId));
  }
  if(name==="logout"){
    calls.logout.push({id:authenticated,scope:u.searchParams.get("scope")});return send({});
  }
  if(name==="user")return authenticated?send(makeUser(authenticated)):send({msg:"Not signed in"},401);
  if(name==="legal_documents")return send([]);
  return send([]);
});
fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
const provider="http://127.0.0.1:"+fixture.address().port, port=Number(process.env.DRASHX_TEST_PORT||4667), base="http://127.0.0.1:"+port;
const off="http://127.0.0.1:"+(port+1);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const start=(p,configured)=>spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(p)],{
 env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:provider,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",NEXT_PUBLIC_SITE_URL:base,
 NEXT_TELEMETRY_DISABLED:"1",DRASHX_PASSWORD_RECOVERY_ENABLED:configured?"1":"0",DRASHX_PASSWORD_RECOVERY_ORIGIN:base,
 DRASHX_PASSWORD_RECOVERY_SUPABASE_URL:provider,DRASHX_PASSWORD_RECOVERY_LOCAL_TEST:"1",
 VERCEL:"",VERCEL_ENV:"",VERCEL_PROJECT_ID:"",SUPABASE_SERVICE_ROLE_KEY:"",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
async function ready(url){for(let i=0;i<100;i++){try {if((await fetch(url+"/login")).ok) return;}catch{}await wait(100);}throw Error("Local next server did not start");}
async function submitRequest(p,email) {
  await p.locator("form").filter({has:p.getByRole("button",{name:"Send reset link",exact:true})}).getByLabel("Email",{exact:true}).fill(email);
  await p.getByRole("button",{name:"Send reset link",exact:true}).click();
  const notice=p.getByText(/If the address has an account, check your inbox/);
  await notice.waitFor();
  assert.equal(await p.getByText("Provider detail that must not appear").count(),0);
  return notice.innerText();
}
async function resetForm(page,token){
  const before=calls.verify.length;
  const response=await page.goto(base+"/auth/recovery/reset#token_hash="+token);
  assert(response);assert.match(response.headers()["cache-control"],/no-store/);
  assert.equal(response.headers()["referrer-policy"],"no-referrer");
  assert.match(response.headers()["x-robots-tag"],/noindex/);
  await page.getByLabel("New password",{exact:true}).waitFor();
  assert.equal(new URL(page.url()).hash,"");
  assert.equal(calls.verify.length,before,"GET or scanner consumed a token");
  await page.waitForTimeout(200);
}
async function enter(page,password,confirmation){
  await page.getByLabel("New password",{exact:true}).fill(password);
  await page.getByLabel("Confirm password",{exact:true}).fill(confirmation);
  await page.getByRole("button",{name:"Change password",exact:true}).click();
}
try{
  server=start(port,true);await ready(base);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
  for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
    const token="recovery-fixture-"+String(width)+"-a".repeat(40);
    tokens.set(token,"valid");
    const c=await browser.newContext({viewport:{width,height:width===320?568:850},hasTouch:width<768,isMobile:width<768,colorScheme:scheme,reducedMotion:"reduce",serviceWorkers:"block"});
    await c.route("**/*",route=>{const u=new URL(route.request().url());assert(!route.request().url().includes(token),"token in network URL");return u.origin===base?route.continue():route.abort();});
    let p=await c.newPage();p.setDefaultTimeout(15000);
    const next = encodeURIComponent("/projects/new");
    const confirmationLink = p.getByRole("link",{name:"Didn’t receive a confirmation email?",exact:true});
    await p.goto(base+"/login?next="+next);
    await p.getByRole("button",{name:"Log in",exact:true}).waitFor();
    assert.equal(await confirmationLink.count(),0,"ordinary login must not advertise registration confirmation");
    await p.goto(base+"/register/check-email?next="+next);
    const loginFromRegistration=p.getByRole("link",{name:"Go to log in",exact:true});await loginFromRegistration.waitFor();
    assert.equal(await loginFromRegistration.getAttribute("href"),"/login?next="+next+"&notice=confirm");
    await p.getByText("Didn’t receive the email?",{exact:true}).waitFor();
    await loginFromRegistration.click();await p.waitForURL(url=>url.pathname==="/login"&&url.searchParams.get("notice")==="confirm");
    await confirmationLink.waitFor();assert.equal(await confirmationLink.getAttribute("href"),"/register/check-email?next="+next);
    await p.goto(base+"/auth/confirm?next="+next);
    await p.waitForURL(url=>url.pathname==="/login"&&url.searchParams.get("error")==="confirm-failed");
    await confirmationLink.waitFor();assert.equal(await confirmationLink.getAttribute("href"),"/register/check-email?next="+next);
    await p.goto(base+"/login?next="+next);
    await p.getByRole("button",{name:"Log in",exact:true}).waitFor();assert.equal(await confirmationLink.count(),0);
    const forgot=p.getByRole("link",{name:"Forgot password?",exact:true});await forgot.waitFor();
    assert((await forgot.boundingBox()).height>=44);
    await forgot.click();await p.getByRole("heading",{name:"Forgot password?",exact:true}).waitFor();
    assert.equal(await p.getByRole("link",{name:"Back to log in"}).getAttribute("href"),"/login?next=%2Fprojects%2Fnew");
    const known=await submitRequest(p,"known@example.invalid");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
    p=await c.newPage();await p.goto(base+"/auth/recovery?next="+encodeURIComponent("//evil.test"));
    assert.equal(await p.getByRole("link",{name:"Back to log in"}).getAttribute("href"),"/login?next=%2Fprojects");
    const unknown=await submitRequest(p,"unknown@example.invalid");assert.equal(known,unknown);
    assert.equal(calls.recover.at(-1).redirect,base+"/auth/recovery/reset");
    const prior=calls.verify.length;
    assert((await fetch(base+"/auth/recovery/reset")).ok);assert.equal(calls.verify.length,prior);
    await p.close();
    await c.addCookies([{name:"sb-127-auth-token",value:cookie,url:base}]);
    p=await c.newPage();await resetForm(p,token);
    await enter(p,fixturePassword,mismatchPassword);
    await p.getByText(/The passwords don’t match/).waitFor();assert.equal(calls.verify.length,prior);
    const again=p.locator("input[name=confirmation]");assert.equal(await again.getAttribute("aria-invalid"),"true");assert.equal(await again.getAttribute("aria-describedby"),await p.locator("main [role=alert]").getAttribute("id"));
    await enter(p,fixturePassword,fixturePassword);
    await p.getByText(/Your password was changed/).waitFor();assert.equal(tokens.get(token),"used");
    assert.deepEqual(calls.change.at(-1),{id:targetId,password:fixturePassword});
    assert.deepEqual(calls.logout.at(-1),{id:targetId,scope:"global"});
    assert.equal((await c.cookies(base)).find(v=>v.name==="sb-127-auth-token")?.value,cookie);
    assert.equal(await p.getByRole("main").getByRole("link",{name:"Log in",exact:true}).getAttribute("href"),"/login");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.close();
    p=await c.newPage();await resetForm(p,token);await enter(p,replayPassword,replayPassword);
    await p.getByText(/missing, expired or already used/).waitFor();assert.equal(calls.change.at(-1).password,fixturePassword);
    assert.equal(await p.getByText("Provider detail that must not appear").count(),0);await p.close();
    p=await c.newPage();const expired="expired-fixture-"+width+"-b".repeat(40);await resetForm(p,expired);
    await enter(p,replayPassword,replayPassword);await p.getByText(/missing, expired or already used/).waitFor();assert.equal(calls.change.at(-1).password,fixturePassword);
    assert.equal((await c.cookies(base)).find(v=>v.name==="sb-127-auth-token")?.value,cookie);
    await c.close();console.log(width,scheme,"context-only confirmation resend, recovery navigation, generic requests, safe link, mismatch, reset, replay, expired, scanner, isolated cookie/global signout PASS");
  }
  offServer=start(port+1,false);await ready(off);
  const c=await browser.newContext();const p=await c.newPage();await p.goto(off+"/login");await p.getByRole("button",{name:"Log in",exact:true}).waitFor();
  assert.equal(await p.getByRole("link",{name:"Forgot password?"}).count(),0);
  assert.equal((await fetch(off+"/auth/recovery")).status,404);assert.equal((await fetch(off+"/auth/recovery/reset")).status,404);
  await c.close();console.log("Disabled login link and recovery routes fail closed PASS");
}finally{
  await browser?.close();
  for(const process of [server,offServer])if(process&&process.exitCode===null){process.kill();await once(process,"exit").catch(()=>{});}
  fixture.closeAllConnections();fixture.close();
}
