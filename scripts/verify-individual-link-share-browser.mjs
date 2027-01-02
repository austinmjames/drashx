import assert from "node:assert/strict";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import sharp from "sharp";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const indexedId="72dddddd-dddd-4ddd-addd-dddddddddddd";
const id="72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",articleId="72bbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb",owner="72cccccc-cccc-4ccc-cccc-cccccccccccc";
const author="72eeeeee-eeee-4eee-aeee-eeeeeeeeeeee",viewer="72ffffff-ffff-4fff-afff-ffffffffffff";
const user={id:owner,email:"link-test@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const session=(who=owner)=>{const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:who,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:{...user,id:who}});};
const port=Number(process.env.DRASHX_TEST_PORT||4398),base="http://127.0.0.1:"+port;
const note={id,kind:"commentary",title:"Selected commentary",body:"Only the selected private-project note.",reference:"Genesis 1:1",footnotes:[{number:1,body:"Approved footnote"}],byline:null,book_slug:"genesis",chapter_number:1,shared_at:"2026-12-22T17:00:00Z",project_tag:"SampleProject",religion_tag:"Judaism"};
const article={...note,id:articleId,kind:"article",title:"Selected article",body:"Only the selected article.",reference:"Project article",project:{public_id:articleId,title:"ספר Public project"},footnotes:[],book_slug:null,chapter_number:null};
let publicName=true,discoverableName=true,effectivePublicName=true,submitted=null,indexedVisible=true,visible=true,state="none",revision=0,browser,next,sourceAuthor=owner,enabled=true,retainSnapshot=false,rejectWithdraw=false,withdrawCalls=0;
const protocolCalls=[];let legacyOnly=false,articleProjectVisible=true;
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let raw="";for await(const part of req)raw+=part;let input={};if(raw)try{input=JSON.parse(raw);}catch{}
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 let who;try{who=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const signed=[owner,author,viewer].includes(who);
 switch(name){
 case "read_link_share": return send(visible?(input.p_id===id?note:input.p_id===articleId?(articleProjectVisible?article:{...article,project:null}):null):null);
 case "read_published_work":return send(indexedVisible&&input.p_public_id===indexedId?{...article,id:indexedId,title:"Indexed published article",project_public_id:articleId,published_at:"2026-12-22T17:00:00Z"}:null);
 case "public_work_sitemap_count":return send(1);
 case "public_work_sitemap":return send([{id:indexedId,published_at:"2026-12-22T17:00:00Z"}]);
 case "user":return signed?send({...user,id:who}):send({message:"No user"},401);
 case "profiles":return send(signed?[{id:who,full_name:"Test user",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
 case "projects":return send(signed?[{id:10,slug:"hidden-fixture",title:"Hidden project",owner_id:owner}]:[]);
 case "project_members":return send(signed?[{project_id:10,user_id:who,role:who===owner?"owner":who===author?"editor":"viewer"}]:[]);
 case "my_link_share":return send(signed&&(who===owner||who===sourceAuthor)?{enabled,can_author:who===sourceAuthor,can_owner:who===owner,source_changed:false,revision,state,id:state==="none"?null:id,source_hash:"a".repeat(64),source:note,snapshot:state==="shared"||state==="pending"||state==="withdrawn"&&retainSnapshot?note:null,visible:state==="shared"&&visible}:null);
 // A public name and the project's religion are suggested. The project itself is private, so its name must not be.
 case "public_profile_drafts":return send(signed?[{user_id:who,public_name:"Fixture Author",published:publicName,handle:"fixture-author",search_discoverable:discoverableName}]:[]);
 case "read_public_profile":return send(effectivePublicName&&publicName&&input.p_handle==="fixture-author"?{handle:"fixture-author",public_name:"Fixture Author"}:null);
 case "project_browse_traditions":return send(signed?[{tradition:"judaism"}]:[]);
 // The project is public for the article only; the commentary comes from a hidden one.
 case "submit_link_share":
 case "submit_link_share_with_project":
  protocolCalls.push(name);if(legacyOnly&&name==="submit_link_share_with_project")return send({code:"PGRST202",message:"Missing function"},404);
  submitted=input;if(signed&&input.p_consent===true&&input.p_project_tag==="SampleProject"&&input.p_religion_tag==="Judaism"&&input.p_revision===revision){state=who===owner?"shared":"pending";visible=who===owner;revision++;return send(id);}return send(null);
 case "approve_link_share":
 case "approve_link_share_with_project":
  protocolCalls.push(name);if(legacyOnly&&name==="approve_link_share_with_project")return send({code:"PGRST202",message:"Missing function"},404);
  if(signed&&who===owner&&state==="pending"&&input.p_consent===true&&input.p_id===id&&input.p_revision===revision){state="shared";revision++;visible=true;return send(true);}return send(false);
 case "withdraw_link_share":withdrawCalls++;if(!rejectWithdraw&&signed&&(who===owner||who===sourceAuthor)&&input.p_id===id&&input.p_revision===revision){state="withdrawn";revision++;visible=false;return send(true);}return send(false);
 case "my_link_shares":return send(signed&&who===sourceAuthor&&state!=="none"?[{...note,state,revision,visible:state==="shared"&&visible}]:[]);
 case "project_link_shares":return send(signed&&who===owner&&state!=="none"?[{...note,state,revision,visible:state==="shared"&&visible,source_id:1}]:[]);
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
 // Exercise the real card routes for both visibility classes, then warm and
 // withdraw each exact ID. A link-only ID must not resolve as an indexed card,
 // and an indexed ID must not resolve via the independent link-share RPC.
 const card=async(route,publicId,status=200)=>{
  const response=await fetch(base+route+publicId+"/card.png",{headers:{"user-agent":"Discordbot/2.0"}});
  assert.equal(response.status,status);assert.match(response.headers.get("cache-control"),/no-store/);
  assert.match(response.headers.get("x-robots-tag"),/noindex/);assert.equal(response.headers.get("referrer-policy"),"no-referrer");
  const data=Buffer.from(await response.arrayBuffer());
  if(status===200){assert.equal(response.headers.get("content-type"),"image/png");const m=await sharp(data).metadata();assert.equal(m.width,1200);assert.equal(m.height,630);}
  else assert.equal(data.length,0,"unavailable cards disclose no snapshot");
  return data;
 };
 const published="/published-works/",shared="/shared-works/";
 const sharedCard=await card(shared,id),sharedArticleCard=await card(shared,articleId),publicCard=await card(published,indexedId);
 assert.notDeepEqual(sharedCard,sharedArticleCard);assert.notDeepEqual(publicCard,sharedArticleCard);
 await card(published,id,404);await card(shared,indexedId,404);
 await card(shared,"not-a-public-id",404);await card(published,"not-a-public-id",404);
 visible=false;indexedVisible=false;
 await card(shared,id,404);await card(shared,articleId,404);await card(published,indexedId,404);
 const gone=await fetch(base+published+indexedId,{headers:{"user-agent":"Discordbot/2.0"}});
 const goneHtml=await gone.text();assert(!goneHtml.includes("Indexed published article")&&!goneHtml.includes(article.body));assert.match(gone.headers.get("cache-control"),/no-store/);
 visible=true;indexedVisible=true;
 console.log("Both actual OG routes: approved commentary/article PNGs, cross-lane/unknown denial, withdrawal, no-store and no indexed metadata leak PASS");
 const robots=await (await fetch(base+"/robots.txt")).text();assert(!robots.split("\n").some(line=>line.startsWith("Disallow:")&&line.includes("/shared-works")));
 const sitemap=await (await fetch(base+"/sitemap-published-works.xml?page=1")).text();assert(sitemap.includes(indexedId));assert(!sitemap.includes(id)&&!sitemap.includes(articleId));assert(!sitemap.includes("/shared-works/"));
 // Warm the exact page/image and verify that withdrawal cannot serve either copy.
 assert.equal((await fetch(base+path)).status,200);assert.equal((await fetch(base+path+"/card.png")).status,200);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of (process.env.DRASHX_LINK_SHARE_AUTH_ONLY==="1"?[]:[320,390,768,1280])){
 const c=await browser.newContext({viewport:{width,height:844}}),page=await c.newPage();
 await c.addInitScript(width=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async v=>{if(window.fixtureClipboardBlocked)throw new DOMException("Denied","NotAllowedError");window.fixtureClipboard=v;},write:width===320?undefined:async items=>{
    if(window.fixtureCardBlocked)throw new DOMException("Denied","NotAllowedError");
    const [item]=items;const types=[...item.types];const png=await item.getType("image/png"),plain=await item.getType("text/plain");
    const html=types.includes("text/html")?await (await item.getType("text/html")).text():null;
    const bytes=Array.from(new Uint8Array(await png.arrayBuffer()));
    window.fixtureCard={types,bytes,plain:await plain.text(),html};window.fixtureCardWrites=(window.fixtureCardWrites||0)+1;
   }}});Object.defineProperty(navigator,"share",{configurable:true,value:width<768?undefined:async v=>{window.fixtureShare=v;if(width===768)throw new DOMException("Not supported","NotAllowedError");if(width===1280&&!window.fixtureShareCancelled){window.fixtureShareCancelled=true;throw new DOMException("Cancelled","AbortError");}}});},width);
 page.on("pageerror",e=>console.log("Browser error:",e.message));
 await page.goto(base+path);await page.getByRole("heading",{name:note.title}).waitFor();assert(await page.getByRole("region",{name:"Referenced public Scripture"}).isVisible());assert(await page.getByText(note.body,{exact:true}).isVisible());assert(!await page.getByText(article.body,{exact:true}).count());
 const noteCta=page.getByRole("link",{name:"Start a note for free",exact:true});await noteCta.waitFor();const noteSignup=new URL(await noteCta.getAttribute("href"),base);assert.equal(noteSignup.pathname,"/register");assert.equal(noteSignup.searchParams.get("returnTo"),"/read/genesis/1?v=1&openCommentary=1#verse-number-1");
 await page.waitForTimeout(500);await page.getByRole("button",{name:"Share commentary",exact:true}).click();await page.getByRole("dialog").waitFor({timeout:5000});try{await page.getByRole("dialog").locator("textarea").waitFor({timeout:5000});}catch(e){console.log("Share dialog",await page.getByRole("dialog").innerText(),"API",await (await page.request.get(base+"/api/shared-works/"+id+"/share")).text());throw e;}assert.match(await page.getByRole("dialog").locator("textarea").inputValue(),/#Judaism #SampleProject #drashx/);
 const verseSelect=page.getByRole("combobox",{name:/Include verse text/});await verseSelect.selectOption("english");assert.match(await page.getByRole("dialog").locator("textarea").inputValue(),/A deeper look at Genesis 1:1/);assert.match(await page.getByRole("dialog").locator("textarea").inputValue(),/In the beginning/);await verseSelect.selectOption("original");const approvedVerse=(await (await page.request.get(base+"/api/shared-works/"+id+"/share")).json()).verseText;assert(approvedVerse.original);assert((await page.getByRole("dialog").locator("textarea").inputValue()).includes(approvedVerse.original));await verseSelect.selectOption("none");assert.match(await page.getByRole("dialog").locator("textarea").inputValue(),/Read more on DrashX/);
 const popup=page.getByRole("dialog",{name:"Share commentary by link",exact:true}),native=popup.getByRole("button",{name:"Share",exact:true}),copy=popup.getByRole("button",{name:"Copy share text",exact:true});
 assert.equal(await native.count(),width<768?0:1);
 if(width===768){await native.click();await popup.getByText(/Use Copy share text/).waitFor();assert.equal(await native.count(),0);}
 if(width===1280){await native.click();await page.waitForFunction(()=>window.fixtureShareCancelled===true);assert(await popup.isVisible(),"native cancellation retains options");await native.click();await popup.waitFor({state:"hidden"});assert.equal(await page.evaluate(()=>window.fixtureShare.url),base+path);await page.getByRole("button",{name:"Share commentary",exact:true}).click();await copy.waitFor();}
 if(width===320){await page.evaluate(()=>window.fixtureClipboardBlocked=true);await copy.click();await popup.getByText("Copy the selected text, then copy the link separately.",{exact:true}).waitFor();assert(await popup.locator("textarea").evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length));await page.evaluate(()=>window.fixtureClipboardBlocked=false);}
 {const draft=popup.locator("textarea").first(),box=popup.getByRole("group",{name:"Hashtags"}),add=box.getByRole("textbox",{name:"Hashtags"});
  await box.getByRole("button",{name:"Remove hashtag SampleProject"}).click();assert.match(await draft.inputValue(),/#Judaism #drashx$/);
  await add.fill("Sample Project");await add.press("Enter");assert.match(await draft.inputValue(),/#Judaism #SampleProject #drashx$/);}
 await copy.click();await popup.getByText("Share text copied.",{exact:true}).waitFor();assert.match(await page.evaluate(()=>window.fixtureClipboard),/#Judaism #SampleProject #drashx/);assert((await page.evaluate(()=>window.fixtureClipboard)).endsWith(base+path));
 await popup.getByRole("button",{name:"Copy link",exact:true}).click();assert.equal(await page.evaluate(()=>window.fixtureClipboard),base+path);
 const cardCopy=popup.getByRole("button",{name:"Copy image + link",exact:true}),downloadCard=popup.getByRole("button",{name:"Download card",exact:true});
 assert(await cardCopy.isVisible()&&await downloadCard.isVisible());
 assert(await cardCopy.evaluate(el=>el.getBoundingClientRect().height>=44));
 assert(await downloadCard.evaluate(el=>el.getBoundingClientRect().height>=44));
 assert(await popup.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 if(process.env.DRASHX_SHARE_SHOTS)await page.screenshot({path:process.env.DRASHX_SHARE_SHOTS+"/share-"+width+".png"});
 const beforeCopy=await page.evaluate(()=>window.fixtureCardWrites||0);
 if(width===320){
  await cardCopy.click();await popup.getByText("Image copying is not supported here. Use Download card and Copy link instead.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureCardWrites||0),beforeCopy);
 }else{
  await popup.locator("textarea").fill("Private edited post should never enter the approved card");
  await cardCopy.click();await popup.getByText(/Image and clean link copied/).waitFor();
  const copied=await page.evaluate(()=>window.fixtureCard);assert.equal(copied.plain,base+path);
  assert(copied.types.includes("image/png")&&copied.types.includes("text/plain"));
  const meta=await sharp(Buffer.from(copied.bytes)).metadata();assert.equal(meta.width,1200);assert.equal(meta.height,630);
  assert.deepEqual(Buffer.from(copied.bytes),sharedCard);
  if(copied.html){assert(copied.html.includes('href="'+base+path+'"')&&copied.html.includes("data:image/png;base64,")&&!copied.html.includes("Private edited post")&&!copied.html.includes("<iframe"));}
  assert.equal(await page.evaluate(()=>window.fixtureCardWrites),beforeCopy+1);
 }
 if(width===390){
  await page.evaluate(()=>window.fixtureCardBlocked=true);
  await cardCopy.click();await popup.getByText("Image copying is unavailable. Use Download card and Copy link instead.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureCardWrites),beforeCopy+1);
  await page.evaluate(()=>window.fixtureCardBlocked=false);
  const [dl]=await Promise.all([page.waitForEvent("download"),downloadCard.click()]);assert.equal(dl.suggestedFilename(),"drashx-share-card.png");
  const file=await dl.path();assert.deepEqual(await (await import("node:fs/promises")).readFile(file),sharedCard);
  visible=false;await downloadCard.click();await popup.getByText("This shared copy is no longer available.",{exact:true}).waitFor();assert.equal(await downloadCard.count(),0);visible=true;
 }
 if(width===768){
  await page.route(base+path+"/card.png",route=>route.fulfill({status:200,contentType:"text/html",body:"unexpected page"}));
  await cardCopy.click();await popup.getByText("The approved image could not be loaded. Try again.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureCardWrites),beforeCopy+1);await page.unroute(base+path+"/card.png");
 }
 if(width===1280){
  const copiedCount=await page.evaluate(()=>window.fixtureCardWrites);
  visible=false;await cardCopy.click();await popup.getByText("This shared copy is no longer available.",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>window.fixtureCardWrites),copiedCount);assert.equal(await cardCopy.count(),0);assert.equal(await downloadCard.count(),0);visible=true;
 }

 await page.getByRole("button",{name:"Close share options"}).click();await popup.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Share commentary");
 if(width===1280){visible=false;await page.getByRole("button",{name:"Share commentary",exact:true}).click();await popup.getByText("This shared copy is no longer available.",{exact:true}).waitFor();assert.equal(await native.count(),0);assert.equal(await copy.count(),0);await page.getByRole("button",{name:"Close share options"}).click();visible=true;}
 await page.goto(base+"/shared-works/"+articleId);await page.getByRole("heading",{name:article.title}).waitFor();{const from=page.getByRole("link",{name:article.project.title});assert.equal(await from.getAttribute("href"),"/published-projects/"+articleId);assert(await from.evaluate(el=>el.getBoundingClientRect().height>=44));if(process.env.DRASHX_SHARE_SHOTS&&width===390)await page.screenshot({path:process.env.DRASHX_SHARE_SHOTS+"/project-390.png"});}assert.equal(await page.getByRole("region",{name:"Referenced public Scripture"}).count(),0);assert.equal(await page.getByRole("link",{name:"Start a note for free",exact:true}).count(),0);assert(!await page.getByText(note.body,{exact:true}).count());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(width===1280){articleProjectVisible=false;await page.reload();await page.getByRole("heading",{name:article.title}).waitFor();assert.equal(await page.getByRole("link",{name:article.project.title}).count(),0,"hidden public project no longer named");articleProjectVisible=true;}
 if(width===1280){await page.goto(base+"/published-works/"+indexedId);await page.getByRole("heading",{name:"Indexed published article"}).waitFor();await page.getByRole("button",{name:"Share article",exact:true}).click();const publicDialog=page.getByRole("dialog",{name:"Share public article",exact:true});await publicDialog.getByLabel("Public link",{exact:true}).waitFor();assert.equal(await publicDialog.getByLabel("Public link",{exact:true}).inputValue(),base+"/published-works/"+indexedId);await publicDialog.getByRole("button",{name:"Copy link",exact:true}).click();await publicDialog.getByText("Public link copied.",{exact:true}).waitFor();
 const indexedCopy=publicDialog.getByRole("button",{name:"Copy image + link",exact:true});
 await indexedCopy.click();await publicDialog.getByText(/Image and clean link copied/).waitFor();
 const card=await page.evaluate(()=>window.fixtureCard);assert.equal(card.plain,base+"/published-works/"+indexedId);assert.deepEqual(Buffer.from(card.bytes),publicCard);
 const writes=await page.evaluate(()=>window.fixtureCardWrites);indexedVisible=false;await indexedCopy.click();await publicDialog.getByText("This public copy is no longer available.",{exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.fixtureCardWrites),writes);assert.equal(await indexedCopy.count(),0);indexedVisible=true;
 await publicDialog.getByRole("button",{name:"Close share options"}).click();}
 await c.close();console.log("PASS viewport",width);
 }
 if(process.env.DRASHX_NATIVE_CARD_CLIPBOARD==="1"){
  const c=await browser.newContext({viewport:{width:1280,height:844}});
  await c.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});
  const page=await c.newPage();await page.goto(base+path);
  await page.getByRole("heading",{name:note.title}).waitFor();
  await page.getByRole("button",{name:"Share commentary",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Share commentary by link",exact:true});
  await dialog.getByRole("button",{name:"Copy image + link",exact:true}).click();
  await dialog.getByText(/Image and clean link copied/).waitFor({timeout:15000});
  const native=await page.evaluate(async()=>{
    const [item]=await navigator.clipboard.read();
    return {types:item.types,plain:await (await item.getType("text/plain")).text(),png:Array.from(new Uint8Array(await (await item.getType("image/png")).arrayBuffer())),html:item.types.includes("text/html")?await (await item.getType("text/html")).text():null};
  });
  assert.equal(native.plain,base+path);
  const meta=await sharp(Buffer.from(native.png)).metadata();assert.equal(meta.width,1200);assert.equal(meta.height,630);
  assert(native.html&&native.html.includes(base+path)&&native.html.includes("DrashX")&&native.html.includes("data:image/png;base64,"));
  await c.close();console.log("Actual Chromium clipboard: approved PNG, clean link, rich format where exposed PASS");
 }
 if(process.argv.includes("--state-actions")){
 for(const width of [320,390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:844},colorScheme:width===390?"dark":"light"});await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);const page=await c.newPage();page.setDefaultTimeout(20000);
  const detail=base+"/projects/hidden-fixture/link-share/commentary/1";
  const btn=name=>page.getByRole("button",{name,exact:true});
  sourceAuthor=owner;state="shared";visible=true;revision=2;enabled=true;retainSnapshot=true;rejectWithdraw=true;withdrawCalls=0;
  await page.goto(detail);await btn("Withdraw link").waitFor();assert.equal(await page.getByRole("link",{name:"Back to project share links",exact:true}).getAttribute("href"),"/projects/hidden-fixture/link-share");await page.getByRole("link",{name:"View shared copy"}).waitFor();
  await btn("Withdraw link").click();await page.getByText("The share was not changed. Check the latest version and try again.").waitFor();assert.equal(revision,2);assert.equal(withdrawCalls,1);
  rejectWithdraw=false;await btn("Withdraw link").click();await page.getByText("Status: Withdrawn",{exact:true}).waitFor();assert.equal(withdrawCalls,2);assert.equal(revision,3);assert.equal(await btn("Withdraw link").count(),0);assert.equal(await btn("Cancel share request").count(),0);assert.equal(await page.getByRole("heading",{name:"Reviewed copy",exact:true}).count(),0);assert.equal(await page.getByRole("link",{name:"View shared copy"}).count(),0);assert.equal(await page.getByRole("button",{name:"Share commentary",exact:true}).count(),0);
  await page.reload();await page.getByText("Status: Withdrawn",{exact:true}).waitFor();assert.equal(withdrawCalls,2);assert.equal(await btn("Withdraw link").count(),0);
  assert(await btn("Create share link").isVisible());assert.equal(await page.getByLabel(/I have the right/).isChecked(),false);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  state="pending";visible=false;revision=4;sourceAuthor=author;await page.goto(detail);await btn("Cancel share request").waitFor();assert(await btn("Approve link").isVisible());assert.equal(await btn("Create share link").count(),0);
  // The rendered consent version selects the correct RPC. Old cached form data cannot confer new consent.
  for(const kind of ["new","legacy","fallback"]){
   state="pending";visible=false;revision=4;sourceAuthor=author;legacyOnly=kind==="fallback";
   await page.goto(detail);await btn("Approve link").waitFor();
   const consent=page.getByLabel(/I approve this exact copy/);await consent.check();await page.waitForTimeout(200);
   if(kind==="legacy")await page.locator('input[name="projectNameConsent"]').evaluate(el=>el.remove());
   const at=protocolCalls.length;await btn("Approve link").click();await page.getByText("Status: Shared by link",{exact:true}).waitFor();
   assert.deepEqual(protocolCalls.slice(at),kind==="new"?["approve_link_share_with_project"]:kind==="legacy"?["approve_link_share"]:["approve_link_share_with_project","approve_link_share"]);
  }
  legacyOnly=false;state="pending";visible=false;revision=4;sourceAuthor=author;await page.goto(detail);await btn("Cancel share request").waitFor();

  await c.addCookies([{name:"sb-127-auth-token",value:session(author),url:base}]);await page.goto(detail);await btn("Cancel share request").waitFor();assert.equal(await btn("Approve link").count(),0);assert.equal(await page.getByRole("link",{name:"Back to my share links",exact:true}).getAttribute("href"),"/profile/shares");
  await btn("Cancel share request").click();await page.getByText("Status: Withdrawn",{exact:true}).waitFor();assert.equal(withdrawCalls,3);assert.equal(await btn("Cancel share request").count(),0);
  state="shared";visible=false;enabled=false;revision=6;await page.goto(detail);await btn("Withdraw link").waitFor();assert.equal(await page.getByRole("link",{name:"View shared copy"}).count(),0);assert.equal(await btn("Request owner approval").count(),0);
  await c.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await page.goto(detail);await page.waitForFunction(()=>!document.querySelector('button[aria-label="Share commentary"]')&&!document.body.innerText.includes("Only the selected private-project note.")&&document.body.innerText.toLowerCase().includes("not found"));assert.equal(await btn("Withdraw link").count(),0);
  await c.close();console.log("PASS share management state, owner/author/viewer, retained withdrawal, failure/retry",width);
 }
 }else{
 const c=await browser.newContext({viewport:{width:390,height:844}});await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);const page=await c.newPage();
 await page.goto(base+"/projects/hidden-fixture/link-share/commentary/1");await page.getByRole("heading",{name:"Share commentary"}).waitFor();
 const author=page.getByLabel("Author name (optional)"),tags=page.getByRole("group",{name:"Hashtags"}),field=tags.getByRole("textbox",{name:"Hashtags"});
 assert.equal(await author.inputValue(),"Fixture Author");assert.equal(await tags.getByRole("button").count(),1,"only the religion is suggested for a private project");
 publicName=false;await page.reload();await author.waitFor();assert.equal(await author.inputValue(),"","a private profile's name is never suggested");
 publicName=true;discoverableName=false;await page.reload();await author.waitFor();assert.equal(await author.inputValue(),"","an unlisted profile's name is never suggested");
 discoverableName=true;effectivePublicName=false;await page.reload();await author.waitFor();assert.equal(await author.inputValue(),"","a published draft without an effective public projection is never suggested");
 effectivePublicName=true;await page.reload();await author.waitFor();await page.waitForTimeout(600);
 await tags.getByRole("button",{name:"Remove hashtag Judaism"}).click();assert.equal(await tags.getByRole("button").count(),0);assert(await field.evaluate(el=>el===document.activeElement));
 await field.fill("Judaism");await field.press("Enter");await field.fill("Sample Project,");await tags.getByRole("button",{name:"Remove hashtag SampleProject"}).waitFor();assert.equal(await field.inputValue(),"");
 assert(await tags.getByRole("button").evaluateAll(all=>all.every(el=>el.getBoundingClientRect().height>=44)));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 if(process.env.DRASHX_SHARE_SHOTS)await tags.locator("xpath=ancestor::section").screenshot({path:process.env.DRASHX_SHARE_SHOTS+"/form-390.png"});
 await page.getByLabel(/I have the right/).check();await page.getByRole("button",{name:"Create share link"}).click();await page.getByRole("status").filter({hasText:"Share updated."}).waitFor();await page.getByRole("link",{name:"View shared copy"}).waitFor();assert.equal(submitted.p_byline,"Fixture Author");console.log("PASS consent and link creation");
 assert.equal(protocolCalls.at(-1),"submit_link_share_with_project");
 for(const kind of ["legacy","fallback"]){
  state="none";visible=false;revision=0;sourceAuthor=owner;legacyOnly=kind==="fallback";
  await page.goto(base+"/projects/hidden-fixture/link-share/commentary/1");await page.getByRole("heading",{name:"Share commentary"}).waitFor();
  await field.fill("Sample Project");await field.press("Enter");
  await page.getByLabel(/I have the right/).check();await page.waitForTimeout(200);
  if(kind==="legacy")await page.locator('input[name="projectNameConsent"]').evaluate(el=>el.remove());
  const at=protocolCalls.length;await page.getByRole("button",{name:"Create share link"}).click();await page.getByRole("status").filter({hasText:"Share updated."}).waitFor();
  assert.deepEqual(protocolCalls.slice(at),kind==="legacy"?["submit_link_share"]:["submit_link_share_with_project","submit_link_share"]);
 }
 legacyOnly=false;console.log("PASS new/older cached form and missing migration submit consent protocol");

 await c.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);await page.goto(base+"/profile/shares");try{await page.getByRole("heading",{name:"My share links"}).waitFor({timeout:7000});}catch(e){console.log("Profile share page",page.url(),(await page.locator("body").innerText()).slice(0,2000));throw e;}await page.getByRole("button",{name:"Withdraw link"}).click();await page.getByRole("status").filter({hasText:"Link withdrawn."}).waitFor();assert.equal((await fetch(base+path+"/card.png")).status,404);assert.equal((await fetch(base+"/api/shared-works/"+id+"/share")).status,404);const withdrawn=await fetch(base+path,{headers:{"user-agent":"Discordbot/2.0"}});const withdrawnHtml=await withdrawn.text();assert(!withdrawnHtml.includes(note.body)&&!withdrawnHtml.includes(note.title));assert.match(withdrawn.headers.get("cache-control"),/no-store/);
 console.log("Individual link-only public verse/article views, 4 widths, OG image, consent, sharing, withdrawal, no-store and exclusion PASS");
 }
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
