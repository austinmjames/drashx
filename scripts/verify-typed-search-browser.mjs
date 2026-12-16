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
const [jewish,christian,other]=Object.keys(accounts);
const makeUser=id=>({id,email:"sample@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}});
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){
  const exp=Math.floor(Date.now()/1000)+3600;
  return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:makeUser(id)});
}
const project={id:10,slug:"search-fixture",title:"Search fixture",owner_id:jewish,created_at:"2026-01-01"};
const api=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost");
  let id;
  try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;}catch{}
  const authorized=id===jewish;
  const params=path.searchParams;
  const n=Number(params.get("number")?.slice(3)) || Number(params.get("chapter_id")?.slice(3)) || 1;
  function send(data,status=200){
    if(req.headers.accept?.includes("object")&&Array.isArray(data)) data=data[0]??null;
    res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));
  }
  switch(path.pathname.split("/").at(-1)){
    case "user": return accounts[id]?send(makeUser(id)):send({message:"Not signed in"},401);
    case "profiles": return send(accounts[id]?[{id,full_name:"Fixture Account",details_prompted_at:"2026-01-01"}]:[]);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version:slug==="privacy"?"2026-12-15.1":"2026-12-14.2"})));
    case "public_profile_drafts": return send(accounts[id]?[{religion:accounts[id],search_discoverable:false}]:[]);
    case "project_members": return send(authorized?[{project_id:10,user_id:id,role:"viewer"}]:[]);
    case "projects": return send(authorized?[project]:[]);
    case "books": return send([params.get("slug")==="eq.genesis"||params.get("osis_code")==="eq.Gen"?{id:1,work_id:1}:null].filter(Boolean));
    case "chapters": return send([{id:n,number:n}]);
    case "verses": return send(Array.from({length:25},(_,i)=>({id:n*100+i+1,number:i+1,osis_id:`Gen.${n}.${i+1}`,original_text:"בראשית",verse_translations:[{body:"Sample verse text "+(i+1),translation_id:1}]})));
    case "work_base_translations": return send([{translation_id:1}]);
    case "commentaries": return send(authorized?[{id:22,verse_id:101,title:"Fixture commentary",kind:"note",body:"The matching private commentary.",author_id:id,project_commentary_discussions:[],commentary_footnotes:[]}]:[]);
    case "chapter_intro_articles": return send(authorized?[{id:18,scope:"chapter",book_id:null,section_id:null,chapter_id:1,project_id:10,title:"Fixture article",body:"The matching private article.",body_doc:null,position:0}]:[]);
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
api.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(api,"listening");
const port=process.env.DRASHX_TEST_PORT??"4530",base="http://127.0.0.1:"+port;
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"dev","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+api.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++) {try {ready=(await fetch(base,{signal:AbortSignal.timeout(15000)})).ok;}catch{await sleep(200);}}
  assert(ready);
  browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
  for(const [width,theme,id,book,collection] of [
    [320,"dark",null,"Genesis","Hebrew Bible"],[390,"light",jewish,"Bereishit","Tanakh"],
    [768,"dark",christian,"Genesis","Old Testament"],[1280,"light",other,"Genesis","Hebrew Bible"],
  ]) {
    const ctx=await browser.newContext({viewport:{width,height:880},hasTouch:width<768,colorScheme:theme});
    if(id)await ctx.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);
    const page=await ctx.newPage();
    page.setDefaultTimeout(17000);
    const errors=[];page.on("pageerror",e=>errors.push(page.url()+": "+e.message));
    await page.goto(base);
    const search=page.getByRole("search",{name:"DrashX search"});
    const input=search.getByRole("combobox",{name:"Search DrashX"});
    const type=search.getByRole("combobox",{name:"Search type"});
    await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
    await page.goto(base+"/browse");
    if(id===jewish || id===christian) {
      const root=id===jewish?"Judaism":"Christianity";
      await page.getByRole("list",{name:root+" collections",exact:true}).waitFor();
      await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"All religions",exact:true}).click();
    }
    await page.getByRole("list",{name:"Religions",exact:true}).getByRole("link",{name:"Judaism",exact:true}).click();
    await page.getByRole("link",{name:"Tanakh",exact:true}).last().click();
    await page.getByRole("link",{name:"Torah",exact:true}).last().click();
    await page.getByRole("link",{name:"Bereishit",exact:true}).click();
    const bereishit=page.getByRole("list",{name:"Chapters"}).getByRole("link",{name:"Bereishit chapter 2",exact:true});
    const bookTarget=await bereishit.getAttribute("href");
    assert.equal(bookTarget,"/read/genesis/2");
    const oldMeta=await page.locator('link[rel="canonical"]').getAttribute("href");
    assert.match(oldMeta,/\/browse\/tanakh\/torah\/genesis$/);
    await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"Christianity",exact:true}).click();
    await page.getByRole("link",{name:"Old Testament",exact:true}).last().click();
    await page.getByRole("link",{name:"Genesis",exact:true}).click();
    assert.equal(await page.getByRole("link",{name:"Genesis chapter 2",exact:true}).getAttribute("href"),bookTarget);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),oldMeta);
    assert(await page.getByRole("navigation",{name:"Filter by religion"}).getByRole("link",{name:"All religions"}).evaluate(link=>link.getBoundingClientRect().height>=44));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

    assert.equal(await search.count(),1);
    assert.deepEqual(await type.locator("option").allTextContents(),["Search all","Verse","Article","Commentary","Users"]);
    assert(await type.evaluate(el=>el.offsetWidth>=44 && el.offsetHeight>=44));
    const start=id===jewish?"/projects/search-fixture/commentary":"/read";
    await page.goto(base+start+"/genesis/1");
    await page.getByPlaceholder(book+" 1",{exact:true}).waitFor();
    const chapter=page.locator("[data-reader-chapter][data-chapter='1']");
    await chapter.getByRole("heading",{name:book+" 1",exact:true}).waitFor();
    await chapter.getByText(collection,{exact:true}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Reader options",exact:true}).count(),1);
    await page.getByRole("button",{name:"Reader options",exact:true}).click();
    await page.getByRole("dialog",{name:"Reader options"}).waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog",{name:"Reader options"}).waitFor({state:"hidden"});
    if(width<768) {
      const read=page.getByRole("navigation",{name:"Mobile navigation"}).getByRole("button",{name:"Read",exact:true});
      await read.tap();
      const picker=page.getByRole("dialog");
      if(id===jewish) {
        await picker.getByRole("heading",{name:"Judaism",exact:true}).waitFor();
        await picker.getByRole("button",{name:"All religions",exact:true}).tap();
        await picker.getByRole("heading",{name:"All religions",exact:true}).waitFor();
        await picker.getByRole("button",{name:"Christianity",exact:true}).tap();
        await picker.getByRole("button",{name:"Old Testament",exact:true}).tap();
        await picker.getByRole("button",{name:"Genesis",exact:true}).tap();
      } else {
        await picker.getByRole("button",{name:"Judaism",exact:true}).tap();
        await picker.getByRole("button",{name:"Tanakh",exact:true}).tap();
        await picker.getByRole("button",{name:"Torah",exact:true}).tap();
        await picker.getByRole("button",{name:"Bereishit",exact:true}).tap();
      }
      await page.getByRole("dialog").getByRole("button",{name:"Chapter 2",exact:true}).tap();
    } else await page.goto(base+start+"/genesis/2");
    await page.waitForURL("**/genesis/2");
    await page.getByPlaceholder(book+" 2",{exact:true}).waitFor();
    assert.equal(await page.locator("[data-reader-chapter][data-chapter='2']").getByText(collection,{exact:true}).count(),0);
    await input.fill("Gen 1:1");
    const options=search.getByRole("listbox",{name:"Search results"}).getByRole("option");
    await options.filter({hasText:"Sample Reader"}).waitFor();
    const shown=await options.allTextContents();
    assert.match(shown[0],new RegExp(book+" 1:1"));
    assert.match(shown.at(-1),/Sample Reader/);
    assert(shown.length<=4);
    assert(await options.evaluateAll(rows=>rows.every(row=>row.getBoundingClientRect().height>=44)));
    if(id===jewish){
      assert.match(shown[1],/Fixture article/);
      assert.match(shown[2],/Fixture commentary/);
      if(process.env.DRASHX_SEARCH_SHOTS)await page.screenshot({path:process.env.DRASHX_SEARCH_SHOTS+"/typed-search-phone.png"});
    }
    const bounds=await input.evaluate(el=>({x:el.getBoundingClientRect().x,width:el.getBoundingClientRect().width,font:parseFloat(getComputedStyle(el).fontSize)}));
    assert(bounds.width>=100&& (width>=768||bounds.font>=16),JSON.stringify(bounds));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await input.press("ArrowDown");
    await input.press("Enter");
    await page.waitForURL(/genesis\/1\?v=1/);
    await type.selectOption("verse");
    await input.fill("mercy");
    await options.nth(3).waitFor();
    assert.equal(await options.count(),4);
    await input.fill("not-a-corpus-match-zzzz");
    await search.getByRole("status").filter({hasText:"No matches found."}).waitFor();
    await input.press("Escape");
    if (id===jewish){
      await type.selectOption("article");
      await input.fill("fixture");
      await options.getByText("Fixture article",{exact:true}).click();
      await page.waitForURL("**/introductions/18");
      await page.getByText("Fixture article",{exact:true}).waitFor();
      await page.getByPlaceholder("Search DrashX",{exact:true}).waitFor();
      await type.selectOption("commentary");
      await input.fill("fixture");
      await options.getByText("Fixture commentary",{exact:true}).click();
      await page.waitForURL(/commentary=22#commentary-22/);
      const commentary = page.getByRole("dialog",{name:"Commentary"});
      await commentary.getByText("Fixture commentary",{exact:true}).waitFor();
      await commentary.getByRole("button",{name:"Close commentary"}).click();
      await commentary.waitFor({state:"hidden"});
    }
    await type.selectOption("users");
    await input.fill("sample");
    await options.getByText("Sample Reader",{exact:true}).waitFor();
    assert.equal(await options.count(),1);
    assert.deepEqual(errors,[]);
    await ctx.close();
    console.log(width+"px "+theme+": one search, live passage, typed ranking, naming, reader controls and keyboard/touch verified.");
  }
  const scrollPage=await browser.newPage({viewport:{width:390,height:790},hasTouch:true});
  await scrollPage.goto(base+"/read/genesis/1");
  await scrollPage.locator("[data-reader-chapter][data-chapter='1']").waitFor();
  await scrollPage.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const nextChapter=scrollPage.locator("[data-reader-chapter][data-chapter='2']");
  await nextChapter.waitFor();
  await nextChapter.evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-66));
  await scrollPage.getByPlaceholder("Genesis 2",{exact:true}).waitFor();
  await scrollPage.close();
  console.log("The bar follows a real scroll into the next chapter.");
} finally{await browser?.close();app.kill();api.closeAllConnections();api.close();}
