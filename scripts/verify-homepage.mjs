import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const users=[
  {id:"10000000-0000-4000-8000-000000000001",role:"owner"},
  {id:"10000000-0000-4000-8000-000000000002",role:"viewer"},
  {id:"10000000-0000-4000-8000-000000000003",role:null},
];
const createUser=user=>({ id:user.id, email:"fixture@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{} });
const encode = value=>Buffer.from(JSON.stringify(value)).toString("base64url");
function cookie(user) {
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:user.id,exp}),"fixture"].join("."), refresh_token:"fixture", expires_at:exp, user:createUser(user)});
}
const api=createServer(async(req,res)=>{
  const route = new URL(req.url,"http://localhost").pathname.split("/").at(-1);
  let id;
  try {id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const user=users.find(x=>x.id===id);
  let data=[];
  if (route==="profiles" && user) data=[{id,full_name:"Fixture",details_prompted_at:"2026-01-01"}];
  if (route==="legal_acceptances" && user) data=["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-15.1":"2026-12-14.2"}));
  if (route==="project_members" && user?.role) data=[{project_id:15,user_id:id,role:user.role}];
  if (route==="projects" && user?.role) data=[{id:15,slug:"sample-journal",title:"Sample Journal",owner_id:users[0].id}];
  if (route==="user") data=user?createUser(user):{message:"Unauthorized"};
  if (req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
  res.writeHead(route==="user"&&!user?401:200,{"Content-Type":"application/json"}).end(JSON.stringify(data));
});
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT??31785);
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4557", base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<80&&!ready;i++) {try {ready=(await fetch(base)).ok;}catch{await sleep(150);}}
  assert(ready);
  browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
  for(const [width,theme,user,label,href,resume] of [
    [320,"dark",null,"Start a project","/register?next=%2Fprojects%2Fnew"],
    [390,"light",users[0],"Start writing","/projects/sample-journal/commentary/exodus/2?v=3#verse-number-3","sample-journal~exodus~2~3"],
    [768,"dark",users[1],"Open project","/projects/sample-journal/commentary/genesis/1","not-a-member~exodus~2~3"],
    [1280,"light",users[2],"Start a project","/projects/new"],
  ]) {
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme:theme,reducedMotion:"reduce"});
    if(user) {
      const cookies=[{name:"sb-127-auth-token",value:cookie(user),url:base}];
      if (resume) cookies.push({name:"dx-project-"+createHash("sha256").update(user.id).digest("hex").slice(0,16),value:resume,url:base});
      await context.addCookies(cookies);
    }
    const page=await context.newPage();
    await page.addInitScript(theme=>{localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme}));},theme);
    const failures=[];page.on("pageerror",e=>failures.push(e.message));
    await page.goto(base);
    const main=page.getByRole("main");
    assert.equal(await main.getByRole("heading",{level:1}).textContent(),"Read deeply. Write together.");
    const ctas=main.getByRole("link",{name:label,exact:true});
    await ctas.first().waitFor();
    assert.equal(await ctas.count(),2);
    for (const cta of await ctas.all()) {
      assert.equal(await cta.getAttribute("href"),href);
      assert(await cta.evaluate(el=>el.getBoundingClientRect().height>=44));
    }
    const img=main.getByRole("img");
    await img.waitFor();
    assert.equal(await img.count(),1,"the screenshot alternate must not be in the accessibility tree");
    await img.evaluate(el=>el.decode());
    assert.match(await img.getAttribute("src"),width<640?/commentary-phone/:/reader-desktop/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await main.getByRole("navigation",{name:"Explore DrashX features"}).count(),0);
    await ctas.first().focus();
    assert(await ctas.first().evaluate(link=>getComputedStyle(link).outlineStyle!=="none"));
    const json = await page.locator('script[type="application/ld+json"]').allTextContents();
    const structured = json.map(text=>JSON.parse(text));
    assert.equal(structured.filter(o=>o["@type"]==="Organization").length,1);
    const web = structured.find(o=>o["@type"]==="WebSite");
    assert(web && !web.potentialAction);
    const faq = structured.find(o=>o["@type"]==="FAQPage");
    const details = main.getByRole("region",{name:"Common questions"}).locator("details");
    assert.equal(faq.mainEntity.length,await details.count());
    for(const [index,entry] of faq.mainEntity.entries()){
      const disclosure = details.nth(index);
      assert.equal((await disclosure.locator("summary").innerText()).trim(),entry.name);
      assert.equal((await disclosure.locator("p").textContent()).trim(),entry.acceptedAnswer.text);
    }
    await details.first().locator("summary").focus();
    await page.keyboard.press("Enter");
    assert(await details.first().evaluate(el=>el.open));
    assert(await details.first().locator("p").isVisible());
    const secondary=main.getByRole("link",{name:"Browse texts"});
    assert.equal(await secondary.getAttribute("href"),"/browse");
    assert.equal(await main.getByRole("link",{name:"User Guide"}).getAttribute("href"),"/help/user-guide");
    assert.deepEqual(failures,[]);
    await ctas.first().blur();
    if(process.env.DRASHX_HOME_SHOTS)await page.screenshot({path:process.env.DRASHX_HOME_SHOTS+"/homepage-"+width+".png",fullPage:true});
    await context.close();
    console.log(width+"px "+theme+": visual asset, accessibility, and "+label+" path verified.");
  }
  const guest=await browser.newPage();
  await guest.goto(base);
  await guest.getByRole("main").getByRole("link",{name:"Browse texts"}).click();
  await guest.waitForURL("**/browse");
  await guest.getByRole("heading",{name:"Browse texts",exact:true}).waitFor();
  console.log("Guest Browse texts works through the rendered route.");
} finally {
  await browser?.close(); app.kill(); api.closeAllConnections(); api.close();
}
