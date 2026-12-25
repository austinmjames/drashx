// Local-only browser fixture; no hosted credentials or network. Run after optimized build.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const owner="41500000-0000-4000-8000-000000000001",viewer="41500000-0000-4000-8000-000000000002",publicId="41500000-0000-4000-8000-000000000003";
const makeUser=id=>({id,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});}
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const project={id:10,slug:"icon-fixture",title:"Icon fixture",description:"Fixture project",owner_id:owner,created_at:"2026-01-01T00:00:00Z",updated_at:"2026-01-02T00:00:00Z"};
const initial={project_id:10,shape:"folder",fill:"gold",symbol:"letter",ink:"navy",letter:"ש",icon_config:null};
let badge={...initial},enabled=true,writes=0,approved=null;
const api=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost");let id;
 try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const signed=id===owner||id===viewer;
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{let raw="";for await(const c of req)raw+=c;return JSON.parse(raw||"{}");};
 switch(path.pathname.split("/").at(-1)){
 case "user":return signed?send(makeUser(id)):send({message:"Not signed in"},401);
 case "profiles":return send(signed?[{id,full_name:"Fixture Author",details_prompted_at:"2026-01-01"}]:[]);
 case "legal_documents":return send(legal);
 case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
 case "my_username_status":return send(signed?{handle:"fixture-author",has_claimed:true}:null);
 case "project_members":return send(signed?[{project_id:10,user_id:id,role:id===owner?"owner":"viewer",access_level:id===owner?"admin":"read_only",permissions:[] }]:[]);
 case "projects":return send(signed&&(!path.searchParams.has("owner_id")||id===owner)?[project]:[]);
 case "project_icon_builder_available":return send(signed&&enabled);
 case "project_badges":
  if(req.method==="POST"){if(id!==owner||!enabled)return send({message:"not allowed"},403);const incoming=await body();badge=Array.isArray(incoming)?incoming[0]:incoming;writes++;return send([{project_id:10}]);}
  if(req.method==="DELETE"){if(id!==owner)return send({message:"not allowed"},403);badge=null;writes++;return send([]);}
  return send(signed&&badge?[badge]:[]);
 case "read_published_project":return send(approved?{public_id:publicId,title:project.title,about:project.description,badge:approved,start_date:"2026-01-01",collaborator_count:1,progress:null,show_public_works:false}:null);
 case "my_project_publication":return send(null);
 case "project_progress":return send(null);
 default:return send([]);
 }
});
api.listen(0,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4701),base="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/login")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280]){
  badge={...initial};enabled=true;
  const c=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,colorScheme:width===390||width===1280?"dark":"light"});
  await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  if(process.argv.includes("--sepia"))await c.addInitScript(()=>{if(!localStorage.getItem("drashx-reader-prefs"))localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"sepia"}));});
  const page=await c.newPage();page.setDefaultTimeout(20000);const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base+"/projects/icon-fixture");await page.getByRole("button",{name:"Edit project icon"}).click();
  const dialog=page.getByRole("dialog",{name:"Project icon"});await dialog.getByRole("img",{name:"Icon fixture icon preview"}).waitFor();
  if(process.argv.includes("--sepia")){assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");assert.equal(await dialog.evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(240, 232, 219)");const scenery=dialog.locator("[data-project-icon-preview-backdrop=neutral]");assert(await scenery.evaluate(node=>{const css=getComputedStyle(node);const parent=node.closest(".sticky");return css.backgroundColor===getComputedStyle(parent).backgroundColor&&css.backgroundImage==="none";}),"neutral preview matches theme without a gradient");}
  const artwork=dialog.getByRole("img",{name:"Icon fixture icon preview"});const originalArtwork=await artwork.innerHTML();assert(!originalArtwork.includes("-sheen")&&!originalArtwork.includes("-bevel"));assert.equal(await artwork.evaluate(e=>getComputedStyle(e).filter),"none");assert.equal(await dialog.getByRole("group",{name:"Preview background options"}).count(),0);
  const presets=dialog.getByRole("listbox",{name:"Quick presets"});
  const firstPreset=presets.getByRole("option").first();
  const wasSelected=await firstPreset.getAttribute("aria-selected")==="true";
  if(!wasSelected)await firstPreset.click();
  const tick=firstPreset.locator("[data-project-icon-selected-check]");
  await tick.waitFor();
  const contrast=await tick.evaluate(e=>{
    const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(n=>Number(n)/255);
    const lum=c=>rgb(c).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[0.2126,0.7152,0.0722][i],0);
    const bg=lum(getComputedStyle(e).backgroundColor),fg=lum(getComputedStyle(e.querySelector("path")).stroke);
    return (Math.max(bg,fg)+0.05)/(Math.min(bg,fg)+0.05);
  });
  assert(contrast>=3,"selected preset checkmark contrast: "+contrast);
  console.log("PASS",width,"selected checkmark contrast",contrast.toFixed(2));
  if(!wasSelected)await dialog.getByRole("button",{name:"Undo",exact:true}).click();
  assert.equal(await artwork.innerHTML(),originalArtwork);
  const more=dialog.getByRole("button",{name:"More options",exact:true});await more.click();await dialog.getByRole("menuitem",{name:"Preview background",exact:true}).click();await dialog.getByRole("menuitemradio",{name:"Coffee Shop scene",exact:true}).click();assert.equal(await artwork.innerHTML(),originalArtwork);assert.equal(await dialog.getByRole("group",{name:"Preview background options"}).count(),0);
  const tabs=dialog.getByRole("tablist",{name:"Icon builder categories"});
  await tabs.getByRole("tab",{name:"Color"}).click();
  const track=dialog.getByRole("listbox",{name:"Background palettes and fills"});
  const previousArrow=dialog.getByRole("button",{name:"Previous Background palettes and fills options"});
  const nextArrow=dialog.getByRole("button",{name:"Next Background palettes and fills options"});
  await nextArrow.waitFor();assert.equal(await previousArrow.count(),0);assert.equal(await track.locator("..").locator('[data-carousel-fade="previous"]').count(),0);
  await track.evaluate(e=>{e.scrollLeft=e.scrollWidth;});
  await nextArrow.waitFor({state:"hidden"});assert.equal(await track.locator("..").locator('[data-carousel-fade="next"]').count(),0);await previousArrow.waitFor();
  await tabs.getByRole("tab",{name:"Logo"}).click();
  const scale=dialog.getByRole("slider",{name:"Logo scale"});assert.equal(await scale.getAttribute("min"),"0.7");assert.equal(await scale.getAttribute("max"),"1.25");
  await scale.press("End");const preview=dialog.getByRole("img",{name:"Icon fixture icon preview"});const atMaximum=await preview.innerHTML();await scale.press("ArrowRight");assert.equal(await scale.inputValue(),"1.25");assert.equal(await preview.innerHTML(),atMaximum);

  await dialog.evaluate(e=>e.scrollTop=e.scrollHeight);assert((await tabs.boundingBox()).y>=(await dialog.boundingBox()).y-1);
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const previous=writes;await dialog.getByRole("button",{name:"Randomize icon"}).click();await dialog.getByRole("button",{name:"Undo",exact:true}).click();await dialog.getByRole("button",{name:"Save",exact:true}).click();
  await dialog.waitFor({state:"hidden"});assert.equal(writes,previous+1);assert.equal(badge.icon_config.monogramText,"ש");assert.equal(badge.icon_config.emblemScale,1.25);
  await page.reload();await page.locator("[data-project-identity-badge] [data-rich-project-badge]").waitFor();
  await page.getByRole("button",{name:"Edit project icon"}).click();await dialog.getByRole("img",{name:"Icon fixture icon preview"}).waitFor();
  await dialog.getByRole("button",{name:"Close project icon editor"}).click();
  if(process.argv.includes("--sepia")){assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),"sepia");assert.deepEqual(errors,[]);}
  await c.close();console.log("PASS",width,process.argv.includes("--sepia")?"Sepia":"default","owner save and reopen");
 }
 const c=await browser.newContext(),page=await c.newPage();await c.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await page.goto(base+"/projects/icon-fixture");await page.locator("[data-project-identity-badge] [data-rich-project-badge]").waitFor();assert.equal(await page.getByRole("button",{name:"Edit project icon"}).count(),0);await c.close();
 const g=await browser.newContext(),gp=await g.newPage();approved={...badge};delete approved.project_id;await gp.goto(base+"/published-projects/"+publicId);await gp.locator("[aria-label='Public project header'] [data-rich-project-badge]").waitFor();
 const og=await gp.request.get(base+"/published-projects/"+publicId+"/card.png");assert(og.ok());assert.equal((await og.body()).subarray(0,8).toString("hex"),"89504e470d0a1a0a");await g.close();
 enabled=false;const l=await browser.newContext(),lp=await l.newPage();await l.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await lp.goto(base+"/projects/icon-fixture");await lp.getByRole("button",{name:"Edit project icon"}).click();await lp.getByRole("button",{name:"Save icon"}).waitFor();assert.equal(await lp.getByRole("tablist",{name:"Icon builder categories"}).count(),0);await l.close();
 console.log("PASS viewer read-only, approved public badge/OG and gate off legacy editor");
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}api.closeAllConnections();api.close();}
