import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const port=process.env.DRASHX_TEST_PORT??"4392",base="http://127.0.0.1:"+port;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env,stdio:"inherit"});let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(2000)})).ok}catch{await sleep(200)}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:850},colorScheme:scheme,hasTouch:width<768,isMobile:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+"/read/genesis/1");
  const badge=p.locator('[data-reader-active="true"] [data-reader-translation-badge]');await badge.waitFor();assert.equal(await badge.innerText(),"JPS 1917");
  const opts=p.locator('[data-reader-active="true"]').getByRole("button",{name:"Reader options",exact:true});assert(await opts.evaluate(x=>x.getBoundingClientRect().height>=44));await opts.click();
  const pane=p.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();assert((await pane.innerText()).includes("Active translation:"));
  const menu=pane.getByRole("combobox",{name:"Translation edition"});await menu.click();await p.getByRole("option",{name:/American Standard Version/i}).click();await p.waitForFunction(()=>document.querySelector('[data-reader-active="true"] [data-reader-translation-badge]')?.textContent==="ASV");
  assert.match(await opts.getAttribute("title"),/American Standard Version/);await p.keyboard.press("Escape");assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.reload();await p.waitForFunction(()=>document.querySelector('[data-reader-active="true"] [data-reader-translation-badge]')?.textContent==="ASV");
  await opts.click();await menu.click();await p.getByRole("option",{name:/default/i}).click();await p.waitForFunction(()=>document.querySelector('[data-reader-active="true"] [data-reader-translation-badge]')?.textContent==="JPS 1917");await p.keyboard.press("Escape");
  assert.deepEqual(errors,[]);await c.close();console.log(width,scheme,"default JPS, selected ASV, persistence, full title, default reset, 44px and no overflow PASS");
 }
}finally{await browser?.close();app.kill()}
