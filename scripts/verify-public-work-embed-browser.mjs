// #202 on the built app: another site's page frames approved commentary, and nothing else can be framed.
// Needs a finished build made for the fixture address (DRASHX_FIXTURE_API_PORT).
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import chromiumBundle from "@sparticuz/chromium";
import {chromium} from "playwright-core";

const note="20200000-0000-4000-8000-000000000001",article="20200000-0000-4000-8000-000000000002",project="20200000-0000-4000-8000-000000000003";
const row=(id,kind)=>({id,kind,title:"Light before the sun",reference:"Genesis 1:3",byline:"Ezra Halevi",published_at:"2026-12-01T00:00:00Z",project_public_id:project,book_slug:"genesis",chapter_number:1,
 body:"The first light comes **before** the sun{{fn:1}}.\n\n<script>document.title=\"broken\"</script>\n\nוַיֹּאמֶר אֱלֹהִים יְהִי אוֹר",footnotes:[{number:1,body:"Note"}]});
const works=new Map([[note,row(note,"commentary")],[article,row(article,"article")]]),seen=[];
const api=createServer(async(req,res)=>{
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);let raw="";for await(const part of req)raw+=part;
 const send=(value,status=200)=>res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));
 if(name==="read_published_work"){seen.push(req.headers.authorization??"");return send(works.get(JSON.parse(raw).p_public_id)??null);}
 return name==="user"?send({message:"No account"},401):send(name.startsWith("read_")?null:[]);
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT??4567),"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4396",base="http://127.0.0.1:"+port,path="/published-works/"+note;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok)break;}catch{await new Promise(r=>setTimeout(r,200));}}
 const head=async url=>{const r=await fetch(base+url,{redirect:"manual",headers:{cookie:"sb-127-auth-token=base64-e30"}});await r.arrayBuffer();return r;};
 const ok=await head(path+"/embed");assert.equal(ok.status,200);assert.equal(ok.headers.get("x-frame-options"),null);assert.match(ok.headers.get("content-security-policy"),/default-src 'none'.*frame-ancestors https:$/);
 assert.match(ok.headers.get("cache-control"),/no-store/);assert.equal(ok.headers.get("x-robots-tag"),"noindex");assert.equal(ok.headers.get("set-cookie"),null);assert.equal(ok.headers.get("x-content-type-options"),"nosniff");
 for(const url of [`/published-works/${article}/embed`,`/published-works/${project}/embed`]){const r=await head(url);assert.equal(r.status,404,url);assert.equal(r.headers.get("x-frame-options"),"DENY",url);}
 for(const url of ["/",path,path+"/card.png","/read/genesis/1","/login","/projects","/settings","/api/search",`/shared-works/${note}`,`/shared-works/${note}/embed`,`${path}/embed/more`,"/published-works/embed","/published-works/not-an-id/embed", "/published-works/%3Cscript%3E/embed", "/published-works/20200000-0000-4000-8000-00000000000A/embed"])assert.equal((await head(url)).headers.get("x-frame-options"),"DENY",url);
 // Next normalizes a trailing slash before route headers. This redirects only to
 // the one canonical public commentary URL and cannot render private content.
 const slash=await head(path+"/embed/");assert.equal(slash.status,308);assert.equal(new URL(slash.headers.get("location"),base).pathname,path+"/embed");

 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await chromiumBundle.executablePath(),args:[...chromiumBundle.args,"--disable-features=LocalNetworkAccessChecks,BlockInsecurePrivateNetworkRequests"]});
 for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:850},colorScheme,serviceWorkers:"block",permissions:["clipboard-read","clipboard-write"]}),page=await c.newPage();page.setDefaultTimeout(10000);
  await page.goto(base+path);await page.waitForTimeout(700);await page.getByRole("button",{name:"Share commentary"}).click();
  const dialog=page.getByRole("dialog"),copy=dialog.getByRole("button",{name:"Copy embed code"});await copy.waitFor();assert((await copy.boundingBox()).height>=44);
  await copy.scrollIntoViewIfNeeded();await copy.click();await dialog.getByText("Embed code copied.").waitFor();const code=await page.evaluate(()=>navigator.clipboard.readText());
  assert.match(code,new RegExp(`^<iframe src="[^"]+${path}/embed" `));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/embed-share-${width}.png`});
  // Without clipboard access the code is there to select.
  await page.evaluate(()=>{navigator.clipboard.writeText=()=>Promise.reject(new Error("denied"));});await copy.click();assert.equal(await dialog.getByRole("textbox",{name:"Embed code"}).inputValue(),code);
  // Someone else's page.
  const other=await c.newPage(),inFrame=[];other.on("request",r=>{if(r.frame()!==other.mainFrame())inFrame.push(r.url());});
  const local=code.replace(/src="https?:\/\/[^/]+/,`src="${base}`),host=body=>`<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:16px">${body}</body>`;
  await other.route("https://reader.example/**",r=>r.fulfill({contentType:"text/html",body:host(local)}));await other.goto("https://reader.example/");
  const frame=other.frameLocator("iframe");await frame.getByRole("heading",{name:"Light before the sun"}).waitFor();await frame.getByText("The first light comes before the sun.",{exact:true}).waitFor();await frame.getByText('<script>document.title="broken"</script>',{exact:true}).waitFor();
  assert.equal(await frame.locator("script,img,form,input").count(),0);const link=frame.getByRole("link",{name:"Read more on DrashX"});assert.match(await link.getAttribute("href"),new RegExp(path+"$"));assert((await link.boundingBox()).height>=44);
  assert(await frame.locator("html").evaluate(el=>el.scrollWidth<=el.clientWidth));assert.equal(await frame.getByText("יְהִי אוֹר").evaluate(el=>getComputedStyle(el).direction),"rtl");assert.deepEqual(inFrame,[base+path+"/embed"]);
  if(process.env.DRASHX_SHOTS)await other.screenshot({path:`${process.env.DRASHX_SHOTS}/embed-${width}.png`});
  // Unpublished: gone at the next load. The ordinary page never shows in a frame.
  works.delete(note);await other.reload();await other.waitForTimeout(500);assert.equal(await frame.getByRole("heading").count(),0);works.set(note,row(note,"commentary"));
  await other.unroute("https://reader.example/**");await other.route("https://reader.example/**",r=>r.fulfill({contentType:"text/html",body:host(local.replace("/embed",""))}));await other.goto("https://reader.example/two");await other.waitForTimeout(700);assert.equal(await frame.getByText("Light before the sun").count(),0);
  await c.close();console.log(`Embed verified at ${width}px ${colorScheme}.`);
 }
 assert(seen.every(value=>value.split(".").length<3),"only ever read as a signed-out visitor");
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
