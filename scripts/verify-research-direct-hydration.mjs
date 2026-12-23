// Direct-load hydration regression for the English research UI across browser locales.
import {spawn} from "node:child_process";
import {once} from "node:events";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const port=Number(process.env.DRASHX_TEST_PORT||4738),base="http://127.0.0.1:"+port;
const p=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"},stdio:"inherit"});let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+"/research/maps-timelines")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 let failures=0;
 for(const [locale,width] of [["en-US",375],["de-DE",320],["ar-SA",390],["he-IL",430]]){
  const c=await browser.newContext({viewport:{width,height:812},locale,hasTouch:true,isMobile:true,colorScheme:"dark",serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const tab=await c.newPage(),errors=[];tab.on("pageerror",e=>errors.push(e.message));
  for(let repeat=0;repeat<2;repeat++){
   for(const path of ["/research/people-places","/research/maps-timelines","/research/maps-timelines?view=timeline"]){
    await tab.goto(base+path,{waitUntil:"load"});await tab.getByRole("heading",{level:1}).waitFor();await tab.waitForTimeout(350);
    if(path.includes("maps-timelines")){const title=await tab.locator("svg[data-region] > title").first().textContent();if(title!=="Levant map, modern coastline")throw Error("Missing map title: "+title);}
    if(path==="/research/people-places"){const header=await tab.locator("main header p").first().textContent();if(!/\d{1,3},\d{3}/.test(header))throw Error("Unexpected English catalog count: "+header);}
    if(errors.length){console.log("FAIL",locale,repeat,path,errors.splice(0));failures++;}else console.log("PASS",locale,repeat,path);
   }
  }
  await c.close();
 }
 console.log("TOTAL",failures);process.exitCode=failures?1:0;
}finally{await browser?.close();if(p.exitCode===null){p.kill();await once(p,"exit").catch(()=>{});}}
