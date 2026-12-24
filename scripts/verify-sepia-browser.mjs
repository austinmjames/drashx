// Optimized local browser regression for optional theme #508. Public text only.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const port=Number(process.env.DRASHX_TEST_PORT||14958),base="http://127.0.0.1:"+port;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
const key="drashx-reader-prefs";
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/login")).ok;}catch{await new Promise(r=>setTimeout(r,100));}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,colorScheme:scheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(key=>{
   window.firstTheme=null;
   function sample(){if(document.body){window.firstTheme={theme:document.documentElement.dataset.theme,expected:JSON.parse(localStorage.getItem(key)||"{}").theme??null};}else requestAnimationFrame(sample);}
   requestAnimationFrame(sample);
  },key);
  const actual=()=>p.evaluate(()=>({theme:document.documentElement.dataset.theme,body:getComputedStyle(document.body).backgroundColor,scheme:getComputedStyle(document.documentElement).colorScheme,dark:document.documentElement.classList.contains("dark")}));
  const open=async()=>{await p.getByRole("button",{name:"Reader options",exact:true}).filter({visible:true}).first().click();const panel=p.getByRole("dialog",{name:"Reader options",exact:true});await panel.waitFor();return panel;};
  const check=async()=>{assert.deepEqual(await actual(),{theme:"sepia",body:"rgb(244, 239, 230)",scheme:"light",dark:false});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));};
  const colors={light:"rgb(247, 249, 252)",dark:"rgb(18, 21, 27)",sepia:"rgb(244, 239, 230)"};
  const sticky=()=>p.locator("[data-reader-sticky-header]:visible").first();
  try{
   await p.goto(base+"/read/genesis/1");await sticky().waitFor();assert.equal((await actual()).theme,scheme);assert.equal((await actual()).body,colors[scheme]);
   const panel=await open(),group=panel.getByRole("group",{name:"Theme",exact:true}),sepia=group.getByRole("button",{name:"Sepia",exact:true});
   assert.equal(await group.getByRole("button").count(),4);
   for(const b of await group.getByRole("button").all())assert(await b.evaluate(e=>e.getBoundingClientRect().height>=44));
   await sepia.focus();await p.keyboard.press("Tab");await p.keyboard.press("Shift+Tab");assert(await sepia.evaluate(e=>e.matches(":focus-visible")&&getComputedStyle(e).outlineStyle!=="none"));
   await sepia.press("Enter");assert.equal(await sepia.getAttribute("aria-pressed"),"true");await check();
   await p.keyboard.press("Escape");await panel.waitFor({state:"hidden"});
   assert.equal(await p.evaluate(key=>JSON.parse(localStorage.getItem(key)).theme,key),"sepia");
   await p.reload();await sticky().waitFor();await check();await p.waitForFunction(()=>window.firstTheme!==null);
   assert.deepEqual(await p.evaluate(()=>window.firstTheme),{theme:"sepia",expected:"sepia"});
   const he=p.locator('[lang="he"][dir="rtl"]').first();await he.waitFor();assert((await he.textContent()).match(/[\u0590-\u05ff]/u));
   await p.goto(base+"/read/matthew/1");await p.locator('[lang="grc"]').first().waitFor();await check();
   assert((await p.locator('[lang="grc"]').first().textContent()).match(/[\u0370-\u03ff\u1f00-\u1fff]/u));
   await p.goto(base+"/read/al-fatiha/1");await p.locator('[lang="ar"][dir="rtl"]').first().waitFor();await check();
   assert((await p.locator('[lang="ar"][dir="rtl"]').first().textContent()).match(/[\u0600-\u06ff]/u));
   await p.goto(base+"/login");await p.getByRole("heading",{name:/Log in|Sign in/i}).waitFor();await check();
   await p.goto(base+"/read/genesis/1");await sticky().waitFor();
   const all=await open(),choices=all.getByRole("group",{name:"Theme",exact:true});
   for(const mode of ["Light","Dark","System"]){await choices.getByRole("button",{name:mode,exact:true}).press("Enter");const wanted=mode==="System"?scheme:mode.toLowerCase();assert.equal((await actual()).theme,wanted);assert.equal((await actual()).body,colors[wanted]);}
   await choices.getByRole("button",{name:"Sepia",exact:true}).press("Enter");await check();
   await p.keyboard.press("Escape");await all.waitFor({state:"hidden"});
   await p.emulateMedia({colorScheme:scheme==="dark"?"light":"dark",forcedColors:"active"});assert.equal((await actual()).theme,"sepia");
   const forced=await open(),selected=forced.getByRole("button",{name:"Sepia",exact:true});await selected.focus();await p.keyboard.press("Tab");await p.keyboard.press("Shift+Tab");assert(await selected.evaluate(e=>getComputedStyle(e).outlineStyle!=="none"));
   await p.keyboard.press("Escape");assert.deepEqual(errors,[]);
   console.log(width,scheme,"Sepia keyboard and live mode, prepaint reload, Hebrew/Greek/Arabic, auth shell, legacy modes, forced colors and no pageerror PASS");
  }finally{await c.close();}
 }
}finally{await browser?.close();if(app.exitCode===null){app.kill();await once(app,"exit").catch(()=>{});}}
