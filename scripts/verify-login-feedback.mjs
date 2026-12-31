// Use a disposable HTTP auth fixture, never real credentials or a hosted database.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const email = "login-fixture@example.test";
const user = { id:"00000000-0000-4000-8000-000000000276",email,role:"authenticated",aud:"authenticated",app_metadata:{},user_metadata:{} };
const jwt = part => Buffer.from(JSON.stringify(part)).toString("base64url");
const token = [jwt({alg:"HS256"}),jwt({sub:user.id,exp:Math.floor(Date.now()/1000)+3600}),"fixture"].join(".");
let attempts = 0;
let releaseAttempt;
const fixture = createServer(async (req,res) => {
  const route = new URL(req.url,"http://localhost").pathname.split("/").at(-1);
  function send(value,status=200) { res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(value)); }
  if (route === "token") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body=JSON.parse(raw);
    assert.equal(body.email,email);
    attempts++;
    await new Promise(resolve=>{releaseAttempt = resolve;});
    releaseAttempt = undefined;
    if (body.password !== "synthetic-success") return send({code:"invalid_credentials",message:"Invalid login credentials"},400);
    return send({access_token:token,refresh_token:"fixture",token_type:"bearer",expires_in:3600,user});
  }
  if (route === "user") return send(user);
  if (route === "legal_acceptances") return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-15.1":"2026-12-14.2"})));
  if (route === "profiles") return send([{ full_name:"Fixture User",details_prompted_at:"2026-01-01" }]);
  return send([]);
});
// The public address is fixed when the app is built, so the fixture has to answer there.
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT??0),"127.0.0.1");
await once(fixture,"listening");
const port = process.env.DRASHX_TEST_PORT ?? "4586";
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${fixture.address().port}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
async function waitForAttempt() {
  for (let i=0;i<80 && !releaseAttempt;i++) await sleep(50);
  assert.ok(releaseAttempt,"Login submit did not reach the auth fixture");
}
try {
  let ready=false;
  for (let i=0;i<80 && !ready;i++) {
    try {ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;} catch {await sleep(100);}
  }
  assert.ok(ready);
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args,headless:true});
  for (const width of [390,1280]) {
    const page = await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768});
    const next = "/help/user-guide";
    await page.goto(base+"/login?next="+encodeURIComponent(next));
    const field = page.getByRole("textbox",{name:"Email"});
    const password = page.getByLabel("Password");
    const button = page.getByRole("button",{name:"Log in",exact:true});
    const pending = page.locator("button[aria-busy=true]",{hasText:"Log in"});
    const error = page.getByText("That email and password did not match.");
    const before = attempts;
    await field.fill(email);
    await password.fill("synthetic-failure");
    await button.click();
    await pending.waitFor();
    await waitForAttempt();
    assert.ok(await pending.isDisabled());
    assert.match(await page.locator("form").filter({has:pending}).getByRole("status").textContent(),/Logging in/);
    await password.press("Enter");
    assert.equal(attempts,before+1);
    releaseAttempt();
    await error.waitFor();
    assert.ok(await button.isEnabled());
    assert.equal(await field.inputValue(),email);
    assert.equal(await password.inputValue(),"");
    assert.equal(new URL(page.url()).searchParams.get("next"),next);
    await password.fill("synthetic-success");
    await password.press("Enter");
    await pending.waitFor();
    await waitForAttempt();
    assert.ok(await pending.isDisabled());
    releaseAttempt();
    await page.waitForURL(base+next);
    assert.equal(attempts,before+2);
    console.log(`${width}px: immediate accessible pending, one request per submit, failure recovery/email, keyboard retry and redirect passed.`);
    await page.close();
  }
} finally {
  releaseAttempt?.();
  await browser?.close();
  server.kill();
  fixture.closeAllConnections();
  fixture.close();
}
