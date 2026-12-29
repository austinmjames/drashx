// Actual optimized public route, synthetic local guest, no external requests.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const port=Number(process.env.DRASHX_TEST_PORT||4466),base="http://127.0.0.1:"+port;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});let browser;
const route="/research/people-places";
try{
 let running=false;for(let i=0;i<200;i++){try{if((await fetch(base+route)).ok){running=true;break}}catch{}await new Promise(r=>setTimeout(r,150));}assert(running);
 const post=async(query,kind="all",perspective="all",page=1)=>fetch(base+"/api/research/encyclopedia",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,kind,perspective,page})});
 const all=await post("");assert(all.ok);assert.match(all.headers.get("cache-control"),/no-store/);assert.equal((await all.json()).total,4127);
 assert.equal((await post("","object")).status,200);assert.equal((await post("","bogus")).status,400);assert.equal((await post("","all","bogus")).status,400);
 const old=await fetch(base+"/api/research/people-places",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:"",kind:"all",page:1})});assert.equal((await old.json()).total,4125);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args,...(process.env.DRASHX_TEST_DISABLE_GPU==="1"?["--disable-gpu"]:[])]});
 for(const width of [320,390,768,1280])for(const scheme of ["light","dark"]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/*",request=>new URL(request.request().url()).origin===base?request.continue():request.abort());
  await page.goto(base+"/research/resources");
  await page.getByRole("link",{name:/^Encyclopedia/}).click();
  await page.getByRole("heading",{name:"Encyclopedia",exact:true}).waitFor();
  await page.getByText("4,127 entries",{exact:true}).waitFor();
  const choose=async(label,value)=>{const button=page.getByRole("combobox",{name:label,exact:true});await button.click();await page.getByRole("option",{name:value,exact:true}).click();};
  await choose("Entity type","Objects");await page.getByText("1 entry",{exact:true}).waitFor();
  const ark=page.locator('a[href="/research/people-places/entry-ark-of-the-covenant"]');await ark.getByText("Ark of the Covenant",{exact:true}).waitFor();
  if(width>=768){await ark.focus();await ark.press("Enter");}else await ark.tap();
  await page.getByRole("heading",{name:"Ark of the Covenant",exact:true}).waitFor();
  const region=page.getByRole("region",{name:"Sourced encyclopedia entry"});await region.waitFor();
  await region.getByText("Scriptural account",{exact:true}).waitFor();
  assert.equal(await region.getByRole("link",{name:"Exodus 25:10–22"}).getAttribute("href"),"/read/exodus/25?v=10&resume=0");
  await region.getByText("Islamic accounts",{exact:true}).click();await region.getByRole("link",{name:"Quran 2:248"}).waitFor();
  assert.equal(await region.getByRole("link",{name:"Quran 2:248"}).getAttribute("href"),"https://quran.com/2/248");
  assert.equal(await page.getByRole("link",{name:"View on map"}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(base+route);await page.getByText("4,127 entries",{exact:true}).waitFor();
  const input=page.getByRole("searchbox",{name:"Find an entry"});await choose("Entity type","People");await choose("Source perspective","Jewish traditions");await input.fill("Nedarim");await input.press("Enter");
  const shem=page.locator('a[href="/research/people-places/person-42c0816cb677d54705de1670"]');await shem.getByText("Shem",{exact:true}).waitFor();await shem.click();
  await page.getByRole("heading",{name:"Shem",exact:true}).waitFor();await page.getByRole("region",{name:"Sourced encyclopedia entry"}).getByText("Jewish traditions",{exact:true}).click();
  await page.getByRole("link",{name:"Nedarim 32b:7, Babylonian Talmud"}).waitFor();
  await page.getByRole("link",{name:/Melchizedek.*Proposed identity/}).click();
  await page.getByRole("heading",{name:"Melchizedek",exact:true}).waitFor();
  await page.goto(base+route+"/place-7734ef73f2aa1bc1e1475aa8");await page.getByRole("heading",{name:"Capernaum",exact:true}).waitFor();await page.getByText("Tell Hum",{exact:true}).waitFor();await page.getByText("Khirbet Minyeh",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
  console.log(width+" "+scheme+": directory, object, scripture and Quran sources, relationship navigation, tradition filter, disputed location, no overflow or errors PASS");
  await page.close();
 }
 const invalid=await browser.newPage();await invalid.goto(base+route+"/entry-unreviewed");await invalid.getByRole("heading",{name:"Page not found"}).waitFor();assert.equal(await invalid.getByRole("region",{name:"Sourced encyclopedia entry"}).count(),0);await invalid.close();
 console.log("Encyclopedia optimized public browser and legacy API QA PASS");
}finally{await browser?.close();if(next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}
