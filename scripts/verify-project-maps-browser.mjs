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
const [jewish,christian,admin]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}

const writingQueries=[];
let maps=[], mapGate=true, loseReply=false;
const publicId='a1500000-0000-4000-8000-000000000001',announcementId='a1500000-0000-4000-8000-000000000002';
let enabled=true,visible=true,entries=[],following=new Set();
const publication={enabled:true,published:true,public_id:publicId,revision:1,current_title:'Search fixture',current_about:'Public description',current_icon:null,published_title:'Search fixture',published_about:'Public description',published_icon:null};

const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01",description:"Public description",updated_at:"2026-01-01"};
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
    case "project_maps_available": return send(authorized&&mapGate);
    case "list_project_maps": return send(authorized&&mapGate?maps:null);
    case "save_project_map": {const chunks=[];for await(const chunk of req)chunks.push(chunk);const x=JSON.parse(Buffer.concat(chunks));if(id!==jewish||!mapGate)return send({code:"42501"},403);const old=maps.find(m=>m.id===x.p_id);if(x.p_id&&(!old||old.revision!==x.p_revision))return send({code:"40001"},400);if(x.p_delete){maps=maps.filter(m=>m.id!==x.p_id);return send(old);}const result={id:x.p_id??crypto.randomUUID(),title:x.p_title,document:x.p_doc,revision:x.p_revision+1};maps=[result,...maps.filter(m=>m.id!==result.id)];if(loseReply){loseReply=false;return send({message:"Lost"},500);}return send(result);}
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_documents": return send(fixturePublication);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-20.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send([]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role,access_level:id===admin?"admin":null,permissions:[]}]:[]);
    case "projects": return send(authorized&&(!params.has("slug")||params.get("slug")==="eq."+project.slug)?[project]:[]);
    case "project_verse_numbering": return send([]);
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
    case "commentaries": return send(authorized?[{id:22,verse_id:301,title:"בְּרֵאשִׁית λόγος Fixture commentary",kind:"note",body:"The matching private commentary. בְּרֵאשִׁית λόγος %_",sort_order:0,author_id:jewish,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:3,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
    case "read_published_project": return send(visible?{public_id:publicId,title:project.title,about:project.description,badge:null,start_date:"2026-01-01",collaborator_count:2,progress:null,show_public_works:false}:null);
    case "my_project_publication": return send(id===jewish?publication:null);
    case "read_project_community": return send(enabled&&visible?{announcements:entries.filter(e=>e.active).map(({id,title,body,updated_at})=>({id,title,body,updated_at})),can_follow:!!accounts[id],following:following.has(id)}:null);
    case "my_project_community": return send(enabled&&(id===jewish||id===admin)?{published:visible,announcements:entries}:null);
    case "set_project_following": {let raw='';for await(const c of req)raw+=c;const v=JSON.parse(raw);if(!enabled||!visible||!accounts[id]||v.p_public_id!==publicId)return send(false);if(v.p_follow)following.add(id);else following.delete(id);return send(true);}
    case "set_project_announcement": {let raw='';for await(const c of req)raw+=c;const v=JSON.parse(raw);if((id!==jewish&&id!==admin)||!enabled)return send(false);if(v.p_mode==='delete'){entries=[];return send(true);}if(!visible)return send(false);entries=[{id:announcementId,title:v.p_title,body:v.p_body,updated_at:new Date().toISOString(),revision:(entries[0]?.revision??0)+1,active:true}];return send(true);}
    case "link_share_available": return send(authorized);
    case "work_publication_available": return send(false);
    case "my_link_share": return send(id===jewish?{enabled:true,can_author:true,can_owner:true,state:"none",revision:0,id:null,visible:false,source_changed:false,source_hash:"a".repeat(64),source:{title:"Fixture article",body:"The matching private article.",reference:"Joel 3",footnotes:[]},snapshot:null}:null);
    case "accept_project_invite": return send(null);
    case "read_public_profile": return send(null);
    case "search_public_profiles": return send([]);
    case "search_project_writing": {
      const chunks=[];
      for await(const chunk of req) chunks.push(chunk);
      const info=JSON.parse(Buffer.concat(chunks));
      writingQueries.push({id,slug:info.p_slug,query:info.p_query,type:info.p_type});
      if(!authorized || info.p_slug!==project.slug) return send([]);
      return send([
        {kind:"article",entry_id:18,book:"joel",chapter:3,label:"Fixture article"},
        {kind:"commentary",entry_id:22,book:"joel",chapter:3,verse:1,label:"בְּרֵאשִׁית λόγος Fixture commentary"},
      ].filter(row=>(info.p_type==="all"||info.p_type===row.kind)&&(row.label+(row.kind==="commentary"?" The matching private commentary %_":" The matching private article")).includes(info.p_query)));
    }
    default:return send([]);
  }
});
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||4657,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4674",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  cwd:process.env.DRASHX_TEST_APP_ROOT??process.cwd(),
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PROJECT_MAPS_ENABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});





