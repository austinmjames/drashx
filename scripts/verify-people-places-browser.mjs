// Actual optimized Next public research catalog; no hosted DB or external calls.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const data=JSON.parse(gunzipSync(readFileSync("data/research/entities.json.gz")).toString());
const path=entity=>"/research/people-places/"+entity.id.replace(":","-");
const bethlehem=data.entities.find(e=>e.sourceKey==="Bethlehem@Gen.35.16-Jhn"),abraham=data.entities.find(e=>e.name==="Abraham"),capernaum=data.entities.find(e=>e.name==="Capernaum");
const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port;
const env={...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"};
delete env.NEXT_PUBLIC_SUPABASE_URL;delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;delete env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env,stdio:"inherit"});
let browser;
try{
 for(let i=0;i<100;i++){try{if((await fetch(base+"/research/people-places")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const api=async(query,kind="all",page=1)=>{const res=await fetch(base+"/api/research/people-places",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,kind,page})});assert(res.ok);assert.match(res.headers.get("cache-control"),/no-store/);return res.json();};
 const all=await api("");assert.equal(all.total,4125);assert.equal(all.items.length,24);
 const nextPage=await api("","all",2);assert(!nextPage.items.some(row=>all.items.some(first=>first.id===row.id)));
 const people=await api("","person");assert.equal(people.total,3129);
 const places=await api("","place");assert.equal(places.total,996);
 const mary=await api("Mary","person");assert.equal(mary.items.filter(e=>e.name==="Mary").length,5);
 assert.equal(new Set(mary.items.filter(e=>e.name==="Mary").map(e=>e.id)).size,5);
 assert((await api("Abram")).items.some(e=>e.id===abraham.id));
 assert((await api("משה")).items.some(e=>e.name==="Moses"));
 assert.equal((await api("not-existing-xyz-74999")).total,0);
 const invalid=await fetch(base+"/api/research/people-places",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:"",kind:["person"],page:1})});assert.equal(invalid.status,400);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:[...bundled.args,...(process.env.DRASHX_TEST_DISABLE_GPU==="1"?["--disable-gpu"]:[])]});
 for(const width of [320,390,768,1280])for(const scheme of ["light","dark"]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.route("**/api/research/encyclopedia",async r=>{await new Promise(resolve=>setTimeout(resolve,350));await r.continue();});
  await page.goto(base+"/research/resources");
  await page.getByRole("link",{name:/^Encyclopedia/}).click();
  await page.getByRole("heading",{name:"Encyclopedia",exact:true}).waitFor();
  const input=page.getByRole("searchbox",{name:"Find an entry"});
  const wife=data.entities.find(e=>e.name==="a_wife_of_Eliphaz");
  const wifeLink=page.locator('a[href="'+path(wife)+'"]');
  await wifeLink.getByText("A wife of Eliphaz",{exact:true}).waitFor();
  assert.match(await wifeLink.innerText(),/Genesis 36:11/);
  assert(!/a_wife_of_Eliphaz|Gen\.36\.11/.test(await wifeLink.innerText()));
  await page.screenshot({path:"/tmp/drashx-resource-format-"+width+"-"+scheme+".png"});
  if(width<768)await wifeLink.tap();else{await wifeLink.focus();await wifeLink.press("Enter");}
  await page.getByRole("heading",{name:"A wife of Eliphaz",exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:/Genesis 36:11/}).first().getAttribute("href"),"/read/genesis/36?v=11&resume=0");
  assert.equal(await page.getByText(wife.sourceKey,{exact:true}).isVisible(),false);
  await page.getByText("Source identity",{exact:true}).click();
  await page.getByText(wife.sourceKey,{exact:true}).waitFor();
  const abdi=data.entities.find(e=>e.sourceKey==="Abdi@1Ch.6.44");
  await page.goto(base+path(abdi));await page.getByRole("heading",{name:"Abdi",exact:true}).waitFor();
  await page.getByText("I Chronicles 6:44",{exact:true}).waitFor();
  assert.match(await page.getByRole("link",{name:/I Chronicles 6:29/}).getAttribute("href"),/\/6\?v=29&resume=0$/);
  await page.goto(base+"/research/people-places");
  for(const query of ["A wife of Eliphaz","a_wife_of_Eliphaz"]){
   await input.fill(query);await input.press("Enter");
   await page.getByText("1 entry",{exact:true}).waitFor();
   await wifeLink.getByText("A wife of Eliphaz",{exact:true}).waitFor();
  }
  await page.goto(base+"/research/maps-timelines?view=timeline");
  await page.getByRole("link",{name:"II Kings 17:5",exact:true}).first().waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(base+"/research/maps-timelines");
  const mapInput=page.getByRole("searchbox").last();
  await mapInput.fill("Caesarea_Philippi");await mapInput.press("Enter");
  await page.getByText("Caesarea Philippi",{exact:true}).first().waitFor();
  await page.goto(base+"/research/people-places");

  await page.getByRole("combobox",{name:"Entity type",exact:true}).click();
  await page.getByRole("option",{name:"People",exact:true}).click();
  await input.fill("Mary");await input.press("Enter");
  await input.locator("..").locator("button[aria-busy=true]").waitFor();
  await page.getByText("Mary",{exact:true}).first().waitFor();
  assert.equal(await input.locator("..").getByRole("button",{name:"Search",exact:true}).getAttribute("aria-busy"),null);
  assert.equal(await page.getByText("Mary",{exact:true}).count(),5);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole("combobox",{name:"Entity type",exact:true}).click();
  await page.getByRole("option",{name:"Places",exact:true}).click();
  await input.fill("Bethlehem");await input.press("Enter");
  await page.getByText("Bethlehem",{exact:true}).first().waitFor();
  const link=page.locator('a[href="'+path(bethlehem)+'"]');await link.click();
  await page.getByRole("heading",{name:"Bethlehem",exact:true}).waitFor();
  await page.getByText(/Bethlehem 1 · 1 modern association/).waitFor();
  await page.getByText(/31\.70431, 35\.20764/).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.goto(base+path(abraham));await page.getByRole("heading",{name:"Abraham",exact:true}).waitFor();
  await page.getByRole("link",{name:"Next",exact:true}).click();
  await page.getByText("Page 2 of 12",{exact:true}).waitFor();
  await page.getByRole("link",{name:"Previous",exact:true}).click();
  assert.match(await page.getByRole("link",{name:/Genesis 11:26/}).first().getAttribute("href"),/resume=0/);
  console.log(width+"px "+scheme+": name/variant filter, namesake identities, source-linked location, reference paging, public navigation and overflow PASS");
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await page.goto(base+path(capernaum));await page.getByRole("heading",{name:"Capernaum",exact:true}).waitFor();
 await page.getByText("Tell Hum",{exact:true}).waitFor();await page.getByText("Khirbet Minyeh",{exact:true}).waitFor();
 await page.goto(base+"/legal/attributions");await page.getByRole("heading",{name:"People and places research",exact:true}).waitFor();
 await page.goto(base+"/research/people-places/person-invalid");await page.getByText("Page not found",{exact:true}).waitFor();
 console.log("Disputed locations remain distinct, research attribution visible, invalid entity path denied PASS");
}finally{await browser?.close();if(next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}}
