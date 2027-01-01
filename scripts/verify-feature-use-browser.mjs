// Runs the built app with counting on, against a stand-in database that records every count (#812).
// Needs a build and server with DRASHX_FEATURE_USE_KEY set and the Supabase address below.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)("playwright-core");
const site=process.env.DRASHX_TEST_URL??"http://127.0.0.1:3219",counts=[];
const api=createServer((request,response)=>{let body="";request.on("data",d=>body+=d);request.on("end",()=>{
 if(request.url.endsWith("/rpc/count_feature_use"))counts.push({headers:request.headers,body:JSON.parse(body)});
 response.writeHead(request.url.includes("/auth/")?401:200,{"content-type":"application/json"}).end(request.url.includes("/rpc/")?"null":"[]");
});});
await new Promise(done=>api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT??4567),"127.0.0.1",done));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??"/opt/pw-browsers/chromium",args:["--no-sandbox"]});
const agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const settle=page=>page.waitForTimeout(1500),seen=()=>counts.splice(0).map(c=>c.body.p_area);
try{
 const version=Number(process.env.DRASHX_NOTICE_VERSION),yes=`${version}.basic.${Date.now()-1000}`;
 const open=async(options={},answer=yes)=>{const context=await browser.newContext({userAgent:agent,viewport:{width:1280,height:900},...options});if(answer)await context.addCookies([{name:"dx_analytics",value:answer,url:site}]);return context.newPage();};
 const page=await open();
 // Links in view and under the pointer are prepared in advance; that must not count.
 await page.goto(`${site}/research/resources`);await settle(page);
 for(const link of await page.locator('main a[href^="/research/"]').all())await link.hover();
 const map=page.locator('main a[href="/research/maps"]').first();await map.hover();await settle(page);
 assert.deepEqual(seen(),[]);
 await map.click();await page.waitForURL("**/research/maps");await settle(page);
 const first=counts[0];assert.deepEqual(Object.keys(first.body).sort(),["p_area","p_key"]);
 assert.equal(first.headers.cookie,undefined);assert.equal(first.headers.authorization,undefined);assert.equal(first.headers.referer,undefined);assert(!/Mozilla/.test(first.headers["user-agent"]??""));
 assert.deepEqual(seen(),["maps"]);
 for(const [path,area] of [["/research/timeline","timeline"],["/read/genesis/1","reader"],["/research/topics","research"],["/browse","browse"],["/research/measures",null],["/",null]]){
  await page.goto(site+path);await settle(page);assert.deepEqual(seen(),area?[area]:[],path);
 }
 assert(!(await page.content()).includes("kkkkkkkk"));
 for(const options of [{extraHTTPHeaders:{"sec-gpc":"1"}},{userAgent:"Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)"}]){
  const quiet=await open(options);await quiet.goto(`${site}/research/maps`);await settle(quiet);assert.deepEqual(seen(),[]);
 }
 // No answer yet, a refusal, a refusal of an older notice, and an old yes: none is counted.
 for(const answer of [null,`${version}.decline.${Date.now()-1000}`,`${version-1}.decline.${Date.now()-1000}`,`${version-1}.allow.${Date.now()-1000}`]){
  const quiet=await open({},answer);await quiet.goto(`${site}/research/maps`);await settle(quiet);assert.deepEqual(seen(),[],String(answer));
 }
 console.log("Feature use in the built app: one count per opening, none for prefetch, refusal, privacy signal or bots, and no reader details sent PASS");
}finally{await browser.close();api.closeAllConnections();api.close();}
