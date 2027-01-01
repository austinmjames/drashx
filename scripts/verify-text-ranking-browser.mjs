// #59/#60/#61 in the real reader: one choice for a whole collection, a second choice for missing verses, and the account copy.
// Needs a finished build made for the fixture address (DRASHX_FIXTURE_API_PORT).
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import chromiumBundle from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const userId="00000000-0000-4000-8000-000000000060",user={id:userId,email:"reader-fixture@example.test",aud:"authenticated",user_metadata:{},app_metadata:{}};
const otherId="00000000-0000-4000-8000-000000000061",people={[userId]:user,[otherId]:{...user,id:otherId,email:"other-fixture@example.test"}};
const who=req=>{try{return people[JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub]??null;}catch{return null;}};
const policy=documentBySlug("privacy"),published={...policy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:policy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(published),requires_acceptance:true}];
let stored=[{user_id:userId,revision:1,project_id:null,category:"new-testament",kind:"translation",editions:["luther-1912"]}],broken=false,writing=false,member=true;const saves=[];
const api=createServer(async(req,res)=>{
 const u=new URL(req.url,"http://localhost"),name=u.pathname.split("/").at(-1);
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 if(name==="user")return who(req)?send(who(req)):send({message:"No account"},401);
 if(name==="legal_documents")return send(legal);
 if(name==="legal_acceptances")return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
 if(name==="profiles")return send([{id:who(req)?.id??userId,full_name:"Fixture",details_prompted_at:"2026-01-01",reader_prefs:null}]);
 if(!member&&(name==="projects"||name==="project_members"))return send([]);
 if(writing&&name==="projects")return send([{id:7,slug:"mine",title:"Mine",owner_id:userId}]);
 if(writing&&name==="project_members")return send([{role:"owner",user_id:userId,project_id:7}]);
 if(name==="projects")return send(u.searchParams.get("slug")==="eq.mine"?[{id:7}]:[]);
 if(name==="reader_text_rankings"){
  if(broken)return send({code:"42P01",message:"missing"},404);
  const project=u.searchParams.get("project_id");return send(stored.filter(r=>"eq."+r.user_id===u.searchParams.get("user_id")&&r.user_id===who(req)?.id).filter(r=>project==="is.null"?r.project_id===null:"eq."+r.project_id===project));
 }
 if(name==="save_my_text_ranking"){
  let raw="";for await(const part of req)raw+=part;const p=JSON.parse(raw),user_id=who(req).id;
  if(broken)return send({code:"57014",message:"timeout"},500);
  const old=stored.find(r=>r.user_id===user_id&&r.project_id===p.p_project&&r.category===p.p_category&&r.kind===p.p_kind);
  if((old?.revision??0)!==p.p_revision)return send([{saved:String(old.editions)===String(p.p_editions),revision:old.revision,editions:old.editions}]);
  const row={user_id,revision:p.p_revision+1,project_id:p.p_project,category:p.p_category,kind:p.p_kind,editions:p.p_editions};
  stored=[...stored.filter(r=>r!==old),row];saves.push(p.p_editions);return send([{saved:true,revision:row.revision,editions:row.editions}]);
 }
 return send([]);
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT??4567),"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4394",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","inherit","inherit"]});
const encode=data=>Buffer.from(JSON.stringify(data)).toString("base64url"),expires_at=Math.floor(Date.now()/1000)+3600;
const session=id=>({url:base,name:"sb-127-auth-token",value:"base64-"+encode({access_token:[encode({alg:"HS256"}),encode({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:people[id]})});
const cookie=session(userId);
// guest, account, switch or project runs one part, so parts can run side by side. All of them otherwise.
const part=name=>!process.env.DRASHX_PART||process.env.DRASHX_PART===name;
let browser;
try{
 for(let i=0;i<60;i++){try{if((await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok)break;}catch{await new Promise(r=>setTimeout(r,200));}}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await chromiumBundle.executablePath(),args:chromiumBundle.args});
 const open=async page=>{await page.waitForTimeout(700);await page.getByRole("button",{name:"Reader options",exact:true}).click();return page.getByRole("dialog",{name:"Reader options",exact:true});};
 const menu=(panel,name)=>panel.getByRole("combobox",{name,exact:true});
 if(part("guest"))for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:850},colorScheme,reducedMotion:"reduce",serviceWorkers:"block"}),page=await c.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));page.setDefaultTimeout(10000);
  // A choice made for one book before this change still counts for that book only.
  await page.goto(base+"/browse");await page.evaluate(()=>localStorage.setItem("drashx-public-translation:romans","asv"));
  await page.goto(base+"/read/romans/1");let panel=await open(page);assert.equal(await readMenuValue(menu(panel,"Translation edition")),"asv");
  await page.goto(base+"/read/philippians/1");panel=await open(page);assert.equal(await readMenuValue(menu(panel,"Translation edition")),"");
  assert.equal(await menu(panel,"If a verse is missing").count(),0,"nothing extra before a choice");
  await selectMenuValue(menu(panel,"Translation edition"),"segond-1910");
  const verse=page.locator('[id="Phil.1.16"]');
  await selectMenuValue(menu(panel,"If a verse is missing"),"asv");
  await menu(panel,"Then, choice 3").waitFor();
  assert((await menu(panel,"If a verse is missing").boundingBox()).height>=44);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  if(process.env.DRASHX_SHOTS){await menu(panel,"Then, choice 3").scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.DRASHX_SHOTS}/rank-options-${width}.png`});}
  await panel.getByRole("button",{name:"Close options"}).click();
  await verse.getByText("American Standard Version (1901) shown. Not available in Français · Louis Segond (1910).").waitFor();
  assert.match(await verse.innerText(),/know|love|faction/);
  await page.locator('[id="Phil.1.1"]').getByText("Paul et Timothée",{exact:false}).waitFor();
  if(process.env.DRASHX_SHOTS){await verse.scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.DRASHX_SHOTS}/rank-verse-${width}.png`});}
  // The whole New Testament follows. The Tanakh does not.
  await page.goto(base+"/read/john/1");await page.locator('[id="John.1.1"]').getByText("Au commencement était la Parole",{exact:false}).waitFor();
  await page.goto(base+"/read/genesis/1");await page.locator('[id="Gen.1.1"]').getByText("In the beginning God created the heaven and the earth.",{exact:true}).waitFor();
  panel=await open(page);assert.equal(await readMenuValue(menu(panel,"Translation edition")),"");
  // Back to the default ends the order, also for the book with an older choice.
  await page.goto(base+"/read/romans/1");panel=await open(page);assert.equal(await readMenuValue(menu(panel,"Translation edition")),"segond-1910");
  await selectMenuValue(menu(panel,"Translation edition"),"");assert.equal(await menu(panel,"If a verse is missing").count(),0);
  await page.reload();panel=await open(page);assert.equal(await readMenuValue(menu(panel,"Translation edition")),"");
  // An edition this chapter does not have stays visible as the choice.
  await page.evaluate(()=>localStorage.setItem("drashx-text-ranking::new-testament:translation",'["kjv-1769","asv"]'));
  await page.goto(base+"/read/john/1");panel=await open(page);assert.match(await menu(panel,"Translation edition").innerText(),/Your choice \(not in this chapter\)/);
  await panel.getByRole("button",{name:"Close options"}).click();await page.locator('[id="John.1.1"]').getByText("In the beginning was the Word, and the Word was with God, and the Word was God.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await c.close();console.log(`Reading order verified at ${width}px ${colorScheme}.`);
 }
 if(part("account")){
 // The account: read once, wins over this browser, saved on change, and never blocks reading when the table is missing.
 const api_=async(path,init)=>fetch(base+"/api/account/text-rankings"+path,{...init,headers:{cookie:`${cookie.name}=${cookie.value}`,...init?.headers}});
 const put=(body,headers)=>api_("",{method:"PUT",headers:{"content-type":"application/json",...headers},body:JSON.stringify(body)});
 assert.equal((await fetch(base+"/api/account/text-rankings")).status,401);
 assert.equal((await api_("?project=theirs")).status,404);assert.deepEqual(await (await api_("?project=mine")).json(),{account:userId,rankings:[]});
 const row={account:userId,revision:0,project:"mine",category:"tanakh",kind:"translation",editions:["asv"]};
 assert.equal((await put(row,{origin:"https://elsewhere.example"})).status,403);assert.equal((await put({...row,editions:["a b"]})).status,400);assert.equal((await put({...row,project:"theirs"})).status,404);
 assert.equal((await put({...row,editions:["asv","asv"]})).status,400);assert.equal((await put({...row,account:otherId})).status,409);
 assert.deepEqual(await (await put(row)).json(),{revision:1});const late=await put({...row,editions:["luther-1912"]});assert.equal(late.status,409);assert.deepEqual((({revision,editions})=>[revision,editions])(await late.json()),[1,["asv"]],"a late save changes nothing");assert.deepEqual((await (await api_("?project=mine")).json()).rankings.map(r=>r.editions),[["asv"]]);assert.equal((await (await api_("")).json()).rankings.length,1,"project order stays apart");
 const c=await browser.newContext({viewport:{width:1280,height:850},serviceWorkers:"block"});await c.addCookies([cookie]);const page=await c.newPage();page.setDefaultTimeout(10000);
 await page.goto(base+"/read/john/1");
 if(new URL(page.url()).pathname==="/read/john/1"){
  await page.locator('[id="John.1.1"]').getByText("Im Anfang war das Wort",{exact:false}).waitFor();
  const panel=await open(page),saved=page.waitForResponse(r=>r.url().includes("text-rankings")&&r.request().method()==="PUT");await selectMenuValue(menu(panel,"Translation edition"),"asv");assert.equal((await saved).status(),200);
  assert.deepEqual(stored.find(r=>r.project_id===null&&r.category==="new-testament").editions,["asv"]);
  broken=true;await page.reload();await page.locator('[id="John.1.1"]').getByText("In the beginning was the Word",{exact:false}).waitFor();
  await (await open(page)).getByText("Your saved order could not be loaded.").waitFor();broken=false;
 }else throw Error("The signed-in reader moved to "+page.url());
 console.log("Account reading order verified.");
await c.close();
 }
 // One browser, three readers: A, a guest, and B who saved nothing. Then a slow load, fast choices, and a failed save.
 if(part("switch"))for(const width of [390,1280]){
  stored=[{user_id:userId,revision:1,project_id:null,category:"new-testament",kind:"translation",editions:["luther-1912"]}];
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"}),page=await c.newPage();page.setDefaultTimeout(10000);
  const john=page.locator('main:visible [id="John.1.1"]'),german=john.getByText("Im Anfang war das Wort",{exact:false});
  const chosen=async()=>{const panel=await open(page),value=await readMenuValue(menu(panel,"Translation edition"));await panel.getByRole("button",{name:"Close options"}).click();return value;};
  await c.addCookies([cookie]);await page.goto(base+"/read/john/1");await german.waitFor();
  assert.equal(await page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith("drashx-text-ranking")).length),0,"nothing of the account stays in the browser");
  await page.evaluate(()=>fetch("/auth/sign-out",{method:"POST"}));await c.clearCookies();
  await page.goto(base+"/read/john/1");assert.equal(await chosen(),"");assert.equal(await german.count(),0);
  await c.addCookies([session(otherId)]);await page.goto(base+"/read/john/1");assert.equal(await chosen(),"");assert.equal(await german.count(),0);
  // B's page is open, and another tab signs in as A. B's choice is not saved for A, and A's order is not shown.
  await c.addCookies([cookie]);let panel=await open(page);await selectMenuValue(menu(panel,"Translation edition"),"segond-1910");
  await panel.getByText("You are signed out or using another account.").waitFor();assert.equal(await readMenuValue(menu(panel,"Translation edition")),"");
  assert.deepEqual(stored.map(r=>[r.user_id,r.editions]),[[userId,["luther-1912"]]]);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
  // A choice made while A's order is still on its way is kept, and built on that order.
  stored[0].editions=["luther-1912","asv"];let release;const gate=new Promise(done=>release=done);
  await page.route("**/api/account/text-rankings",async route=>{if(route.request().method()==="GET")await gate;await route.continue();});
  await page.goto(base+"/read/john/1");panel=await open(page);await selectMenuValue(menu(panel,"Translation edition"),"segond-1910");release();
  await menu(panel,"Then, choice 3").waitFor();assert.equal(await readMenuValue(menu(panel,"Translation edition")),"segond-1910");
  await page.waitForTimeout(500);assert.deepEqual(stored[0].editions,["segond-1910","asv"]);await page.unroute("**/api/account/text-rankings");
  // The first of three fast saves is held back. The last choice is what stays.
  saves.length=0;let first=true;await page.route("**/api/account/text-rankings",async route=>{if(first){first=false;await new Promise(done=>setTimeout(done,2500));}await route.continue();});
  for(const edition of ["luther-1912","asv","luther-1912","segond-1910"])await selectMenuValue(menu(panel,"Translation edition"),edition);
  for(let i=0;i<40&&saves.length<2;i++)await page.waitForTimeout(150);await page.waitForTimeout(300);
  assert.equal(saves.length,2);assert.equal(stored[0].editions[0],"segond-1910");assert.equal(await readMenuValue(menu(panel,"Translation edition")),"segond-1910");
  // A failed save says so and can be repeated.
  broken=true;await selectMenuValue(menu(panel,"Translation edition"),"luther-1912");const failed=panel.getByText("Your choice was not saved.");await failed.waitFor();
  if(process.env.DRASHX_SHOTS){await failed.scrollIntoViewIfNeeded();await page.screenshot({path:`${process.env.DRASHX_SHOTS}/rank-failed-${width}.png`});}
  assert((await panel.getByRole("button",{name:"Try again"}).boundingBox()).height>=(width<768?44:32));
  broken=false;await panel.getByRole("button",{name:"Try again"}).click();await failed.waitFor({state:"detached"});await page.waitForTimeout(400);assert.equal(stored[0].editions[0],"luther-1912");
  await c.close();console.log(`Separate readers verified at ${width}px.`);
 }
 // Inside a project it orders the private comparison. The working text stays first and unchanged.
 broken=false;writing=true;
 if(part("project"))for(const width of [390,1280]){
  stored=stored.filter(r=>r.project_id===null);
  const c=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"});await c.addCookies([cookie]);const page=await c.newPage();page.setDefaultTimeout(15000);
  await page.goto(base+"/projects/mine/commentary/philippians/1");const main=page.locator("main:visible"),verse=main.locator('[id="Phil.1.16"]');await verse.waitFor();
  assert.equal(await main.locator("[data-translation-comparison]").count(),0,"the public choice does not open a comparison");
  const panel=await open(page);await selectMenuValue(menu(panel,"Compare translation"),"segond-1910");
  assert.match(await menu(panel,"If a verse is missing").innerText(),/Leave it out/);
  const saved=page.waitForResponse(r=>r.url().includes("text-rankings")&&r.request().method()==="PUT"&&r.request().postData().includes("asv"));
  await selectMenuValue(menu(panel,"If a verse is missing"),"asv");assert.equal((await saved).status(),200);await page.keyboard.press("Escape");
  const block=verse.locator("[data-translation-comparison]");await block.getByText("Compare: American Standard Version (1901)").waitFor();await block.getByText("Not available in Français · Louis Segond (1910).").waitFor();
  assert.deepEqual(stored.filter(r=>r.project_id===7).map(r=>[r.category,r.editions]),[["new-testament",["segond-1910","asv"]]]);
  // Removed from the project while the page is open: nothing more is saved there, and the order is gone from view.
  member=false;const again=await open(page);await selectMenuValue(menu(again,"Compare translation"),"luther-1912");
  await again.getByText("You no longer have access to this project.").waitFor();assert.equal(await readMenuValue(menu(again,"Compare translation")),"");
  assert.deepEqual(stored.find(r=>r.project_id===7).editions,["segond-1910","asv"]);member=true;
  await c.close();
 }
 if(part("project"))console.log("Project comparison order verified.");
}finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