let browser;
try {
 let ready=false;for(let i=0;i<80&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?[...bundled.args.filter(arg=>!/^--(?:in-process-gpu|use-gl=|use-angle=|enable-unsafe-swiftshader)/.test(arg)),"--disable-gpu","--disable-software-rasterizer"]:bundled.args});
 for(const width of [320,390,768,1280]){
  maps=[];mapGate=true;
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});
  await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());await c.addCookies([{name:'sb-127-auth-token',value:session(jewish),url:base}]);
  const p=await c.newPage();p.setDefaultTimeout(20000);const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(base+'/projects/search-fixture/maps');await p.getByRole('heading',{name:'Project maps'}).waitFor();
  assert.equal(await p.getByRole('heading',{name:/^Points|Travel routes/}).count(),0,'no headings for an empty list');await p.getByRole('button',{name:'New map',exact:true}).click();assert(await p.getByLabel('Map title').evaluate(e=>e===document.activeElement),'the title takes focus');await p.getByRole('button',{name:'Cancel',exact:true}).click();await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='New map');await p.getByRole('button',{name:'New map',exact:true}).click();await p.getByLabel('Map title').fill('Private map α');
  await p.getByRole('searchbox',{name:'Find a place'}).fill('Capernaum');await p.getByRole('button',{name:'Add all shown candidates'}).click();
  assert(await p.getByRole('heading',{name:'Points (2)',exact:true}).count());
  await p.getByText('Add by coordinates',{exact:true}).click();await p.locator('details').filter({has:p.getByText('Add by coordinates',{exact:true})}).getByLabel('Label',{exact:true}).fill('My candidate');await p.getByLabel('Latitude',{exact:true}).fill('31.5');await p.getByLabel('Longitude',{exact:true}).fill('35.2');await p.getByRole('button',{name:'Add point',exact:true}).click();
  await p.getByRole('heading',{name:'Points (3)',exact:true}).waitFor();await p.getByRole('button',{name:'Undo edit'}).click();
  // #493: drop a pin on the map, name it, drag it, and undo each step.
  const map=p.getByRole('application',{name:/^Project map, locations and illustrative routes/});await p.getByRole('button',{name:'Drop pin'}).click();await map.scrollIntoViewIfNeeded();const frame=await map.boundingBox();await map.click({position:{x:frame.width*.25,y:frame.height*.25}});
  await p.getByRole('heading',{name:'Points (3)',exact:true}).waitFor();const pin=map.locator('g[data-point]').last(),before=await pin.getAttribute('transform');await p.getByLabel('Point label').fill('Dropped pin');
  const from=await pin.boundingBox();await p.mouse.move(from.x+from.width/2,from.y+from.height/2);await p.mouse.down();await p.mouse.move(from.x+from.width/2+30,from.y+from.height/2+20,{steps:5});await p.mouse.up();assert.notEqual(await pin.getAttribute('transform'),before);
  await p.getByRole('button',{name:'Undo edit'}).click();assert.equal(await pin.getAttribute('transform'),before);assert.equal(await p.getByLabel('Point label').inputValue(),'Dropped pin');
  await p.getByRole('button',{name:'Undo edit'}).click();await p.getByRole('button',{name:'Undo edit'}).click();
  // #494: names on the map, saved with it.
  await p.getByRole('button',{name:'Names on map'}).click();assert.equal(await p.getByRole('button',{name:'Names on map'}).getAttribute('aria-pressed'),'true');
  await p.getByRole('heading',{name:'Points (2)',exact:true}).waitFor();
  await p.getByText('Add illustrative route',{exact:true}).click();await p.getByLabel('Route title').fill('Illustrative journey');const candidates=p.getByRole('button',{name:/Capernaum:/});assert.equal(await candidates.count(),2);await candidates.first().click();await candidates.last().click();await p.getByRole('button',{name:'Add route',exact:true}).click();
  const svg=p.getByRole('application',{name:/^Project map, locations and illustrative routes/});assert(await svg.locator('polyline').count()>0);
  const vb=await svg.getAttribute('viewBox');
  if(width<768){await svg.scrollIntoViewIfNeeded();const box=await svg.boundingBox();const client=await c.newCDPSession(p);const x=box.x+box.width/2,y=box.y+box.height/2;await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x-15,y,id:1},{x:x+15,y,id:2}]});await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-35,y,id:1},{x:x+35,y,id:2}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.notEqual(await svg.getAttribute('viewBox'),vb);await svg.focus();await p.keyboard.press('0');}
  await svg.focus();await p.keyboard.press('+');assert.notEqual(await svg.getAttribute('viewBox'),vb);await p.keyboard.press('0');
  await p.getByRole('button',{name:'Save map'}).click();await p.getByText('Map saved',{exact:true}).waitFor();await p.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Edit map');assert.equal(maps.length,1);assert.equal(maps[0].document.routes.length,1);assert.equal(maps[0].document.display,'labels');
  await p.reload();await p.getByRole('button',{name:'Edit map'}).waitFor();assert.equal(await p.getByRole('heading',{name:'Points (2)',exact:true}).count(),1);
  await p.getByRole('button',{name:'Duplicate'}).click();await p.getByRole('button',{name:'Save map'}).click();await p.getByText('Map saved',{exact:true}).waitFor();assert.equal(maps.length,2);
  await p.getByRole('button',{name:'Delete',exact:true}).click();await p.getByRole('dialog').waitFor();await p.keyboard.press('Escape');assert.equal(maps.length,2);await p.getByRole('button',{name:'Delete',exact:true}).click();await p.getByRole('dialog').getByRole('button',{name:'Delete map'}).click();await p.getByText('Map deleted',{exact:true}).waitFor();assert.equal(maps.length,1);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);await p.screenshot({path:'/tmp/drashx-project-map-'+width+'.png'});await c.close();console.log(width+'px create/disputed candidates, custom undo, route/zoom/reset, save/reopen/duplicate/delete PASS');
 }
 // Gather places on the research map and save them to a project (#724).
 for(const width of [320,390,768,1280]){
  maps=[];mapGate=true;loseReply=false;
  const c=await browser.newContext({viewport:{width,height:860},hasTouch:width<768,isMobile:width<768,colorScheme:width===390?'dark':'light',serviceWorkers:'block'});await c.route('**/*',r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const p=await c.newPage(),errors=[];p.setDefaultTimeout(20000);p.on('pageerror',e=>errors.push(e.message));
  const find=async name=>{const box=p.getByRole('searchbox',{name:'Find a place'});await box.fill(name);await box.press('Enter');await p.getByRole('region',{name:'Map place list'}).getByRole('button',{name:new RegExp('^'+name+' ')}).first().click();await p.getByRole('region',{name:'Selected place'}).getByRole('heading',{name}).waitFor();};
  await p.goto(base+'/research/maps-timelines');await p.getByRole('heading',{name:'Maps and timelines'}).waitFor();assert.equal(await p.getByRole('region',{name:'Added places'}).count(),0);
  await find('Capernaum');const add=p.getByRole('button',{name:'Add Tell Hum to your map'}),hit=await add.boundingBox();const name=await p.getByRole('region',{name:'Selected place'}).getByText('Tell Hum',{exact:true}).boundingBox();assert(hit.width>=44&&hit.height>=44&&hit.y<name.y+name.height&&hit.x>name.x+20,'beside the name');await add.click();assert.equal(await add.getAttribute('aria-pressed'),'true');
  await find('Jericho');await p.getByRole('region',{name:'Selected place'}).getByRole('button',{name:/^Add .* to your map$/}).first().click();
  const added=p.getByRole('region',{name:'Added places'});await added.getByText('Added places (2)').click();
  assert.equal(await p.locator('svg[data-zoom] [data-added]').count(),2,'both stay on the map');
  // One press brings every added place into view (#724).
  {const map=p.getByRole('application',{name:/Map of possible modern locations/}),inView=()=>map.evaluate(svg=>{const box=svg.getBoundingClientRect(),dots=[...svg.querySelectorAll('g[data-added]')].map(el=>el.lastElementChild.getBoundingClientRect());return dots.filter(d=>d.left>=box.left&&d.right<=box.right&&d.top>=box.top&&d.bottom<=box.bottom).length;});
   await added.getByRole('button',{name:'Show all',exact:true}).click();for(let i=0;i<20&&await inView()!==2;i++)await sleep(100);assert.equal(await inView(),2);}
  await added.getByRole('button',{name:'Remove Capernaum: Tell Hum'}).click();await added.getByText('Added places (1)').waitFor();await added.getByRole('button',{name:'Undo'}).click();await added.getByText('Added places (2)').waitFor();
  // Signed out: nothing is lost by signing in.
  await added.getByRole('button',{name:'Save to project'}).click();const dialog=p.getByRole('dialog',{name:'Save to project'});assert.match(await dialog.getByRole('link',{name:'Sign in'}).getAttribute('href'),/next=\/research\/maps$/);await p.keyboard.press('Escape');await dialog.waitFor({state:'detached'});
  await c.addCookies([{name:'sb-127-auth-token',value:session(jewish),url:base}]);await p.reload();await added.getByText('Added places (2)').waitFor();
  await added.getByRole('button',{name:'Save to project'}).click();await dialog.getByRole('combobox',{name:'Project'}).waitFor();
  assert.equal(await dialog.getByRole('button',{name:'Save map'}).isDisabled(),true);await dialog.getByLabel('Map name').fill('Galilee');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.screenshot({path:'/tmp/drashx-save-map-'+width+'.png'});
  // The save lands but its answer is lost: the places stay, and trying again does not make a second map.
  loseReply=true;await dialog.getByRole('button',{name:'Save map'}).click();await dialog.getByText(/not saved\. Your places are still here/).waitFor();assert.equal(maps.length,1);
  await dialog.getByRole('button',{name:'Save map'}).click();await p.getByRole('link',{name:'Open map'}).waitFor();assert.equal(maps.length,1);assert.equal(maps[0].title,'Galilee');assert.deepEqual(maps[0].document.points.map(x=>x.kind),['catalog','catalog']);
  assert.equal(await added.count(),0);await p.getByRole('link',{name:'Open map'}).click();await p.getByRole('heading',{name:'Points (2)',exact:true}).waitFor();
  assert.deepEqual(errors,[]);await c.close();console.log(width+'px gather, undo, sign in, save, lost answer and retry, open in project PASS');
 }
 // A viewer has no project to save to.
 {const c=await browser.newContext({viewport:{width:390,height:850}});await c.addCookies([{name:'sb-127-auth-token',value:session(christian),url:base}]);const p=await c.newPage();await p.goto(base+'/research/maps-timelines?place=place-e8580642996e05d0e06de50b');await p.getByRole('button',{name:/^Add .* to your map$/}).click();await p.getByRole('button',{name:'Save to project'}).click();await p.getByText(/no project you can add a map to/).waitFor();await c.close();}
 const viewer=await browser.newContext({viewport:{width:390,height:850}});await viewer.addCookies([{name:'sb-127-auth-token',value:session(christian),url:base}]);const v=await viewer.newPage();await v.goto(base+'/projects/search-fixture/maps');await v.getByRole('heading',{name:'Project maps'}).waitFor();assert.equal(await v.getByRole('button',{name:'Edit map'}).count(),0);mapGate=false;await v.reload();assert.equal(await v.getByRole('heading',{name:'Project maps'}).count(),0);await viewer.close();
 const outsider=await browser.newContext();await outsider.addCookies([{name:'sb-127-auth-token',value:session(admin),url:base}]);const o=await outsider.newPage();await o.goto(base+'/projects/search-fixture/maps');assert.equal(await o.getByRole('heading',{name:'Project maps'}).count(),0);await outsider.close();console.log('Read-only, feature gate off and outsider isolation PASS');
} finally {await browser?.close();app.kill();api.close();}
