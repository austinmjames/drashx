// Local browser audit: every metrics request is intercepted; no Google call.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const signedIn = "00000000-0000-4000-8000-000000012340";
const user = {id:signedIn,email:"private-user@example.test",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{},created_at:"2026-01-01"};
const fixture = createServer((req,res)=>{
  const name = new URL(req.url,"http://localhost").pathname.split("/").at(-1);
  const present = req.headers.authorization?.split(".").length === 3;
  const shape = (value,status=200) => {
    if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value));
  };
  if(name==="user")return present ? shape(user) : shape({message:"Sign in required"},401);
  if(name==="profiles")return shape([{id:signedIn,full_name:"Private Fixture Name",details_prompted_at:"2026-01-01"}]);
  if(name==="legal_acceptances")return shape(["terms","privacy","acceptable-use"].map(slug=>({slug,
    version:slug==="privacy" ? (process.env.DRASHX_ANALYTICS_TEST_PREVIEW==="1" ? "2026-12-16.1" : "2026-12-15.1") : "2026-12-14.2",
  })));
  return shape([]);
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT)||0,"127.0.0.1");
await once(fixture,"listening");
const port=process.env.DRASHX_TEST_PORT||"4389",base="http://127.0.0.1:"+port;
const preview=process.env.DRASHX_ANALYTICS_TEST_PREVIEW==="1";
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,DRASHX_PUBLIC_METRICS_ENABLED:"1",DRASHX_GA4_MEASUREMENT_SECRET:"loopback-fixture-do-not-use",NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++) {
    try{ready=(await fetch(base,{signal:AbortSignal.timeout(15000)})).ok;}catch{await sleep(200);}
  }
  assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  async function scenario(width,{gpc=false, blocked=false, auth=false}={}) {
    const context=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,reducedMotion:"reduce",colorScheme:width<768?"light":"dark"});
    const received=[];
    await context.route("**/*", route=>new URL(route.request().url()).origin===base ? route.continue() : route.abort());
    context.on("response", async response => {
      if(!preview || !response.url().endsWith("/api/metrics/public-page")) return;
      const capture = await response.json();
      received.push(capture);
    });
    if(gpc)await context.addInitScript(()=>Object.defineProperty(navigator,"globalPrivacyControl",{value:true,configurable:true}));
    if(blocked)await context.addInitScript(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){
        if(key==="drashx.analytics-choice")throw new DOMException("Storage blocked","SecurityError");
        return write.call(this,key,value);
      };
    });
    if(auth){
      const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
      const expires=Math.floor(Date.now()/1000)+3600;
      await context.addCookies([{name:"sb-127-auth-token",value:"base64-"+enc({
        user,expires_at:expires,refresh_token:"fixture",access_token:[enc({alg:"HS256"}),enc({sub:signedIn,exp:expires}),"fixture"].join("."),
      }),url:base}]);
    }
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    await page.goto(base+(auth ? "/help/user-guide" : "/")+"?ref=synthetic-secret");
    return {context,page,received};
  }
  const c=await scenario(390);
  if (!preview) {
    assert.equal(await c.page.getByRole("complementary",{name:"Optional analytics"}).count(),0);
    assert.equal(await c.page.getByRole("button",{name:"Analytics preferences",exact:true}).count(),0);
    assert.deepEqual(c.received,[]);
    const response=await fetch(base+"/api/metrics/public-page",{method:"POST",headers:{origin:base,"content-type":"application/json"},
      body:'{"page":"home","version":1,"visit":"42.43"}'});
    assert.equal(response.status,404);
    console.log("Current no-analytics policy keeps controls and endpoint off, even with a configured test secret.");
  } else {
    const notice=c.page.getByRole("complementary",{name:"Optional analytics"});
    await notice.waitFor();
    assert.deepEqual(c.received,[]);
    const yes=notice.getByRole("button",{name:"Allow analytics",exact:true});
    const no=notice.getByRole("button",{name:"No thanks",exact:true});
    assert.equal(await yes.getAttribute("class"),await no.getAttribute("class"));
    if(process.env.DRASHX_METRICS_SHOTS)await notice.screenshot({path:process.env.DRASHX_METRICS_SHOTS+"/analytics-choice-390.png"});
    await Promise.all([
      c.page.waitForResponse(response=>response.url().endsWith("/api/metrics/public-page"),{timeout:10000}),
      yes.click(),
    ]);
    for(let i=0;i<50 && !c.received.length;i++) await sleep(30);
    assert.equal(c.received[0].body.page,"home");
    assert(!JSON.stringify(c.received[0].body).includes("synthetic-secret"));
    assert.equal(c.received[0].headers.referer,undefined);
    assert.equal(c.received[0].headers.cookie,undefined);
    assert(c.received[0].headers.origin===base||c.received[0].headers["sec-fetch-site"]==="same-origin",JSON.stringify(c.received[0].headers));
    console.log("Verified incoming Origin and security metadata:", c.received[0].headers.origin, c.received[0].headers["sec-fetch-site"]);
    assert.deepEqual((await c.context.cookies()).filter(cookie=>/^_(ga|gid)/.test(cookie.name)),[]);
    await c.page.evaluate(()=>window.history.pushState(null,"","/projects/synthetic-private/commentary/genesis/1?secret=hidden"));
    await sleep(250);
    assert.equal(c.received.length,1);
    await c.page.evaluate(()=>window.history.pushState(null,"","/read/genesis/1?q=private-notice"));
    await sleep(250);
    assert.deepEqual(c.received.map(r=>r.body.page),["home","public_reader"]);
    assert.equal(c.received[1].body.visit,c.received[0].body.visit);
    assert(!JSON.stringify(c.received[1].body).includes("genesis"));
    const second=await c.context.newPage();
    await second.goto(base+"/changelog");
    await second.getByRole("button",{name:"Analytics preferences",exact:true}).click();
    const dialog=second.getByRole("dialog",{name:"Analytics preferences"});
    await dialog.getByRole("button",{name:"No thanks",exact:true}).click();
    await dialog.waitFor({state:"hidden"});
    await c.page.getByRole("button",{name:"Analytics preferences",exact:true}).click();
    await c.page.getByRole("dialog",{name:"Analytics preferences"}).getByText("Analytics is off.",{exact:true}).waitFor();
    const previous=c.received.length;
    await c.page.goto(base+"/browse");
    await sleep(250);
    assert.equal(c.received.length,previous);
    for(const settings of [{gpc:true},{blocked:true},{auth:true}]){
      const s=await scenario(1280,settings);
      assert.deepEqual(s.received,[]);
      if(settings.gpc){
        assert.equal(await s.page.getByRole("complementary",{name:"Optional analytics"}).count(),0);
        await s.page.getByRole("button",{name:"Analytics preferences",exact:true}).click();
        await s.page.getByText("Your browser’s privacy signal keeps analytics off.",{exact:true}).waitFor();
      }else{
        const banner=s.page.getByRole("complementary",{name:"Optional analytics"});
        await banner.waitFor().catch(error=>{throw new Error(JSON.stringify({settings,url:s.page.url()}),{cause:error});});
        if(settings.auth){
          await s.page.getByRole("button",{name:/Account menu/}).first().waitFor();
          await Promise.all([
            s.page.waitForResponse(response=>response.url().endsWith("/api/metrics/public-page")),
            banner.getByRole("button",{name:"Allow analytics",exact:true}).click(),
          ]);
          for(let i=0;i<50&&!s.received.length;i++)await sleep(30);
          assert.equal(s.received.length,1);
          assert.equal(s.received[0].headers.cookie,undefined);
          assert.deepEqual(Object.keys(s.received[0].body).sort(),["page","version","visit"]);
          assert.equal(s.received[0].body.page,"user_guide");
        }else{
          await banner.getByRole("button",{name:"Allow analytics",exact:true}).click();
          await banner.getByText("Your choice couldn’t be saved. Analytics is off.",{exact:true}).waitFor();
          assert.deepEqual(s.received,[]);
        }
      }
      await s.context.close();
    }
    console.log("Mobile and desktop opt-in, equal choices, safe SPA page labels, no cookies/referrer, cross-tab withdrawal, signed-in/anonymous, GPC and blocked storage passed. Origin header:", c.received[0].headers.origin);
  }
  await c.context.close();
} finally {
  await browser?.close();app.kill();fixture.closeAllConnections();fixture.close();
}
