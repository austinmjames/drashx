import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {chromium} from "playwright-core";
const port=Number(process.env.DRASHX_HADEETH_TEST_PORT||4978),base="http://127.0.0.1:"+port;
let next,browser;
try{
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_HADEETHENC_ENABLED:"1"},stdio:"inherit"});
 for(let i=0;i<120;i++){try{if((await fetch(base+"/research/hadith")).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 browser=await chromium.launch({executablePath:process.env.DRASHX_CHROMIUM_PATH||"/tmp/chromium",args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]});
 for(const width of [320,390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:844},colorScheme:width===390?"dark":"light",hasTouch:width<768});
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/research/hadith");await page.getByRole("heading",{name:"Prophetic Hadith Encyclopedia",exact:true}).waitFor();assert(await page.getByRole("heading",{name:"Hadiths · 3582"}).isVisible());
  await page.getByLabel("Search hadith titles or source ID").fill("4560");await page.getByRole("button",{name:"Search",exact:true}).click();await page.getByText("Source ID 4560",{exact:true}).waitFor();await page.getByRole("link").filter({hasText:"Source ID 4560"}).click();
  await page.getByRole("heading",{name:"Arabic · v1.8.0"}).waitFor();assert(await page.getByRole("heading",{name:"English · v1.25.0"}).isVisible());assert(await page.locator('[lang="ar"][dir="rtl"]').count()>0);assert(await page.getByRole("link",{name:"Arabic source · HadeethEnc.com"}).isVisible());assert(await page.getByRole("link",{name:"English source · HadeethEnc.com"}).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(await page.getByRole("button",{name:/export|translate|edit|publish/i}).count(),0);
  await page.goto(base+"/research/hadith/65065");await page.getByRole("note").waitFor();assert(await page.getByText(/different Arabic wording or versions/).isVisible());assert(await page.getByText("Arabic companion in English source edition").isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.equal(errors.length,0,errors.join("; "));await context.close();console.log("PASS public no-login source lookup, bilingual and separate-version display",width);
 }
 const c=await browser.newContext(),p=await c.newPage();await p.goto(base+"/research/hadith/3057");await p.getByText("No English translation in the current publisher edition.").waitFor();assert.equal(await p.getByRole("heading",{name:"English · v1.25.0"}).count(),0);console.log("PASS original-only source");await p.goto(base+"/research/hadith/99999999");await p.getByText("This reference is unavailable.").waitFor();console.log("PASS invalid reference fails closed");await c.close();
 if(next.exitCode===null){next.kill();await once(next,"exit");}
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_HADEETHENC_ENABLED:"0"},stdio:"inherit"});
 for(let i=0;i<120;i++){try{if((await fetch(base+"/research/hadith")).ok)break;}catch{}await new Promise(r=>setTimeout(r,150));}
 const locked=await browser.newContext(),lp=await locked.newPage();await lp.goto(base+"/research/hadith");await lp.getByText("This collection is not available right now.").waitFor();await lp.goto(base+"/research/hadith/4560");await lp.getByText("This reference is unavailable.").waitFor();console.log("PASS default-off and direct route gating");await locked.close();
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}
