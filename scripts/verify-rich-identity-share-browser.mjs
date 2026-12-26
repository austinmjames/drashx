// Optimized local build + synthetic read-only PostgREST fixture. No real accounts or provider writes.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import sharp from "sharp";
import {startingAvatar} from "../lib/avatar.ts";
import {documentBySlug,documentBody,requiredDocuments} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy"),current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const legal=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
const profile={public_name:"Fixture Author",handle:"fixture-author",bio:"Approved profile summary",status:"Private status sentinel",religion:"Private religion sentinel",denomination:"",primary_language:"",image_data:null,avatar_look:startingAvatar,author_url:"",organization_name:"",organization_url:"",project_titles:[],interests:[],followers_count:null};
const longName="מִקְרָא בְּרֵאשִׁית λόγος Research notes — "+"W".repeat(80);
const publicId="49100000-0000-4000-8000-000000000001";
const project={public_id:publicId,title:"Scripture Study Collective",about:"Approved project summary",icon:null,show_public_works:false};
const actor="49100000-0000-4000-8000-000000000002";
const user={id:actor,email:"fixture@example.invalid",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}};
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
const exp=Math.floor(Date.now()/1000)+3600;
const session="base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:actor,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
let state="public", projectVisible=true, rpcCalls=[];
const fixture=createServer(async(req,res)=>{
 let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub}catch{}
 let raw="";for await(const chunk of req)raw+=chunk;let body={};try{body=JSON.parse(raw)}catch{}
 const name=new URL(req.url,"http://localhost").pathname.split("/").at(-1);
 rpcCalls.push({name,id,body});
 const send=(value,status=200)=>{res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
 switch(name){
  case "user":return id===actor?send(user):send({message:"Not signed in"},401);
  case "profiles":return send(id===actor?[{id:actor,full_name:"Fixture Owner",details_prompted_at:"2026-01-01"}]:[]);
  case "my_username_status":return send(id===actor?{handle:profile.handle}:null);
  case "read_public_profile":return send(body.p_handle===profile.handle&&!['private','revoked'].includes(state)?profile:null);
  case "search_public_profiles":return send(state==="public"&&body.p_query===profile.handle?[{handle:profile.handle,public_name:profile.public_name}]:[]);
  case "read_published_project":return send(projectVisible&&body.p_public_id===publicId?project:null);
  case "resolve_public_username_alias":return send(null);
  case "read_project_community":return send({announcements:[],can_follow:false,following:false});
  case "legal_documents":return send(legal);
  case "legal_acceptances":return send(requiredDocuments().map(d=>({slug:d.slug,version:d.slug==="privacy"?notice.version:d.version})));
  default:return send([]);
 }
});
fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4731),base=`http://127.0.0.1:${port}`;
let server,browser;
const evidence=process.env.DRASHX_CARD_EVIDENCE_DIR;
if(evidence)await mkdir(evidence,{recursive:true});
const hash=x=>createHash("sha256").update(x).digest("hex");
const get=async(path,ua="Twitterbot/1.0",extra={})=>fetch(base+path,{headers:{"user-agent":ua,...extra},redirect:"manual"});
const headOf=html=>html.split("</head>")[0];
const tags=html=>[...html.matchAll(/<(?:meta|link)[^>]+(?:og:|twitter:|canonical|robots)[^>]*>/g)].map(m=>m[0]).join("\n");
const metadata=async(path,ua,extra)=>{const res=await get(path,ua,extra),html=await res.text();return {res,html,head:tags(headOf(html)),tags:tags(html)};};
const validatePng=async(path,status=200)=>{
 const res=await get(path);assert.equal(res.status,status,path);assert.equal(res.headers.get("content-type"),"image/png");
 const bytes=Buffer.from(await res.arrayBuffer()),info=await sharp(bytes).metadata();assert.equal(info.width,1200);assert.equal(info.height,630);if(!path.startsWith("/share/"))assert.match(res.headers.get("cache-control"),/no-store/);return bytes;
};
try{
 server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${fixture.address().port}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_PUBLIC_SITE_URL:"https://www.drashx.com",NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0"},stdio:"inherit"});
 let ready=false;for(let i=0;i<120&&!ready;i++){try{ready=(await get("/")).ok}catch{}if(!ready)await sleep(250)}assert(ready);
 const profilePath=`/people/${profile.handle}`,projectPath=`/published-projects/${publicId}`;
 for(const ua of ["Twitterbot/1.0","Discordbot/2.0","facebookexternalhit/1.1","Slackbot-LinkExpanding 1.0","LinkedInBot/1.0","Mozilla/5.0"]){
  const home=await metadata("/",ua);assert.equal(home.res.status,200);assert.match(home.head,/\/share\/home-v5\.png/);assert.match(home.head,/Collaborate/);assert.match(home.head,/collaborate on translations and commentary/);assert.match(home.head,/Research\. Collaborate\. Create\./);assert(!home.head.includes("Read the original text"));assert(!home.tags.includes("/share/card.png"));
  for(const [path,title] of [[profilePath,profile.public_name],[projectPath,project.title]]){
   const got=await metadata(path,ua);const target=ua==="Mozilla/5.0"?got.tags:got.head;
   assert(target.includes(title),`${ua} ${path}: ${target.slice(0,1000)}`);assert(target.includes(`https://www.drashx.com${path}/card.png?v=4`));for(const tag of ["og:site_name","og:image:width","og:image:height","og:image:alt","twitter:card","twitter:image:alt","canonical"])assert(target.includes(tag),tag);
   assert(!target.includes("Private status sentinel")&&!target.includes("Private religion sentinel"));assert.match(got.res.headers.get("cache-control"),/no-store/);
  }
 }
 const previous=await validatePng("/share/home-v4.png"),home=await validatePng("/share/home-v5.png"),profileImage=await validatePng(profilePath+"/card.png?v=4"),projectImage=await validatePng(projectPath+"/card.png?v=4");
 assert.equal(new Set([previous,home,profileImage,projectImage].map(hash)).size,4);
 const signed={cookie:`sb-127-auth-token=${session}`};
 const guest=await metadata(profilePath,"Twitterbot/1.0"),owner=await metadata(profilePath,"Twitterbot/1.0",signed);assert.equal(owner.res.status,200,`owner path: ${owner.res.headers.get("location")}`);assert.equal(guest.head,owner.head);
 for(const testState of ["unlisted","private","revoked"]){
  state=testState;for(const extra of [{},signed]){
   const got=await metadata(profilePath,"Twitterbot/1.0",extra);assert(!got.head.includes(profile.public_name));if(got.res.status===307&&extra.cookie&&testState!=="unlisted"){assert(got.res.headers.get("location")?.endsWith("/profile/view"));continue;}assert(got.head.includes("home-v5.png")&&got.head.includes("noindex"));
   // The page's HTTP status may be a streaming 200 with a not-found body; privacy is checked in actual tags and bytes.
   assert.match(got.res.headers.get("cache-control"),/no-store/);
  }
  const card=await validatePng(profilePath+"/card.png?v=4",404);assert.equal(hash(card),hash(home));console.log(`${testState} profile: generic metadata and image, including authenticated cookie`);
 }
 state="public";projectVisible=false;
 const revoked=await metadata(projectPath,"Twitterbot/1.0",signed);assert(!revoked.head.includes(project.title));assert(revoked.head.includes("home-v5.png"));assert.equal(hash(await validatePng(projectPath+"/card.png?v=4",404)),hash(home));
 for(const path of ["/people/invalid!", "/people/missing-profile", "/published-projects/invalid"]){const got=await metadata(path,"Twitterbot/1.0");assert(!got.head.includes(profile.public_name)&&!got.head.includes(project.title));assert.equal(hash(await validatePng(path+"/card.png",404)),hash(home));}
 assert(rpcCalls.filter(r=>["read_public_profile","search_public_profiles","read_published_project"].includes(r.name)).every(r=>!r.id),"all identity RPCs use anonymous provider access");
 projectVisible=true;project.title=longName;profile.public_name=longName;const unicode=await validatePng(projectPath+"/card.png?v=4"),unicodeProfile=await validatePng(profilePath+"/card.png?v=4");
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const width of [320,400]){
   const context=await browser.newContext({viewport:{width,height:600}});const page=await context.newPage();
   const cards=[home,profileImage,projectImage,unicode,unicodeProfile];
   await page.setContent(`<body style="margin:0;background:white">${cards.map((card,i)=>`<img alt="Card ${i+1}" style="display:block;width:100%;height:auto" src="data:image/png;base64,${card.toString("base64")}">`).join("")}</body>`);
   await page.locator("img").evaluateAll(images=>Promise.all(images.map(img=>img.decode())));assert.equal(await page.locator("img").count(),cards.length);assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
   if(evidence)await page.screenshot({path:`${evidence}/rich-cards-${width}.png`,fullPage:true});
   await context.close();
 }
 assert.equal(hash(await readFile("public/share/home-v5.png")),hash(home));
 if(evidence){for(const [name,bytes] of [["home",home],["profile",profileImage],["project",projectImage],["unicode",unicode],["unicode-profile",unicodeProfile]])await writeFile(`${evidence}/${name}.png`,bytes);}
 assert.match((await metadata("/read/genesis/1","Twitterbot/1.0")).head,/\/share\/genesis\/1\/card.png/);
 console.log("Verified six crawler/browser user agents, public/anonymous/owner/revocation metadata, independent native PNG cards, invalid URLs, 320/400px rendering, and preserved chapter OG image.");
}finally{await browser?.close();server?.kill("SIGTERM");fixture.close();}
