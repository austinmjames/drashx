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
const initial={project_id:10,shape:"scroll",frame:"none",accent:"none",fill:"none",symbol:"letter",letter:"ש"};
let badge={...initial},enabled=true,writes=0,approved={shape:"scroll",frame:"none",accent:"none",fill:"none",symbol:"letter",letter:"ש"},publicationRevision=1,publicationWrites=0,iconWrites=0,rejectIcon=false;
/** From before the current maker: publishing hands it back exactly as it came. */
const oldBadge={shape:"folder",fill:"gold",symbol:"star",ink:"navy",letter:null};
const publishedTitle="Approved project title",publishedAbout="Approved project description";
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
 case "project_icons":
  if(req.method==="POST"){if(id!==owner||!enabled)return send({message:"not allowed"},403);const incoming=await body();badge=Array.isArray(incoming)?incoming[0]:incoming;writes++;return send([{project_id:10}]);}
  if(req.method==="DELETE"){if(id!==owner)return send({message:"not allowed"},403);badge=null;writes++;return send([]);}
  return send(signed&&badge?[badge]:[]);
 case "read_published_project":return send(approved?{public_id:publicId,title:publishedTitle,about:publishedAbout,badge:oldBadge,icon:approved,start_date:"2026-01-01",collaborator_count:1,progress:null,show_public_works:false}:null);
 case "my_project_publication":{if(id!==owner)return send(null);const current={...badge};delete current.project_id;return send({enabled:true,published:true,public_id:publicId,revision:publicationRevision,icon_refresh_ready:true,current_title:project.title,current_about:project.description,current_badge:oldBadge,published_badge:oldBadge,current_icon:current,current_start_date:"2026-01-01",current_collaborator_count:1,current_progress:{verses:1,commentary:2,articles:3},published_title:publishedTitle,published_about:publishedAbout,published_icon:approved,published_start_date:"2026-01-01",published_collaborator_count:1,published_progress:null,show_public_works:false});}
 case "set_my_project_public_icon":{if(id!==owner)return send(false);const input=await body();if(rejectIcon)return send(false);assert.equal(input.p_project,10);assert.equal(input.p_revision,publicationRevision);assert.deepEqual(input.p_previous,approved);approved=input.p_icon;publicationRevision++;iconWrites++;return send(true);}
 case "set_my_project_publication_details":{if(id!==owner)return send(false);const input=await body();assert.equal(input.p_revision,publicationRevision);assert.deepEqual(input.p_badge,oldBadge);const current={...badge};delete current.project_id;approved=current;publicationRevision++;publicationWrites++;return send(true);}
 case "project_progress":return send(null);
 default:return send([]);
 }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(api,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4770),base="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});

