// Real guest Two passages route, bundled native sources, disposable local API only.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";

const api=createServer((req,res)=>{res.writeHead(req.url?.startsWith("/auth/v1/user")?401:200,{"content-type":"application/json"}).end(req.url?.startsWith("/auth/v1/user")?'{"message":"Signed out"}':"[]");});
api.listen(Number(process.env.DRASHX_TEST_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT)||4989,base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try {
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(4000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"light"]]){
  const c=await browser.newContext({viewport:{width,height:900},colorScheme,hasTouch:width<768,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on("pageerror",e=>errors.push(e.message));
  const left=p.getByRole("region",{name:"First passage",exact:true}),right=p.getByRole("region",{name:"Second passage",exact:true}),field=left.getByRole("textbox",{name:"First passage",exact:true});
  async function check(panel,name,verse){const group=panel.getByRole("group",{name,exact:true});await group.waitFor();await group.locator('[data-verse="'+verse+'"]').waitFor();const pos=await group.evaluate((el,num)=>({top:el.scrollTop,target:el.querySelector('[data-verse="'+num+'"]').offsetTop,max:el.scrollHeight-el.clientHeight}),verse);assert(Math.abs(pos.top-Math.min(pos.target,pos.max))<=3,JSON.stringify(pos));}
  try{
   await p.goto(base+"/research/panels?"+new URLSearchParams({left:"al-baqarah 2:255",right:"al-fatiha 1:2",linked:"0"}));
   await check(left,"Al-Baqarah 2",255);await check(right,"Al-Fatiha 1",2);
   await field.fill("Quran ١١٣:٢");await field.press("Enter");await check(left,"Al-Falaq 113",2);
   assert.equal(await left.locator('[data-verse="2"]').getAttribute("aria-current"),"true");
   await p.waitForURL(u=>u.searchParams.get("left")==="al-falaq 113:2"&&u.searchParams.get("right")==="al-fatiha 1:2"&&u.searchParams.get("linked")==="0");
   await p.reload();await check(left,"Al-Falaq 113",2);await check(right,"Al-Fatiha 1",2);
   await field.fill("al-baqarah 1:2");await field.press("Enter");await left.getByText("Enter a passage, such as Genesis 1.").waitFor();assert.equal(await left.getByRole("group",{name:"Al-Falaq 113",exact:true}).count(),1);
   await field.fill("Quran 2:255");await field.press("Enter");await check(left,"Al-Baqarah 2",255);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
   console.log(width,colorScheme,"Quran deep link, typed Arabic digits, independent panel, reload and mismatched surah rejection PASS");
  } finally {await c.close();}
 }
} finally {await browser?.close();app.kill();api.closeAllConnections();api.close();}
