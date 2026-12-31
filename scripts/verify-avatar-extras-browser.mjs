// Actual optimized profile and registration builders against a disposable
// loopback fixture. No hosted accounts, database writes or signup mail.
// Build: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4582 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture npm run build
// Run: node --import tsx scripts/verify-avatar-extras-browser.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
import { avatarSrc, parseAvatar, selectableAvatarExtras, startingAvatar } from "../lib/avatar.ts";
import { emptyDraft } from "../lib/public-profile.ts";
import { emptyProfileSectionVisibility } from "../lib/profile-section-visibility.ts";
import { documentBySlug, documentBody } from "../lib/legal.ts";
import { reviewedAnalyticsPublication as notice, reviewedAnalyticsDisclosure as disclosure } from "../lib/analytics-policy-manifest.mjs";

const id="10000000-0000-4000-8000-000000000001",user={id,email:"avatar-fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
const session=()=> "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:Math.floor(Date.now()/1000)+3600}),"fixture"].join("."),refresh_token:"fixture",expires_at:Math.floor(Date.now()/1000)+3600,user});
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(s=>s.heading==="Cookies and analytics"?{...s,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:s)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
let profile,writes=0,signupAttempts=0,serial=0;
const fixture=createServer(async(req,res)=>{
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let owner=false;try{owner=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub===id;}catch{}
 const send=(v,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(v))v=v[0]??null;res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v));};
 if(name==="user")return owner?send(user):send({message:"Not signed in"},401);
 if(name==="signup"||name==="resend"){signupAttempts++;return send({message:"Unexpected registration submission"},403);}
 if(name==="legal_documents")return send(legal);
 if(name==="legal_acceptances"){
  const rows=[{slug:"privacy",version:notice.version},{slug:"terms",version:"2026-12-14.2"},{slug:"acceptable-use",version:"2026-12-14.2"}];
  return send(owner?rows.filter(row=>["slug","version"].every(key=>!url.searchParams.has(key)||url.searchParams.get(key)==="eq."+row[key])):[]);
 }
 if(name==="collaboration_identity_available"||name==="registration_look_available")return send(true);
 if(name==="profile_custom_avatar_capability")return send(owner);
 if(name==="profiles")return send(owner?[{id,full_name:"Fixture Writer",collaboration_name:"Fixture Writer",collaboration_revision:0,updated_at:profile.updated_at,details_prompted_at:profile.updated_at}]:[]);
 if(name==="my_username_status")return send(owner?{handle:"fixture-writer",has_claimed:true,pro:false,can_change:false,next_change_at:"2027-01-01T00:00:00Z"}:null);
 if(name==="public_profile_drafts"){
  if(!owner)return send([]);
  if(req.method==="PATCH"){
   let raw="";for await(const part of req)raw+=part;const item=JSON.parse(raw);
   assert.deepEqual(Object.keys(item),["avatar_look"],"avatar save must not modify other profile fields");
   assert.equal(url.searchParams.get("user_id"),"eq."+id);assert.equal(url.searchParams.get("updated_at"),"eq."+profile.updated_at);
   assert.deepEqual(parseAvatar(item.avatar_look),item.avatar_look);profile={...profile,avatar_look:item.avatar_look,updated_at:new Date(Date.UTC(2026,0,1,0,0,++serial)).toISOString()};writes++;return send([{updated_at:profile.updated_at}]);
  }
  return send([profile]);
 }
 return send([]);
});
fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4582,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT)||4581,base="http://127.0.0.1:"+port;
let server,browser;
const label=value=>value==="name-tag"?"White name tag":value[0].toUpperCase()+value.slice(1).replaceAll("-"," ");
const expected=selectableAvatarExtras.map(label);
async function extras(builder){
 await builder.getByRole("tab",{name:"Extras",exact:true}).click();
 const more=builder.getByRole("group",{name:"More",exact:true});await more.waitFor();
 assert.deepEqual(await more.getByRole("radio").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("aria-label"))),expected);
 assert.equal(await builder.getByRole("radio",{name:/wings/i}).count(),0);
 assert(await builder.evaluate(e=>e.scrollWidth<=e.clientWidth+1));return more;
}
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/register")).ok;}catch{await sleep(100);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme,retired] of [[390,"light","angel-wings"],[1280,"dark","demon-wings"]]){
  const legacyLook={...startingAvatar,extra:retired};profile={...emptyDraft,...emptyProfileSectionVisibility(),search_discoverable:false,show_bookstore_public:false,bookstore_url:"",handle:"fixture-writer",public_name:"Fixture Writer",avatar_look:legacyLook,updated_at:new Date(Date.UTC(2026,0,1,0,0,++serial)).toISOString()};
  const context=()=>browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme,reducedMotion:"reduce",serviceWorkers:"block"});
  const owner=await context(),guest=await context();await owner.addCookies([{name:"sb-127-auth-token",value:session(),url:base}]);
  for(const c of [owner,guest])await c.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const p=await owner.newPage(),g=await guest.newPage(),faults=[];for(const page of [p,g]){page.setDefaultTimeout(18000);page.on("pageerror",e=>faults.push(e.message));}
  const before=writes;
  try{
   await p.goto(base+"/profile");const edit=p.getByRole("button",{name:"Edit avatar",exact:true}),builder=p.getByRole("dialog",{name:"Avatar",exact:true});
   await edit.waitFor();const image=edit.locator('img[data-avatar="custom"]');await image.waitFor();await image.evaluate(el=>el.decode());assert.equal(await image.getAttribute("src"),avatarSrc(legacyLook));
   await edit.click();await builder.waitFor();let more=await extras(builder);assert.equal(await more.locator('input:checked').count(),0,"retired selection must not appear as an option");
   await builder.getByRole("button",{name:"Cancel",exact:true}).click();await builder.waitFor({state:"hidden"});assert.equal(writes,before);assert.deepEqual(profile.avatar_look,legacyLook);
   await edit.click();await builder.waitFor();await extras(builder);await builder.getByRole("button",{name:"Surprise me",exact:true}).click();await builder.getByRole("button",{name:"Save avatar",exact:true}).click();await builder.waitFor({state:"hidden"});
   assert.equal(writes,before+1);assert(["none","bow-tie","rose"].includes(profile.avatar_look.extra),"legacy wings must be removed by Surprise me");
   // A slow or failed download still opens the window at once (#446).
   let hold=true,fail=true;const chunks="**/_next/static/chunks/**";await p.reload();await edit.waitFor();await p.waitForTimeout(600);
   await p.route(chunks,async route=>{while(hold)await sleep(50);return fail?route.abort():route.continue();});
   await edit.click();await builder.getByText("Opening the avatar maker…",{exact:false}).waitFor({state:"attached",timeout:500});
   hold=false;const again=builder.getByRole("button",{name:/Try again/});await again.waitFor();fail=false;await again.click();await builder.getByRole("button",{name:"Save avatar",exact:true}).waitFor();
   await builder.getByRole("button",{name:"Cancel",exact:true}).click();await builder.waitFor({state:"hidden"});assert(await edit.evaluate(e=>e===document.activeElement),"focus returns to Edit avatar");await p.unroute(chunks);
   await p.reload();await edit.waitFor();await edit.click();await builder.waitFor();more=await extras(builder);assert(await more.getByRole("radio",{name:label(profile.avatar_look.extra),exact:true}).isChecked());
   await more.getByRole("radio",{name:"Rubber duck",exact:true}).check({force:true});await builder.getByRole("button",{name:"Save avatar",exact:true}).click();await builder.waitFor({state:"hidden"});assert.equal(profile.avatar_look.extra,"rubber-duck");assert.equal(writes,before+2);
   await p.reload();await edit.waitFor();await edit.click();await builder.waitFor();more=await extras(builder);assert(await more.getByRole("radio",{name:"Rubber duck",exact:true}).isChecked());await builder.getByRole("button",{name:"Cancel",exact:true}).click();await builder.waitFor({state:"hidden"});
   await g.goto(base+"/register");const create=g.getByRole("button",{name:/^(Create|Edit) avatar$/}),reg=g.getByRole("dialog",{name:"Avatar",exact:true}),field=g.locator('input[name="registration_avatar"]');
   await create.click();await reg.waitFor();await extras(reg);await reg.getByRole("button",{name:"Surprise me",exact:true}).click();await reg.getByRole("button",{name:"Save avatar",exact:true}).click();await reg.waitFor({state:"hidden"});
   assert(["none","bow-tie","rose"].includes(JSON.parse(await field.inputValue()).extra));
   await create.click();await reg.waitFor();more=await extras(reg);await more.getByRole("radio",{name:"Rubber duck",exact:true}).check({force:true});await reg.getByRole("button",{name:"Save avatar",exact:true}).click();await reg.waitFor({state:"hidden"});
   assert.equal(JSON.parse(await field.inputValue()).extra,"rubber-duck");await create.click();await reg.waitFor();assert(await (await extras(reg)).getByRole("radio",{name:"Rubber duck",exact:true}).isChecked());await reg.getByRole("button",{name:"Cancel",exact:true}).click();await reg.waitFor({state:"hidden"});
   assert.equal(signupAttempts,0,"registration form not submitted");assert.equal(writes,before+2);assert.deepEqual(faults,[]);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await g.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   console.log(width,scheme,retired,"legacy profile preserved on cancel, no wing choices, Surprise me replacement saved/reopened, registration saved/reopened without signup PASS");
  }finally{await owner.close();await guest.close();}
 }
}finally{await browser?.close();if(server&&server.exitCode===null){server.kill();await once(server,"exit").catch(()=>{});}fixture.closeAllConnections();fixture.close();}
