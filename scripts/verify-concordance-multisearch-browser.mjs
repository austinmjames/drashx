// Real optimized browser, offline dictionary + disposable occurrence fixture. No hosted data or writes.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";

const fixtures = {
  H7225: { id: 1, osis_id: "Gen.1.1", original_text: "בְּרֵאשִׁית", lemma:"רֵאשִׁית", work:"tanakh", language:"hbo" },
  G2424: { id: 2, osis_id: "Matt.1.1", original_text: "Ἰησοῦ", lemma:"Ἰησοῦς", work:"nt", language:"grc" },
};
let occurrenceReads=0;
const fixture=createServer(async(req,res)=>{
  const u=new URL(req.url,"http://localhost"),name=u.pathname.split("/").at(-1),eq=k=>u.searchParams.get(k)?.replace(/^eq\./,"");
  const send=(v,status=200)=>{res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(v))};
  if(u.pathname==="/auth/v1/user")return send({message:"No account"},401);
  if(name==="reader_word_reference_page"){
    let raw="";for await(const chunk of req)raw+=chunk;
    const data=JSON.parse(raw),f=fixtures[data.p_term];occurrenceReads++;
    assert.equal(data.p_kind,"strong");
    if(!f||f.language!==data.p_language||data.p_after>=f.id)return send([]);
    return send([{id:f.id,osis_id:f.osis_id,original_text:f.original_text}]);
  }
  if(name==="verse_tokens"&&eq("lexicon_id")){
    const id=eq("lexicon_id"),f=fixtures[id];
    if(!f)return send([]);
    assert.equal(eq("verses.chapters.books.works.slug"),f.work);
    assert.equal(eq("verses.chapters.books.works.language_code"),f.language);
    return send([{lexicon_id:id,lemma:f.lemma,root:null,gloss:"Synthetic indexed form"}]);
  }
  return send([]);
});
fixture.listen(0,"127.0.0.1");await once(fixture,"listening");
const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port;
const next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
let browser;
try{
 let ready=false;for(let i=0;i<100&&!ready;i++){try{ready=(await fetch(base+"/search/concordance")).ok;}catch{}if(!ready)await delay(200);}
 assert(ready);
 const post=(payload,headers={})=>fetch(base+"/api/search/concordance",{method:"POST",headers:{"content-type":"application/json",...headers},body:JSON.stringify(payload)});
 let response=await post({query:"beginning"});assert.equal(response.status,200);assert.match(response.headers.get("cache-control"),/no-store/);
 const result=await response.json();assert(result.matches.some(x=>x.id==="H7225"));assert(result.matches.length<=20);
 assert(result.matches.every(x=>!("forms" in x)&&!("definition" in x)));
 assert.equal(occurrenceReads,0,"lexical lookup must not touch the database");
 assert.equal((await post({query:"x".repeat(101)})).status,400);
 assert.equal((await post({id:"H7225",query:"beginning"})).status,400);
 assert.equal((await post({query:"beginning"},{ "sec-fetch-site":"cross-site"})).status,415);
 const exact=await(await post({id:"H 07225",after:0})).json();
 assert.equal(exact.id,"H7225");assert(exact.dictionary[0].definition);assert.equal(exact.matches[0].osisId,"Gen.1.1");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,colorScheme:scheme,serviceWorkers:"block"});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const input=page.getByRole("searchbox",{name:"Strong’s number, word or meaning"});
  const search=async term=>{await input.fill(term);await input.press("Enter");};
  const region=page.getByRole("region",{name:"Lexical matches"});
  await page.goto(base+"/search/concordance");
  await search("beginning");await page.waitForURL(/\?q=beginning/);await region.waitFor();
  await region.getByRole("link",{name:/H7225/}).first().waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
  await region.getByRole("link",{name:/H7225/}).first().click();await page.waitForURL(/\?id=H7225/);
  await page.getByRole("heading",{name:"H7225 · Hebrew Bible"}).waitFor();
  await page.getByRole("region",{name:"Dictionary entries"}).getByText(/beginning/i).first().waitFor();
  await page.getByRole("link",{name:/Genesis 1:1/}).first().waitFor();
  await page.goBack();await page.waitForURL(/\?q=beginning/);await region.waitFor();assert.equal(await input.inputValue(),"beginning");
  await search("reshit");await page.waitForURL(/\?q=reshit/);await region.getByRole("link",{name:/H7225/}).waitFor();
  await search("בראשית");await page.waitForURL(u=>u.searchParams.get("q")==="בראשית");await region.getByRole("link",{name:/H7225/}).waitFor();await page.getByText("Match: form",{exact:true}).first().waitFor();
  await search("Ἰησοῦ");await page.waitForURL(u=>u.searchParams.get("q")==="Ἰησοῦ");await region.getByRole("link",{name:/G2424/}).waitFor();
  await page.evaluate(()=>{document.documentElement.dir="rtl";});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth),false);
  await page.evaluate(()=>{document.documentElement.dir="ltr";});
  await search("G 02424");await page.waitForURL(/\?id=G2424/);await page.getByRole("heading",{name:"G2424 · Greek New Testament"}).waitFor();await page.getByRole("link",{name:/Matthew 1:1/}).first().waitFor();
  await search("zzzzzznomatch");await page.waitForURL(u=>u.searchParams.get("q")==="zzzzzznomatch");await page.getByText("No lexical matches. Try another spelling, meaning, or Strong’s number.",{exact:true}).waitFor();
  let fail=true;await page.route("**/api/search/concordance",r=>{if(fail)return r.fulfill({status:503,contentType:"application/json",body:"{}"});return r.continue()});
  await search("love");await page.waitForURL(u=>u.searchParams.get("q")==="love");await page.getByRole("status").filter({hasText:"Lexical search is unavailable. Try again."}).waitFor();
  fail=false;await page.getByRole("button",{name:"Try again",exact:true}).click();
  await region.getByRole("link",{name:/G26/}).first().waitFor();
  assert((await region.getByRole("link").count())<=20);
  await page.close();
  console.log(width,scheme,"lexical search, ID/detail, return, transliteration, Hebrew/Greek forms, RTL, empty and retry PASS");
 }
}finally{await browser?.close();next.kill("SIGTERM");fixture.closeAllConnections();fixture.close();}