let browser;
try{
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/login")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]});
 for(const width of process.argv.includes("--navigation-details")?[]:[390,1280]){
 badge={...initial};approved={shape:"scroll",frame:"none",accent:"none",fill:"none",symbol:"letter",letter:"ש"};publicationRevision=1;writes=0;publicationWrites=0;iconWrites=0;rejectIcon=false;
 const c=await browser.newContext({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,serviceWorkers:"block"});await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await c.newPage();page.setDefaultTimeout(30000);
 await page.goto(base+"/projects/icon-fixture");await page.getByRole("button",{name:"Edit project icon"}).click();
 const dlg=page.getByRole("dialog",{name:"Project icon"});await dlg.getByRole("tab",{name:"Shape",exact:true}).click();await dlg.getByRole("radio",{name:"Shield",exact:true}).check({force:true});await dlg.getByRole("button",{name:"Save project icon",exact:true}).click();await dlg.waitFor({state:"hidden"});
 assert.equal(writes,1);assert.equal(publicationWrites,0);await page.getByRole("link",{name:/Update public icon/}).waitFor();await page.reload();await page.getByRole("link",{name:/Update public icon/}).waitFor();
 const g=await browser.newContext({viewport:{width,height:850},serviceWorkers:"block"}),gp=await g.newPage();await gp.goto(base+"/published-projects/"+publicId);await gp.getByRole("heading",{name:publishedTitle}).waitFor();await gp.getByText(publishedAbout,{exact:true}).waitFor();assert.equal(approved.shape,"scroll");assert.equal(await gp.getByRole("link",{name:/Update public icon/}).count(),0);
 await page.getByRole("link",{name:/Update public icon/}).click();const review=page.locator("[data-public-icon-review]");await review.waitFor();assert.equal(await review.locator("[data-project-badge]").count(),2,"the public icon beside the new one");assert.equal(await page.locator("#project-publication details").evaluate(e=>e.open),true,"opens for the review");
 rejectIcon=true;await review.getByRole("button",{name:"Publish icon only"}).click();await page.getByText("The public icon was not changed. Refresh and review it again.",{exact:true}).waitFor();assert.equal(iconWrites,0);assert.equal(publicationWrites,0);await gp.reload();assert.equal(approved.shape,"scroll");
 rejectIcon=false;await page.reload();await page.getByRole("button",{name:"Publish icon only"}).click();await page.getByText("Public project icon updated.",{exact:true}).waitFor();assert.equal(iconWrites,1);assert.equal(publicationWrites,0);
 await gp.reload();assert.equal(approved.shape,"shield");await gp.getByRole("heading",{name:publishedTitle}).waitFor();await gp.getByText(publishedAbout,{exact:true}).waitFor();assert.equal(await page.getByRole("link",{name:/Update public icon/}).count(),0);assert.equal(await page.locator("#project-publication details").evaluate(e=>e.open),false);
 await g.close();await c.close();console.log("PASS "+width+"px icon-only owner consent; rejection leaves approved snapshot intact; success preserves unrelated published title/about, and the section closes again.");
 }
 // Exercise the actual compact project menu, desktop rail, details editor,
 // list and published header using the same saved recipe; no hosted data.
 if(process.argv.includes("--navigation-details")){
  const cases=[
   {width:390,theme:"light",dir:"ltr",recipe:{shape:"none",frame:"rays",accent:"none",fill:"none",symbol:"none",letter:null}},
   {width:1280,theme:"dark",dir:"rtl",recipe:{shape:"none",frame:"olive-wreath",accent:"ribbon-banner",fill:"none",symbol:"letter",letter:"N"}},
   {width:390,theme:"sepia",dir:"rtl",recipe:{shape:"none",frame:"none",accent:"dots",fill:"none",symbol:"none",letter:null}},
   {width:1280,theme:"light",dir:"ltr",recipe:{shape:"rounded-square",frame:"double-border",accent:"sparkle",fill:"solid",symbol:"letter",letter:"ש"}},
   {width:390,theme:"dark",dir:"ltr",recipe:{shape:"circle",frame:"dotted-ring",accent:"top-star",fill:"none",symbol:"open-book",letter:null}},
   {width:1280,theme:"sepia",dir:"rtl",recipe:null},
  ];
  const themePage=async(page,theme,dir)=>{
   await page.waitForFunction(value=>document.documentElement.dataset.theme===value,theme);
   await page.evaluate(value=>{document.documentElement.dir=value;},dir);
   const expected={light:"#1f2937",dark:"#e8eaed",sepia:"#2d241b"}[theme];
   assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue("--text-primary").trim()),expected);
  };
  const metrics=badge=>badge.evaluate(el=>{
   const svg=el.querySelector("svg"),r=svg.getBoundingClientRect(),nodes=[...svg.querySelectorAll("path,line,circle,rect,ellipse,polygon,polyline")];
   const geometry=nodes.map(node=>node.tagName);
   const letters=el.querySelector("bdi");
   const within=nodes.every(node=>{const q=node.getBoundingClientRect();return q.x>=r.x-.5&&q.y>=r.y-.5&&q.right<=r.right+.5&&q.bottom<=r.bottom+.5;});
   const ink=getComputedStyle(svg).stroke, rgb=value=>value.match(/\d+(?:\.\d+)?/g)?.slice(0,3).map(Number), luminance=value=>rgb(value).map(x=>{const c=x/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
   let background="";for(let p=el;p;p=p.parentElement){const bg=getComputedStyle(p).backgroundColor;if(bg!=="rgba(0, 0, 0, 0)"&&bg!=="transparent"){background=bg;break;}}
   const shape=svg.firstElementChild;const filled=shape&&shape.tagName!=="g"&&getComputedStyle(shape).fill!=="none";if(filled)background=getComputedStyle(shape).fill;
   const contrast=background&&rgb(background)&&rgb(ink)?(Math.max(luminance(ink),luminance(background))+.05)/(Math.min(luminance(ink),luminance(background))+.05):0;
   return {width:r.width,height:r.height,geometry,within,contrast,letter:letters?.textContent??null,letterFit:letters?.style.fontSize??null,solidDots:nodes.filter(n=>n.tagName==="circle"&&getComputedStyle(n).stroke==="none").map(n=>n.getBoundingClientRect().width),transparent:getComputedStyle(el).backgroundColor==="rgba(0, 0, 0, 0)"};
  });
  const check=(value,reference,expectedWidth,label)=>{
   assert(value.geometry.length>0,`${label}: blank icon`);assert.deepEqual(value.geometry,reference.geometry,`${label}: shape/details stripped`);assert.equal(value.letter,reference.letter,`${label}: letter changed`);assert.equal(value.letterFit,reference.letterFit,`${label}: letter fit changed`);
   assert(value.within,`${label}: artwork clipped`);assert(value.transparent,`${label}: extra background tile`);assert(value.contrast>=3,`${label}: contrast ${value.contrast}`);assert(Math.abs(value.width-expectedWidth)<.5&&Math.abs(value.height-expectedWidth)<.5,`${label}: ${value.width}×${value.height}`);
  };
  for(const {width,theme,dir,recipe} of cases){
   badge=recipe?{project_id:10,...recipe}:null;approved=recipe??{shape:"rounded-square",frame:"none",accent:"none",fill:"none",symbol:"letter",letter:"I"};
   const c=await browser.newContext({viewport:{width,height:850},isMobile:width<500,hasTouch:width<500,colorScheme:theme==="dark"?"dark":"light",serviceWorkers:"block"});
   await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await c.addInitScript(value=>localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:value})),theme);await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());const page=await c.newPage();page.setDefaultTimeout(20000);
   const at=`${width}/${theme}/${dir}/${recipe?.frame??"automatic"}`;
   await page.goto(base+"/projects/icon-fixture");await themePage(page,theme,dir);
   const edit=page.getByRole("button",{name:"Edit project icon"});await edit.waitFor();const reference=await metrics(edit.locator("[data-project-badge]"));check(reference,reference,64,`${at} details`);
   const trigger=page.getByRole("button",{name:/Project menu, current: Icon fixture/}).filter({visible:true});await trigger.waitFor();const compact=await metrics(trigger.locator("[data-project-badge]"));check(compact,reference,width<500?36:28,`${at} compact`);const hit=await trigger.boundingBox();assert(hit.width>=40&&hit.height>=44,`${at} menu target`);if(process.env.DRASHX_ICON_SHOTS){const shot=at.replaceAll("/","-");await trigger.screenshot({path:`${process.env.DRASHX_ICON_SHOTS}/${shot}-nav.png`});await edit.screenshot({path:`${process.env.DRASHX_ICON_SHOTS}/${shot}-details.png`});}
   if(recipe?.accent==="dots")assert(compact.solidDots.length===3&&compact.solidDots.every(x=>x>=.9),`${at}: accent dots invisible`);
   if(width>=1280){const edge=page.getByRole("button",{name:"Expand sidebar"});await edge.click();await page.getByRole("button",{name:"Collapse sidebar"}).waitFor();check(await metrics(trigger.locator("[data-project-badge]")),reference,28,`${at} expanded`);}
   await trigger.click();const menu=page.getByRole("dialog",{name:"Projects",exact:true});await menu.waitFor();check(await metrics(menu.locator("[data-project-badge]").first()),reference,28,`${at} menu`);await page.keyboard.press("Escape");await menu.waitFor({state:"hidden"});
   await edit.click();const look=page.getByRole("dialog",{name:"Project icon"});await look.waitFor();const preview=look.locator("[data-look-preview] [data-project-badge]");check(await metrics(preview),reference,width<500?128:160,`${at} builder fill`);await page.keyboard.press("Escape");await look.waitFor({state:"hidden"});
   await page.goto(base+"/projects");await themePage(page,theme,dir);const row=page.locator('main a[href="/projects/icon-fixture"]').filter({has:page.locator("[data-project-badge]")});await row.waitFor();check(await metrics(row.locator("[data-project-badge]")),reference,28,`${at} project list`);
   await page.goto(base+"/published-projects/"+publicId);await themePage(page,theme,dir);const publicHeader=page.getByRole("banner",{name:"Public project header"}).or(page.locator('header[aria-label="Public project header"]')).first();await publicHeader.getByRole("heading",{name:publishedTitle,exact:true}).waitFor();const published=publicHeader.locator("[data-project-badge]");await published.waitFor();check(await metrics(published),reference,width<640?72:96,`${at} public header`);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${at} overflow`);
   if(recipe?.frame==="rays"){
    // Save another detail through the same builder the owner uses. Check the
    // active nav updates immediately and stays identical on reload.
    await page.goto(base+"/projects/icon-fixture");await themePage(page,theme,dir);await edit.click();await look.getByRole("tab",{name:"Details",exact:true}).click();await look.getByRole("radio",{name:"Ribbon banner",exact:true}).check({force:true});const changed=await metrics(preview);assert(changed.geometry.length>reference.geometry.length);await look.getByRole("button",{name:"Save project icon",exact:true}).click();await look.waitFor({state:"hidden"});assert.equal(badge.accent,"ribbon-banner");await page.waitForFunction(length=>[...document.querySelectorAll('[data-project-context]')].some(node=>node.getBoundingClientRect().width>0&&node.querySelector('button[aria-label^="Project menu, current:"] [data-project-badge] svg')?.querySelectorAll('path,line,circle,rect,ellipse,polygon,polyline').length===length),changed.geometry.length);check(await metrics(trigger.locator("[data-project-badge]")),changed,36,`${at} saved nav`);await page.reload();await themePage(page,theme,dir);await trigger.waitFor();check(await metrics(trigger.locator("[data-project-badge]")),changed,36,`${at} persisted nav`);console.log("PASS 390px: builder detail save immediately updates and persists in navigation.");
   }
   console.log(`PASS ${at}: full icon details at every size; compact contrast ${compact.contrast.toFixed(2)}:1; navigation geometry intact.`);await c.close();
  }
 }
}finally{await browser?.close();if(server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}api.closeAllConnections();api.close();}
