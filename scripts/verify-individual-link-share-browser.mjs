import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const indexedId="72dddddd-dddd-4ddd-addd-dddddddddddd";
const id="72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",articleId="72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb",owner="72cccccc-cccc-4ccc-cccc-cccccccccccc";
const user={id:owner,email:"link-test@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const session=()=>{const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:owner,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});};
const port=Number(process.env.DRASHX_TEST_PORT||4398),base="http://127.0.0.1:"+port;
const note={id,kind:"commentary",title:"Selected commentary",body:"Only the selected private-project note.",reference:"Genesis 1:1",footnotes:[{number:1,body:"Approved footnote"}],byline:null,book_slug:"genesis",chapter_number:1,shared_at:"2026-12-22T17:00:00Z",project_tag:"SampleProject",religion_tag:"Judaism"};
const article={...note,id:articleId,kind:"article",title:"Selected article",body:"Only the selected article.",reference:"Project article",footnotes:[],book_slug:null,chapter_number:null};
let visible=true,state="none",revision=0,browser,next;
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let raw="";for await(const part of req)raw+=part;let input={};if(raw)try{input=JSON.parse(raw);}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const signed=req.headers.authorization?.split(".").length===3;
 switch(name){
 case "read_link_share": return send(visible?(input.p_id===id?note:input.p_id===articleId?article:null):null);
 case "read_published_work":return send(null);
 case "public_work_sitemap_count":return send(1);
 case "public_work_sitemap":return send([{id:indexedId,published_at:"2026-12-22T17:00:00Z"}]);
 case "user":return signed?send(user):send({message:"No user"},401);
 case "profiles":return send(signed?[{id:owner,full_name:"Test user",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
 case "projects":return send(signed?[{id:10,slug:"hidden-fixture",title:"Hidden project",owner_id:owner}]:[]);
 case "project_members":return send(signed?[{project_id:10,user_id:owner,role:"owner"}]:[]);
 case "my_link_share":return send(signed?{enabled:true,can_author:true,can_owner:true,source_changed:false,revision,state,id:state==="none"?null:id,source_hash:"a".repeat(64),source:note,snapshot:state==="shared"?note:null,visible:state==="shared"}:null);
 case "submit_link_share":if(signed&&input.p_consent===true&&input.p_project_tag==="SampleProject"&&input.p_religion_tag==="Judaism"){state="shared";revision++;return send(id);}return send(null);
 case "withdraw_link_share":if(signed&&input.p_id===id&&input.p_revision===revision){state="withdrawn";revision++;visible=false;return send(true);}return send(false);
 case "my_link_shares":return send(signed&&state!=="none"?[{...note,state,revision,visible:state==="shared"}]:[]);
 default:return send([]);
 }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT||0),"127.0.0.1");await once(fixture,"listening");
try{
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SITE_URL:base,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 for(let i=0;i<100;i++){try{if((await fetch(base+"/login")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const path="/shared-works/"+id,r=await fetch(base+path,{headers:{"user-agent":"Discordbot/2.0"}}),html=await r.text();
 assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);assert.match(html,/name="robots" content="noindex, nofollow"/);assert.match(r.headers.get("x-robots-tag"),/noindex/);assert.equal(r.headers.get("referrer-policy"),"no-referrer");assert(html.includes("Selected commentary"));assert(html.includes("card.png"));assert(!html.includes("Hidden project"));
 const image=await fetch(base+path+"/card.png");assert.equal(image.status,200);assert.equal(image.headers.get("content-type"),"image/png");assert.match(image.headers.get("cache-control"),/no-store/);
 const robots=await (await fetch(base+"/robots.txt")).text();assert(!robots.split("\n").some(line=>line.startsWith("Disallow:")&&line.includes("/shared-works")));
 const sitemap=await (await fetch(base+"/sitemap-published-works.xml?page=1")).text();assert(sitemap.includes(indexedId));assert(!sitemap.includes(id)&&!sitemap.includes(articleId));assert(!sitemap.includes("/shared-works/"));
 // Warm the exact page/image and verify that withdrawal cannot serve either copy.
 assert.equal((await fetch(base+path)).status,200);assert.equal((await fetch(base+path+"/card.png")).status,200);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of (process.env.DRASHX_LINK_SHARE_AUTH_ONLY==="1"?[]:[320,390,768,1280])){
 const c=await browser.newContext({viewport:{width,height:844}}),page=await c.newPage();page.on("pageerror",e=>console.log("Browser error:",e.message));
 await page.goto(base+path);await page.getByRole("heading",{name:note.title}).waitFor();assert(await page.getByRole("region",{name:"Referenced public Scripture"}).isVisible());assert(await page.getByText(note.body,{exact:true}).isVisible());assert(!await page.getByText(article.body,{exact:true}).count());
 await page.waitForTimeout(500);await page.getByRole("button",{name:"Share commentary",exact:true}).click();await page.getByRole("dialog").waitFor({timeout:5000});try{await page.getByRole("dialog").locator("textarea").waitFor({timeout:5000});}catch(e){console.log("Share dialog",await page.getByRole("dialog").innerText(),"API",await (await page.request.get(base+"/api/shared-works/"+id+"/share")).text());throw e;}assert.match(await page.getByRole("dialog").locator("textarea").inputValue(),/#Judaism #drashx #SampleProject/);
 await page.getByRole("button",{name:"Close share options"}).click();await page.goto(base+"/shared-works/"+articleId);await page.getByRole("heading",{name:article.title}).waitFor();assert.equal(await page.getByRole("region",{name:"Referenced public Scripture"}).count(),0);assert(!await page.getByText(note.body,{exact:true}).count());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.close();console.log("PASS viewport",width);
 }
 const c=await browser.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);const page=await c.newPage();
 await page.goto(base+"/projects/hidden-fixture/link-share/commentary/1");await page.getByRole("heading",{name:"Share commentary"}).waitFor();await page.getByLabel("Project hashtag (optional)").fill("SampleProject");await page.getByLabel("Religion hashtag (optional)").fill("Judaism");await page.getByLabel(/I have the right/).check();await page.getByRole("button",{name:"Create share link"}).click();await page.getByText("Share updated.",{exact:true}).waitFor();await page.getByRole("link",{name:"View shared copy"}).waitFor();console.log("PASS consent and link creation");
 await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);await page.goto(base+"/profile/shares");try{await page.getByRole("heading",{name:"My share links"}).waitFor({timeout:7000});}catch(e){console.log("Profile share page",page.url(),(await page.locator("body").innerText()).slice(0,2000));throw e;}await page.getByRole("button",{name:"Withdraw link"}).click();await page.getByText("Link withdrawn.",{exact:true}).waitFor();assert.equal((await fetch(base+path+"/card.png")).status,404);assert.equal((await fetch(base+"/api/shared-works/"+id+"/share")).status,404);const withdrawn=await fetch(base+path,{headers:{"user-agent":"Discordbot/2.0"}});const withdrawnHtml=await withdrawn.text();assert(!withdrawnHtml.includes(note.body)&&!withdrawnHtml.includes(note.title));assert.match(withdrawn.headers.get("cache-control"),/no-store/);
 console.log("Individual link-only public verse/article views, 4 widths, OG image, consent, sharing, withdrawal, no-store and exclusion PASS");
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
