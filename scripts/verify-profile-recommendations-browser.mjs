// Local-only synthetic public profile and auth fixture. Run after npm run build.
import {checkArt,checkShare,stubShare} from "./public-share-checks.mjs";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";

const identityEnabled=process.env.DRASHX_RECOMMENDATION_IDENTITY_FIXTURE==="1";
const actor="49100000-0000-4000-8000-000000000002";
const publicId="49100000-0000-4000-8000-000000000001";
const user={id:actor,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const profile={public_name:"Fixture Author",handle:"fixture-author",bio:"Public biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"",denomination:"",project_titles:[],interests:["history","peshat","interfaith","textual-criticism","ethics"],primary_language:""};
const person={handle:"fixture-person",public_name:"Recommended Person"};
const project={public_id:publicId,title:"Recommended Project"};
const currentProject="49100000-0000-4000-8000-000000000009";let announcements=[];const askedProjects=[];
let following=false,projectFollowing=false,blocked=false,blockWrites=0,enabled=true,ownPage=false,hidden=false,facts=null;
const fixture=createServer(async(req,res)=>{
 const path=new URL(req.url,"http://localhost");let id;
 try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
 const signed=id===actor;
 const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 const body=async()=>{let raw="";for await(const chunk of req)raw+=chunk;return JSON.parse(raw||"{}");};
 switch(path.pathname.split("/").at(-1)){
   case "user":return signed?send(user):send({message:"Not signed in"},401);
   case "legal_documents":return send(legal);
   case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
   case "profiles":return send(signed?[{id:actor,full_name:"Fixture Reader",details_prompted_at:"2026-01-01"}]:[]);
   case "my_username_status":return send(signed?{handle:ownPage?profile.handle:"fixture-reader",has_claimed:true}:null);
   case "read_public_profile":return send(hidden?null:facts?{...profile,...facts}:profile);
   case "public_profile_joined":return send("2026-03-04");
   case "read_public_profile_portfolio":return send(null);
   case "profile_follow_state":return send(signed?{following:false,mutual:false,can_follow:true}:null);
   case "profile_block_state":return send(signed?blocked:null);
   case "read_identity_card":{const value=await body();assert.equal(value.p_handle,person.handle);return send({username:person.handle,display_name:person.public_name,status:"Public status",profile_accessible:true,self:false,shared_projects:null,following:false,mutual:false,can_follow:signed,can_block:signed,blocked_by_me:false,image_data:null,avatar_look:null});}
   case "read_profile_recommendations":return send(enabled?{people:!signed||!following?[person]:[],projects:!signed||!projectFollowing?[project]:[]}:null);
   case "read_project_recommendations":{const value=await body();askedProjects.push(value.p_public_id);return send(enabled?{people:!signed||!following?[person]:[],projects:!signed||!projectFollowing?[project]:[]}:null);}
  case "read_published_project":return send(hidden?null:{public_id:currentProject,title:"Current Project",about:"What this project is about.",icon:null,start_date:"2026-01-01",collaborator_count:2,progress:null,show_public_works:false,scope_summary:null});
  case "set_profile_follow":{const value=await body();assert(signed);assert.equal(value.p_handle,person.handle);following=value.p_following;return send({following,mutual:false,can_follow:true});}
   case "set_project_following":{const value=await body();assert(signed);assert.equal(value.p_public_id,publicId);projectFollowing=value.p_follow;return send(true);}
   case "set_profile_block":{const value=await body();assert(signed);assert.equal(value.p_handle,profile.handle);blocked=value.p_blocked;blockWrites++;return send(blocked);}
   case "read_project_community":return send({announcements,can_follow:signed,following:projectFollowing});
   default:return send([]);
 }
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4698),base="http://127.0.0.1:"+port;
let server,browser;
try {
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",DRASHX_IDENTITY_CARDS_ENABLED:identityEnabled?"1":"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await fetch(base+"/people/fixture-author")).ok}catch{}if(!ready)await sleep(200);}assert(ready);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const width of [320,390,768,1280]){
  for(const signed of [false,true]){
   following=false;projectFollowing=false;blocked=false;enabled=true;
   const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light"});
   if(signed)await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
   await c.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
   await stubShare(c);const p=await c.newPage(); p.setDefaultTimeout(20000);
   await p.goto(base+"/people/fixture-author");
   const main=p.getByRole("main"),aside=main.getByRole("complementary",{name:"Recommendations"});
   const profileCard=main.getByRole("article",{name:"Public profile"});
   await aside.getByText("Recommended Person").waitFor();await profileCard.waitFor();
   const header=main.getByRole("banner",{name:"Public profile header"}).or(main.locator('header[aria-label="Public profile header"]')).first();
   assert.equal(await header.getByRole("heading",{level:1,name:"Fixture Author",exact:true}).count(),1);await header.getByText("@fixture-author",{exact:true}).waitFor();
   await header.getByText("Mar 4, 2026",{exact:true}).waitFor();assert.equal(await main.getByRole("link",{name:"Edit profile"}).count(),0,"Only the person sees Edit");
   await checkArt(header,":scope > div > :first-child",width);
   assert.equal(await profileCard.evaluate(el=>getComputedStyle(el).backgroundColor),"rgba(0, 0, 0, 0)","The page has no enclosing tile");
   const pills=profileCard.locator('[data-info-pill="interest"]');
   assert.equal(await pills.count(),5);
   for (const pill of await pills.all()) {
    const neutral=await pill.evaluate(el=>{const css=getComputedStyle(el);const probe=document.createElement("span");probe.className="bg-md-dialog text-fg-primary border-border-subtle border";document.body.append(probe);const p=getComputedStyle(probe);const valid=css.backgroundColor===p.backgroundColor&&css.color===p.color&&css.borderTopColor===p.borderTopColor&&parseFloat(css.borderTopWidth)>0;probe.remove();return valid;});
    assert(neutral,"Passive profile interests use neutral loader surface");
   }

   if(identityEnabled){
    const trigger=aside.getByRole("button",{name:"Open profile card for @fixture-person"});
    await trigger.waitFor();if(width<768)await trigger.tap();else await trigger.press("Enter");
    const dialog=p.getByRole("dialog",{name:"Profile card"});await dialog.getByText("Recommended Person",{exact:true}).waitFor();
    await dialog.getByText("Public status",{exact:true}).waitFor();
    assert.equal(await dialog.getByRole("link",{name:"View profile"}).getAttribute("href"),"/people/fixture-person");
    if(signed){await dialog.getByRole("button",{name:"Follow",exact:true}).waitFor();assert.equal(await dialog.getByRole("link",{name:"Sign in to follow @fixture-person"}).count(),0);}
    else {assert.equal(await dialog.getByRole("link",{name:"Sign in to follow @fixture-person"}).getAttribute("href"),"/login?next=%2Fpeople%2Ffixture-person");assert.equal(await dialog.getByRole("button",{name:"Follow",exact:true}).count(),0);}
    await dialog.getByRole("button",{name:"More profile actions"}).click();
    assert.match(await dialog.getByRole("link",{name:"Report via email"}).getAttribute("href"),/^mailto:support@drashx\.com\?subject=/);
    assert.equal(await dialog.getByRole("button",{name:"Block",exact:true}).count(),signed?1:0);
    await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert(await trigger.evaluate(el=>el===document.activeElement));
   }else{
    assert.equal(await aside.getByRole("link",{name:/Recommended Person/}).getAttribute("href"),"/people/fixture-person");
   }
   const more=main.getByRole("button",{name:"More profile actions",exact:true});await more.waitFor();
   if(signed)await main.getByRole("button",{name:"Follow @fixture-author",exact:true}).waitFor();else {const guest=main.getByRole("link",{name:"Sign in to follow @fixture-author",exact:true});await guest.waitFor();assert.equal(await guest.getAttribute("href"),"/login?next=%2Fpeople%2Ffixture-author");assert((await guest.boundingBox()).height>=44);}
   await p.waitForFunction(()=>document.fonts.status==="loaded");await p.waitForTimeout(150);
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/person-"+width+"-"+(signed?"member":"guest")+".png"});
   const follows=await main.getByRole(signed?"button":"link",{name:signed?"Follow @fixture-author":"Sign in to follow @fixture-author",exact:true}).boundingBox(),sharing=await main.getByRole("button",{name:"Share profile",exact:true}).boundingBox(),others=await more.boundingBox();
   assert(follows.x+follows.width<=sharing.x&&sharing.x+sharing.width<=others.x&&Math.abs(follows.y-sharing.y)<2,"Follow, Share, More in one row");
   await checkShare(p,{label:"Share profile",path:"/people/fixture-author",title:"Fixture Author"});
   const a=await aside.boundingBox(),b=await profileCard.boundingBox();
   assert(width>=1024?a.x>=b.x+b.width-1:a.y>=b.y+b.height-1,"Responsive sidebar placement");
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horizontal overflow");
   assert.equal(await main.getByRole("button",{name:"Block",exact:true}).count(),0);
   await more.focus();await p.keyboard.press("Enter");
   const report=main.getByRole("link",{name:"Report via email"});
   await report.waitFor();assert.match(await report.getAttribute("href"),/^mailto:support@drashx\.com\?subject=/);
   assert(!(await report.getAttribute("href")).includes("fixture@example.invalid"));
   if(signed){
    const block=main.getByRole("button",{name:"Block",exact:true});await block.waitFor();await block.click();
    const dialog=p.getByRole("dialog",{name:"Block @fixture-author?"});await dialog.waitFor();
    assert(await dialog.getByRole("button",{name:"Cancel"}).evaluate(e=>e===document.activeElement));
    const before=blockWrites;await p.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});assert.equal(blockWrites,before);
    assert(await more.evaluate(e=>e===document.activeElement));
    await aside.getByRole("button",{name:"Follow @fixture-person"}).click();await aside.getByText("Recommended Person").waitFor({state:"hidden"});assert(following);
    await aside.getByRole("button",{name:"Follow project Recommended Project"}).click();await aside.waitFor({state:"hidden"});assert(projectFollowing);
   }else{
    assert.equal(await main.getByRole("button",{name:"Block",exact:true}).count(),0);
    await p.keyboard.press("Escape");await report.waitFor({state:"hidden"});
    assert.equal(await aside.getByRole("link",{name:"Sign in to follow @fixture-person"}).getAttribute("href"),"/login?next=%2Fpeople%2Ffixture-person");
    await main.getByRole("link",{name:"Sign in to follow @fixture-author",exact:true}).focus(); await p.keyboard.press("Enter"); await p.waitForURL(url=>url.pathname==="/login");assert.equal(new URL(p.url()).searchParams.get("next"),"/people/fixture-author");await p.goBack();await aside.waitFor();
    const follow=aside.getByRole("button",{name:"Follow project Recommended Project"});await follow.waitFor();await follow.click();await p.waitForURL(url=>url.pathname==="/register");
    assert.match(new URL(p.url()).searchParams.get("next")||"",/^\/community-intent\?/);
   }
   await c.close();console.log("PASS",width,signed?"authenticated":"guest");
  }
 }
 // Everything a person made public fits the header once, a very long name wraps, and nothing is said twice.
 facts={public_name:"Fixture Author With A Remarkably Long Public Name",status:"Reading Isaiah this winter",religion:"Judaism",denomination:"Orthodox",primary_language:"he",followers_count:1,following_count:1200};
 for(const width of [320,390,768,1280]){
  const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light"}),p=await c.newPage();await p.goto(base+"/people/fixture-author");
  const main=p.getByRole("main"),header=main.locator('header[aria-label="Public profile header"]');await header.getByRole("button",{name:"Share profile"}).waitFor();await checkArt(header,":scope > div > :first-child",width);
  for(const text of ["Reading Isaiah this winter","Judaism","Orthodox","Hebrew","1,200","Mar 4, 2026"]){assert.equal(await header.getByText(text,{exact:true}).count(),1,text);assert.equal(await main.getByRole("article",{name:"Public profile"}).getByText(text,{exact:true}).count(),1,text+" is said once");}
  await main.getByText("Public biography",{exact:true}).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/facts-"+width+".png"});await c.close();console.log("PASS",width,"public facts");
 }
 facts=null;hidden=true;{const c=await browser.newContext(),p=await c.newPage();await p.goto(base+"/people/fixture-author");await p.getByRole("heading").first().waitFor();assert.equal(await p.getByRole("button",{name:"Share profile"}).count(),0,"Nothing to share when private");assert.equal(await p.getByText("Fixture Author").count(),0);await c.close();console.log("PASS private profile");}
 hidden=false;ownPage=true;
 for(const width of [320,1280]){
  const c=await browser.newContext({viewport:{width,height:850},colorScheme:width===320?"dark":"light"});await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
  const p=await c.newPage();await p.goto(base+"/people/fixture-author");const edit=p.getByRole("link",{name:"Edit profile",exact:true});await edit.waitFor();
  assert.equal(await edit.getAttribute("href"),"/profile");assert((await edit.boundingBox()).height>=44);
  assert.equal(await p.getByRole("main").getByRole("button",{name:/^(Follow @fixture-author|More profile actions)$/}).count(),0,"No following yourself");
  const share=await p.getByRole("button",{name:"Share profile",exact:true}).boundingBox(),own=await edit.boundingBox();assert(own.x+own.width<=share.x&&Math.abs(own.y-share.y)<2,"Share beside Edit");
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/own-"+width+".png"});await c.close();console.log("PASS",width,"own profile");
 }
 ownPage=false;
 // The same list beside a public project, with and without project updates above it.
 for(const width of [320,390,768,1280]){
  for(const signed of [false,true]){
   following=false;projectFollowing=false;announcements=signed?[{id:"49100000-0000-4000-8000-0000000000a1",title:"Fixture update",body:"A short public update.",updated_at:"2026-01-02T00:00:00Z"}]:[];
   const c=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:width===390||width===1280?"dark":"light"});
   if(signed)await c.addCookies([{name:"sb-127-auth-token",value:session,url:base}]);
   const p=await c.newPage();p.setDefaultTimeout(20000);await p.goto(base+"/published-projects/"+currentProject);
   const main=p.getByRole("main"),aside=main.getByRole("complementary",{name:"Recommendations"});
   await aside.getByText("Recommended Person").waitFor();await aside.getByText("Recommended Project").waitFor();
   assert.equal(await aside.getByText("Current Project").count(),0,"Never the project being read");assert.equal(askedProjects.at(-1),currentProject);
   const note=main.getByText("Only expressly approved project details are shown.",{exact:false});await note.waitFor();await p.waitForTimeout(400);
   const a=await aside.boundingBox(),b=await note.boundingBox();
   assert(width>=1024?a.x>=b.x+b.width-1:a.y>=b.y+b.height-1,"Beside the project on a wide screen, after it on a small one");
   const updates=main.getByRole("region",{name:"Project announcements"});assert.equal(await updates.count(),signed?1:0);
   if(signed){const u=await updates.boundingBox();assert(u.y+u.height<=a.y,"Project updates come first");if(width>=1024)assert(Math.abs(u.x-a.x)<2&&a.y-u.y-u.height<=32,"No gap under the updates");}
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Horizontal overflow");
   for(const control of await aside.getByRole("link").or(aside.getByRole("button")).all())assert((await control.boundingBox()).height>=44,"44px target");
   if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+"/project-"+width+"-"+(signed?"member":"guest")+".png",fullPage:true});
   if(signed){await aside.getByRole("button",{name:"Follow @fixture-person"}).click();await aside.getByText("Recommended Person").waitFor({state:"hidden"});assert(following);}
   else assert.equal(await aside.getByRole("link",{name:"Sign in to follow @fixture-person"}).count(),1);
   await c.close();console.log("PASS",width,signed?"member":"guest","project page");
  }
 }
 announcements=[];hidden=true;{const c=await browser.newContext(),p=await c.newPage();askedProjects.length=0;await p.goto(base+"/published-projects/"+currentProject);await p.getByText("This project is private.").waitFor();assert.equal(await p.getByRole("complementary",{name:"Recommendations"}).count(),0);assert.equal(askedProjects.length,0);await c.close();console.log("PASS private project");}
 hidden=false;enabled=false;{const c=await browser.newContext(),p=await c.newPage();await p.goto(base+"/published-projects/"+currentProject);await p.getByText("What this project is about.").first().waitFor();await p.waitForTimeout(500);assert.equal(await p.getByRole("complementary",{name:"Recommendations"}).count(),0);await c.close();console.log("PASS switched off on projects");}
 const c=await browser.newContext(),p=await c.newPage();await p.goto(base+"/people/fixture-author");await p.getByRole("article",{name:"Public profile"}).waitFor();assert.equal(await p.getByRole("complementary",{name:"Recommendations"}).count(),0);await c.close();
 console.log("PASS gate-off compatibility");
}finally{await browser?.close();if(server&&server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
