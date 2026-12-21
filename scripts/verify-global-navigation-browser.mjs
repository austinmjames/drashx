import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const accounts={
  "10000000-0000-4000-8000-000000000001":"Judaism",
  "10000000-0000-4000-8000-000000000002":"Christianity",
  "10000000-0000-4000-8000-000000000003":"Islam",
};
const [jewish,christian]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
let numbering;
let ownerPublished=false;
let ownerBio="Synthetic private draft";
let profileWrites=0;
let needsDetails=false;
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish || id===christian;
  const role=id===jewish?"owner":"viewer";
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:needsDetails?null:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": {
      if(req.method==="PATCH"){
        assert.equal(id,jewish);assert.equal(params.get("user_id"),"eq."+jewish);
        const chunks=[];for await(const chunk of req)chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));assert.equal(row.published,false);assert.equal(row.publication_consent_at,null);assert.equal(row.search_discoverable,false);
        profileWrites++;ownerBio=row.bio;return send([{user_id:id}]);
      }
      return send(accounts[id]?[{public_name:"Fixture Author",handle:id===jewish?"fixture-author":null,bio:id===jewish?ownerBio:"",status:"",religion:accounts[id],show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:id===jewish&&ownerPublished,publication_consent_at:id===jewish&&ownerPublished?"2026-01-01":null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false,updated_at:"2026-01-01"}]:[]);
    }
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": {
      if (req.method==="POST") {
        if(role!=="owner") return send({code:"42501"},403);
        const chunks=[];
        for await(const chunk of req) chunks.push(chunk);
        const row=JSON.parse(Buffer.concat(chunks));
        assert.equal(row.project_id,10);
        assert(["hebrew","english"].includes(row.numbering));
        numbering=row.numbering;
        return send([{project_id:10}]);
      }
      return send(authorized && numbering ? [{project_id:10,numbering}] : []);
    }
    case "books": return send([{id:1,work_id:1,slug:"joel",title:"Joel",osis_code:"Joel",sort_order:29,works:{title:"Hebrew Bible",language_code:"he",sort_order:1},chapters:[1,2,3,4].map(number=>({number}))}]);
    case "project_books": return send([{book_id:1}]);
    case "project_progress": return send({books:[{id:1,covered:2,translated:1}]});
    case "chapters": {
      if(params.has("number")&&params.get("number").startsWith("eq.")) return send([{id:n,number:n}]);
      const bounds = [...params.getAll("number")];
      const low = Number(bounds.find(x=>x.startsWith("gte."))?.slice(4) ?? 1);
      const high = Number(bounds.find(x=>x.startsWith("lte."))?.slice(4) ?? 4);
      return send([1,2,3,4].filter(number=>number>=low&&number<=high).map(number=>({id:number,number})));
    }
    case "verses": return send(Array.from({length:[0,20,27,5,21][n]??1},(_,i)=>({id:n*100+i+1,number:i+1,suffix:"",osis_id:`Joel.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:n===3&&i===0?"SPIRIT BOUNDARY TEXT":("Sample verse text "+(i+1)),translation_id:1}]})));
    case "work_base_translations": return send([{work_id:1,translation_id:1}]);
    case "translations": return send([{id:1,slug:"jps-1917",title:"JPS 1917"}]);
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(ownerPublished?{public_name:"Fixture Author",handle:"fixture-author",bio:"Synthetic author biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"Judaism",denomination:"",project_titles:[],interests:[],primary_language:"en"}:null);
    case "search_public_profiles": return send([{handle:"sample-reader",public_name:"Sample Reader"}]);
    case "search_project_writing": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));
      if(!authorized || info.p_slug!==project.slug) return send([]);
      return send([
        {kind:"article",entry_id:18,book:"genesis",chapter:1,label:"Fixture article"},
        {kind:"commentary",entry_id:22,book:"genesis",chapter:1,verse:1,label:"Fixture commentary"},
      ].filter(row=>info.p_type==="all"||info.p_type===row.kind));
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4567,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4574",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});




let browser;
try {
let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
 ownerPublished=false;ownerBio="Synthetic private draft";profileWrites=0;
 const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme,serviceWorkers:"block"});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const p=await c.newPage();p.setDefaultTimeout(12000);
 const globalRail=p.locator("[data-global-navigation]:visible");
 const projectRail=p.locator(width<1280?'[data-project-navigation="compact"]:visible':'[data-project-rail]:visible');
 const check=async(kind)=>{
  if(kind==="global"){try{await globalRail.first().waitFor();}catch(e){console.log("DIAGNOSTIC",await p.evaluate(()=>({path:location.pathname,markers:[...document.querySelectorAll("[data-global-navigation],.dx-project-layout")].map(el=>({class:el.className,hidden:el.hidden,display:getComputedStyle(el).display,rect:el.getBoundingClientRect().toJSON(),anc:[...function*(e){for(let x=e.parentElement;x;x=x.parentElement)yield x;}(el)].slice(0,7).map(x=>({tag:x.tagName,hidden:x.hidden,style:x.getAttribute("style"),display:getComputedStyle(x).display,ariaHidden:x.getAttribute("aria-hidden")}))}))})));throw e;}assert.equal(await globalRail.count(),1);assert.equal(await projectRail.count(),0);}
  if(kind==="project"){await projectRail.first().waitFor();assert.equal(await projectRail.count(),1);assert.equal(await globalRail.count(),0);}
  if(kind==="home"){await p.getByRole("heading",{name:"Write Bible commentary beside the text.",exact:true}).waitFor();assert.equal(await globalRail.count(),0);}
  if(kind!=="home"){
   await p.locator("[data-project-books-trigger]:visible").first().waitFor();
   assert.equal(await p.locator("[data-site-only-navigation]:visible").count(),0,"no duplicated navigation");
   assert.equal(await p.locator("[data-project-books-trigger]:visible").count(),1,"one header book picker");
  }
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"no horizontal overflow");
 };
 await p.goto(base);await check("home");
 for(const path of ["/browse","/read/genesis/1","/login","/help/user-guide","/legal/terms"]){
  await p.goto(base+path);await check("global");
  assert.equal(await p.getByRole("link",{name:"Search fixture",exact:true}).count(),0,"no guest project data");
 }
 await p.goto(base+"/browse");await p.reload();await check("global");
 if(width<1280){await p.locator("details[data-global-nav-mobile] summary").press("Enter");await p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true}).waitFor();assert.equal(await p.getByRole("link",{name:"Projects",exact:true}).count(),0);await p.keyboard.press("Escape");}
 await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 for(const path of ["/projects","/projects/new","/settings","/profile"]){await p.goto(base+path);await check("global");}
 await p.goto(base+"/settings");await check("global");
 const tabs=p.getByRole("tablist",{name:"Settings sections"});await tabs.waitFor();
 const nameField=p.getByLabel("Full name",{exact:true});await nameField.waitFor();await nameField.fill("Unsubmitted text");
 const accountTab=tabs.getByRole("tab",{name:"Account"});await accountTab.focus();await accountTab.press("ArrowRight");
 assert.equal(await tabs.getByRole("tab",{name:"Help"}).getAttribute("aria-selected"),"true");
 await p.getByRole("link",{name:"User Guide",exact:true}).waitFor();assert.equal(await nameField.isVisible(),false);
 await tabs.getByRole("tab",{name:"Legal"}).click();await p.getByRole("tabpanel",{name:"Legal"}).getByRole("link",{name:"Privacy Policy",exact:true}).waitFor();
 await accountTab.click();assert.equal(await nameField.inputValue(),"Unsubmitted text");
 await p.getByRole("main").getByRole("button",{name:"Log out",exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.goto(base+"/profile/view");await p.getByText(/Private preview/).waitFor();await p.getByText("Synthetic private draft",{exact:true}).waitFor();
 assert.equal(await p.getByText("sample@example.test",{exact:true}).count(),0);
 await p.getByRole("link",{name:"Edit",exact:true}).click();await p.getByLabel("Display name",{exact:true}).waitFor();
 await p.getByRole("link",{name:"Back to Profile",exact:true}).click();await p.getByText(/Private preview/).waitFor();
 await p.getByRole("link",{name:"Edit",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile");await p.locator('textarea[name="bio"]').fill("Updated synthetic private draft");await p.getByRole("button",{name:"Save profile",exact:true}).click();await p.waitForURL(url=>url.pathname==="/profile/view");await p.getByText("Updated synthetic private draft",{exact:true}).waitFor();assert.equal(profileWrites,1);assert.equal(ownerPublished,false);
 const guest=await browser.newContext({viewport:{width,height:860}});await guest.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 const other=await guest.newPage();other.setDefaultTimeout(12000);await other.goto(base+"/people/fixture-author");assert.equal(await other.getByText("Synthetic private draft",{exact:true}).count(),0);assert.equal(await other.getByRole("link",{name:"Edit",exact:true}).count(),0);
 ownerPublished=true;await p.goto(base+"/profile/view");await p.waitForURL(url=>url.pathname==="/people/fixture-author");await p.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();await p.getByRole("link",{name:"Edit",exact:true}).waitFor();
 await other.goto(base+"/people/fixture-author");await other.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();assert.equal(await other.getByRole("link",{name:"Edit",exact:true}).count(),0);
 await guest.addCookies([{name:"sb-127-auth-token",value:session(christian),url:base}]);await other.reload();await other.getByRole("heading",{name:"Fixture Author",exact:true}).waitFor();assert.equal(await other.getByRole("link",{name:"Edit",exact:true}).count(),0);
 await guest.close();ownerPublished=false;
 await p.goto(base+"/projects/search-fixture");await p.getByRole("heading",{name:"Search fixture",exact:true}).waitFor();await check("project");
 await p.reload();await check("project");
 if(width<1280){await p.locator('details[data-project-navigation="compact"] summary').press("Enter");}
 const pn=p.getByRole("navigation",{name:"In this project"}).filter({visible:true});
 assert.equal(await pn.getByRole("link",{name:"Settings",exact:true}).getAttribute("href"),"/settings");
 assert.equal(await pn.getByRole("link",{name:"Profile",exact:true}).getAttribute("href"),"/profile/view");
 const projectsLink=pn.getByRole("link",{name:"Projects",exact:true});
 assert.equal(await projectsLink.getAttribute("href"),"/projects");
 const projectNav=p.getByRole("navigation",{name:"In this project"}).filter({visible:true});
 const navStyle=link=>link.locator(".dx-nav-label").evaluate(el=>({color:getComputedStyle(el).color,weight:getComputedStyle(el).fontWeight}));
 const activeStyle=await navStyle(projectsLink);
 const inactiveStyle=await navStyle(projectNav.getByRole("link",{name:"Editor",exact:true}));
 assert.equal(activeStyle.weight,"500");
 assert.equal(inactiveStyle.weight,"400");
 assert.notEqual(activeStyle.color,inactiveStyle.color);
 await projectsLink.click();await p.getByRole("heading",{name:"Projects",exact:true}).waitFor();await check("global");
 if(width<1280){await p.locator("details[data-global-nav-mobile] summary").press("Enter");await p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true}).waitFor();}
 const research=p.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true}).getByRole("link",{name:"Research",exact:true});
 await research.focus();await p.keyboard.press("Enter");
 await p.getByRole("heading",{name:"Browse texts",exact:true}).waitFor();await check("global");
 await p.goto(base+"/projects/unauthorized-fixture");await check("global");
 console.log(width,colorScheme,"global/authorized/guest navigation, refresh and transition PASS");
 await c.close();
}
}finally{await browser?.close();app.kill();api.close();}
