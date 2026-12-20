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
    case "public_profile_drafts": return send(accounts[id]?[{public_name:"Fixture Author",handle:null,bio:"",status:"",religion:accounts[id],show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:false,publication_consent_at:null,author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,search_discoverable:false}]:[]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role}]:[]);
    case "projects": return send(authorized?[project]:[]);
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
    case "read_public_profile": return send({public_name:"Fixture Author",handle:"fixture-author",bio:"Synthetic author biography",status:"",image_data:null,author_url:"",organization_name:"",organization_url:"",religion:"Judaism",denomination:"",project_titles:[],interests:[],primary_language:"en"});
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
const port=process.env.DRASHX_TEST_PORT??"4572",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});



let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"],[1280,"dark"]]){
  const c=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme,serviceWorkers:"block"});
  await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(10000);
  const inspect=async(name)=>{
   const checks=await p.locator("select:visible").evaluateAll(es=>es.map(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect();return {label:el.name||el.getAttribute("aria-label")||el.closest("label")?.textContent?.slice(0,40),appearance:s.appearance,chevron:s.backgroundImage,position:s.backgroundPosition,padding:s.paddingInlineEnd,height:r.height,right:r.right,left:r.left,multiple:el.multiple}}));
   assert(checks.length>0,name+" has native select");
   assert(checks.every(x=>x.appearance==="none"&&x.chevron.includes("data:image/svg+xml")&&parseFloat(x.padding)>=26&&x.height>=44&&!x.multiple),JSON.stringify(checks));
   assert(checks.every(x=>x.left>=-1&&x.right<=width+1),JSON.stringify(checks));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+" no overflow");
   const dark=colorScheme==="dark"? "%23c3c8d7":"%23424754";assert(checks.every(x=>x.chevron.includes(dark)),JSON.stringify(checks));
   await p.evaluate(()=>document.documentElement.dir="rtl");
   const rtl=await p.locator("select:visible").evaluateAll(es=>es.map(el=>({position:getComputedStyle(el).backgroundPosition,dir:getComputedStyle(el).direction})));
   assert(rtl.every(x=>x.dir==="rtl"&&!x.position.includes("100%")),JSON.stringify(rtl));
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+" no RTL overflow");
   await p.evaluate(()=>document.documentElement.removeAttribute("dir"));
   console.log(width,colorScheme,name,checks.length,"native dropdowns PASS");
  };
  await p.goto(base+"/profile");await p.getByRole("heading",{name:"Profile",exact:true}).waitFor();
  await p.getByText("More profile details",{exact:true}).click();await p.getByText("Religion and project visibility",{exact:true}).click();
  const language=p.locator('select[name="primary_language"]');
  await language.selectOption("en");assert.equal(await language.inputValue(),"en");if(width>=768){await language.focus();await p.keyboard.press("ArrowDown");assert.notEqual(await language.inputValue(),"en","native keyboard selection");}
  await inspect("profile");
  await p.goto(base+"/projects/search-fixture/export");await p.getByRole("heading",{name:"Export",exact:true}).waitFor();
  const bookFilter=p.locator("select.dx-select-filter:visible").first();await bookFilter.selectOption("commentary");assert.equal(await bookFilter.inputValue(),"commentary");await bookFilter.selectOption("all");
  await inspect("book picker");
  await p.getByText("Articles to export",{exact:false}).first().click();
  await inspect("article pickers");
  await p.getByText("Text settings",{exact:true}).click();await inspect("text settings");
  await p.getByText("Book Layout",{exact:true}).click();await inspect("book layout");
  await p.getByText("Credits",{exact:true}).click();await p.getByRole("button",{name:"Add Credit",exact:true}).click();await p.getByRole("list",{name:"Credits in print order"}).locator("select").first().selectOption("other");await inspect("credits");
  await p.goto(base+"/projects/search-fixture/commentary/joel/3");await p.getByRole("button",{name:/Open commentary for/}).first().click();
  await p.getByRole("button",{name:"Add commentary",exact:true}).filter({visible:true}).first().click();
  const advanced=p.getByText("Advanced",{exact:true}).filter({visible:true});if(await advanced.count()){await advanced.click();const type=p.locator('select[name="style"]:visible');await type.selectOption("callout");assert.equal(await type.inputValue(),"callout");await inspect("commentary advanced");}
  await c.close();
 }
 const c=await browser.newContext({viewport:{width:390,height:860},forcedColors:"active"});
 await c.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:"sb-127-auth-token",value:session(jewish),url:base}]);
 const p=await c.newPage();await p.goto(base+"/profile");await p.getByRole("heading",{name:"Profile",exact:true}).waitFor();await p.getByText("More profile details",{exact:true}).click();
 assert.equal(await p.locator('select[name="primary_language"]').evaluate(el=>getComputedStyle(el).appearance),"auto");
 console.log("Forced-colors native picker preserved.");await c.close();
}finally{await browser?.close();app.kill();api.close();}
