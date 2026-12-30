import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {once} from "node:events";
import {spawn} from "node:child_process";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
if(!process.env.DRASHX_PGLITE_MODULE)throw Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
let fixture,next,browser,failed=false,metadataScoped=0,embeddedTokenReads=0,legacyTokenReads=0,denyTokens=false;
let serial=Promise.resolve();
function anon(sql,args){const task=serial.then(async()=>{await db.exec("begin; set local role anon");try{const result=await db.query(sql,args);await db.exec("commit");return result.rows;}catch(err){await db.exec("rollback");throw err;}});serial=task.catch(()=>{});return task;}
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));await db.exec("create role supabase_auth_admin nologin; alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;");
 for(const file of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
 for(const [work,slug,count,strong] of [["tanakh","genesis",25,"H999997"],["nt","matthew",3,"G999996"]]){
  const file=JSON.parse(await readFile(`data/texts/${work}/${slug}.json`,"utf8"));
  const book=(await db.query("select id from public.books where slug=$1",[slug])).rows[0].id;
  const chapter=(await db.query("insert into public.chapters(book_id,number) values($1,1) returning id",[book])).rows[0].id;
  for(const verse of file.verses.filter(v=>v.chapter===1).slice(0,count)){
   const row=(await db.query("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,$2,$3,$4) returning id",[chapter,verse.number,verse.osisId,verse.original])).rows[0];
   await db.query("insert into public.verse_tokens(verse_id,position,surface,lemma,root,gloss,lexicon_id) values($1,0,$2,$3,$4,$5,$6),($1,1,$2,$3,$4,$5,$7)",[row.id,verse.original.split(/\s+/)[0],work==="tanakh"?"רֵאשִׁית":"λόγος",null,"Synthetic exact gloss",strong,strong+" · "+(work==="tanakh"?"H999995":"G999994")]);
   // Deliberate opposite-language corrupted token must never cross corpora.
   if(work==="nt")await db.query("insert into public.verse_tokens(verse_id,position,surface,lexicon_id) values($1,2,'Decoy','H999997')",[row.id]);
   if(work==="tanakh"&&verse.number===1)await db.query("insert into public.verse_tokens(verse_id,position,surface,lemma,gloss,lexicon_id) values($1,2,'בְּרֵאשִׁית','רֵאשִׁית','the first','H7225')",[row.id]);
  }
 }
 // A noncanonical work of the same language is deliberately not eligible in the UI.
 const foreign=(await db.query("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-foreign-he','Foreign synthetic','hbo','rtl','test','','test',739997) returning id")).rows[0].id;
 const book=(await db.query("insert into public.books(work_id,slug,title,abbreviation,osis_code,sort_order) values($1,'qa-foreign','Foreign','QA','QAF',1) returning id",[foreign])).rows[0].id;
 const chapter=(await db.query("insert into public.chapters(book_id,number) values($1,1) returning id",[book])).rows[0].id;
 const verse=(await db.query("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'QAF.1.1','Foreign private decoy') returning id",[chapter])).rows[0].id;
 await db.query("insert into public.verse_tokens(verse_id,position,surface,gloss,lexicon_id) values($1,0,'Foreign','Foreign decoy gloss','H999997')",[verse]);
 fixture=createServer(async(req,res)=>{
  const u=new URL(req.url,"http://localhost"),name=u.pathname.split("/").at(-1),eq=key=>u.searchParams.get(key)?.replace(/^eq\./,"");
  const send=(value,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(value))value=value[0]??null;return res.writeHead(status,{"content-type":"application/json"}).end(JSON.stringify(value));};
  if(u.pathname==="/auth/v1/user")return send({message:"No account"},401);
  try{
   if(name==="reader_word_reference_page"){
    if(failed)return send({code:"57014",message:"Synthetic timeout"},503);
    let raw="";for await(const part of req)raw+=part;const p=JSON.parse(raw);
    assert.equal(p.p_kind,"strong");
    return send(await anon("select * from public.reader_word_reference_page($1,$2,$3,$4)",[p.p_kind,p.p_term,p.p_language,p.p_after]));
   }
   if(name==="verse_tokens"&&eq("lexicon_id")){
    const work=eq("verses.chapters.books.works.slug"),language=eq("verses.chapters.books.works.language_code");
    assert.ok((work==="tanakh"&&language==="hbo")||(work==="nt"&&language==="grc"));metadataScoped++;
    return send(await anon("select t.lexicon_id,t.lemma,t.root,t.gloss from public.verse_tokens t join public.verses v on v.id=t.verse_id join public.chapters c on c.id=v.chapter_id join public.books b on b.id=c.book_id join public.works w on w.id=b.work_id where t.lexicon_id=$1 and w.slug=$2 and w.language_code=$3 order by t.verse_id,t.position limit 24",[eq("lexicon_id"),work,language]));
   }
   if(name==="verses"&&eq("osis_id")){
    if(u.searchParams.get("select")?.startsWith("verse_tokens(")){
     embeddedTokenReads++;
     assert.equal(u.searchParams.get("verse_tokens.order"),"position.asc");
     if(denyTokens)return send({code:"42501",message:"Synthetic denial"},403);
     return send(await anon("select coalesce((select json_agg(t order by t.position) from (select position,surface,lemma,root,prefixes,suffixes,part_of_speech,gender,number,person,tense_or_stem,gloss,lexicon_id,morph_code from public.verse_tokens where verse_id=v.id order by position limit 1000) t),'[]'::json) verse_tokens from public.verses v where v.osis_id=$1",[eq("osis_id")]));
    }
    legacyTokenReads++;return send(await anon("select id from public.verses where osis_id=$1",[eq("osis_id")]));
   }
   if(name==="verse_tokens"&&eq("verse_id")){legacyTokenReads++;return send(await anon("select * from public.verse_tokens where verse_id=$1 order by position",[eq("verse_id")]));}
   return send([]);
  }catch(err){console.error("fixture",err.message);return send({message:"Synthetic error"},500);}
 });
 fixture.listen(Number(process.env.DRASHX_FIXTURE_API_PORT)||0,"127.0.0.1");await once(fixture,"listening");
 const port=Number(process.env.DRASHX_TEST_PORT||4399),base="http://127.0.0.1:"+port;
 next=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+fixture.address().port,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
 for(let i=0;i<100;i++){try{if((await fetch(base+"/browse")).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
 const tokenChapter=(await db.query("select id from public.chapters where book_id=(select id from public.books where slug='genesis') and number=1")).rows[0].id;
 await db.query("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,31,'Gen.1.31','Synthetic empty-token verse')",[tokenChapter]);
 const tokens=async(id)=>{
  const before=embeddedTokenReads;
  const response=await fetch(base+"/api/read/tokens/"+id);
  const body=await response.json();
  assert.equal(embeddedTokenReads-before,1,"one database round trip");
  assert.equal(legacyTokenReads,0,"no separate verse-ID or token query");
  return {status:response.status,body,cache:response.headers.get("cache-control")};
 };
 for(const osis of ["Gen.1.1","Matt.1.1"]){
  const old=await anon("select t.position,t.surface,t.lexicon_id,t.gloss from public.verse_tokens t join public.verses v on v.id=t.verse_id where v.osis_id=$1 order by t.position",[osis]);
  const result=await tokens(osis);assert.equal(result.status,200);assert.match(result.cache,/no-store/);
  assert.deepEqual(result.body.tokens.map(t=>({position:t.position,surface:t.surface,lexicon_id:t.lexiconId,gloss:t.gloss})),old);
 }
 for(const osis of ["Gen.1.31","Gen.999.1"]){const result=await tokens(osis);assert.equal(result.status,200);assert.deepEqual(result.body.tokens,[]);assert.match(result.cache,/no-store/);}
 denyTokens=true;const denied=await tokens("Gen.1.1");assert.equal(denied.status,500);assert.deepEqual(denied.body,{error:"Could not load lexicon entries."});denyTokens=false;
 const invalidBefore=embeddedTokenReads;assert.equal((await fetch(base+"/api/read/tokens/invalid")).status,404);assert.equal(embeddedTokenReads,invalidBefore);
 console.log("Actual SQL-backed token HTTP: one embedded read, ordered Hebrew/Greek parity, absent/no-token, denied, invalid and no-store PASS");
 const data=async(id,after=0)=>(await fetch(base+"/api/search/concordance",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id,after})})).json();
 const a=await data("h000999997");assert.equal(a.matches.length,20);assert.equal(new Set(a.matches.map(x=>x.osisId)).size,20);assert(a.next);
 assert(a.matches.every(x=>x.book==="genesis"&&x.lang==="he"));assert.equal(a.forms[0].gloss,"Synthetic exact gloss");assert(!JSON.stringify(a).includes("Foreign decoy"));
 const b=await data("H999997",a.next);assert.equal(b.matches.length,5);assert.equal(b.next,null);
 assert(b.matches.every(x=>x.book==="genesis"));assert.equal((await data("G999996")).matches.length,3);
 assert.equal((await data("H999999")).matches.length,0);
 assert.equal((await fetch(base+"/api/search/concordance",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:"H1/G1"})})).status,400);
 const lexicalData=async(query)=>{const res=await fetch(base+"/api/search/strongs-lexicon",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query})});return {status:res.status,body:await res.json(),cache:res.headers.get("cache-control")};};
 const beforeText=metadataScoped;
 for(const [term,id] of [["רֵאשִׁית","H7225"],["בראשית","H7225"],["bereshit","H7225"],["λογου","G3056"],["logos","G3056"],["faith","G4102"]]){
  const r=await lexicalData(term);assert.equal(r.status,200);assert.equal(r.body.matches[0].id,id);assert.match(r.cache,/no-store/);
 }
 assert.equal((await lexicalData("xyzzyqzx")).body.total,0);
 assert.equal((await lexicalData("H 0000")).status,400);
 assert.equal((await lexicalData("x".repeat(81))).status,400);
 assert.equal(metadataScoped,beforeText,"text search uses only the bundled index, never verse-token metadata queries");
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
  const page=await browser.newPage({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,colorScheme:scheme});
  await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  await page.route("**/api/search/concordance",async r=>{await new Promise(resolve=>setTimeout(resolve,350));await r.continue();});
  await page.goto(base+"/research/resources");
  await page.getByRole("link",{name:/^Strong’s concordance/}).click();
  const input=page.getByRole("searchbox",{name:/^Strong’s number/});
  await input.fill("h000999997");await page.getByRole("button",{name:"Search",exact:true}).click();
  await page.locator("[data-search-field] button[aria-busy=true]").waitFor();
  await page.getByRole("heading",{name:"H999997 · Hebrew Bible"}).waitFor();
  await page.getByText("20 verses on this page · more available",{exact:true}).waitFor();
  assert.equal(await page.locator("main [data-search-field] button").getAttribute("aria-busy"),null);
  assert(await page.locator('p[lang="he"][dir="rtl"]').first().isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole("button",{name:"Next",exact:true}).click();await page.getByText("5 verses on this page",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Previous",exact:true}).click();await page.getByText("20 verses on this page · more available",{exact:true}).waitFor();
  assert.match(await page.locator('a[href="/read/genesis/1#verse-number-1"]').first().getAttribute("href"),/^\/read\/genesis\/1#verse-number-1$/);
  const note=page.getByRole("link",{name:"Start a free note on Genesis 1:1",exact:true});await note.waitFor();
  const signupUrl=new URL(await note.getAttribute("href"),base);
  assert.equal(signupUrl.pathname,"/register");
  assert.equal(signupUrl.searchParams.get("returnTo"),"/read/genesis/1?v=1&openCommentary=1#verse-number-1");
  await input.fill("g999996");await input.press("Enter");
  await page.getByRole("heading",{name:"G999996 · Greek New Testament"}).waitFor();
  assert(await page.locator('p[lang="grc"][dir="ltr"]').first().isVisible());
  await input.fill("בראשית");await input.press("Enter");
  await page.getByRole("heading",{name:"Best matches"}).waitFor();
  const lexical=page.getByRole("region",{name:"Lexical search results"});
  await lexical.getByText("Attested word form",{exact:true}).waitFor();
  assert(await lexical.locator('bdi[lang="he"][dir="rtl"]').first().isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const match=lexical.getByRole("link",{name:/H7225/}).first();
  assert.equal(await match.getAttribute("href"),"/search/concordance?id=H7225");
  await match.click();await page.getByRole("heading",{name:"H7225 · Hebrew Bible"}).waitFor();
  await page.getByText("1 verse on this page",{exact:true}).waitFor();
  await page.locator('a[href="/read/genesis/1#verse-number-1"]').waitFor();
  await input.fill("logos");await input.press("Enter");
  await page.getByRole("heading",{name:"Best matches"}).waitFor();
  assert(await page.locator('bdi[lang="grc"][dir="ltr"]').first().isVisible());
  await lexical.getByRole("link",{name:/G3056/}).first().waitFor();
  await input.fill("xyzzyqzx");await input.press("Enter");await page.getByText("No matches",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);

  console.log(width+"px "+scheme+": exact IDs, Hebrew/Greek spelling, transliteration, no match, distinct paging, direction, public jump and no overflow PASS");
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await page.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
 await page.goto(base+"/browse");
 const global=page.getByRole("combobox",{name:"Search DrashX"});await global.fill("H999997");
 await page.getByText("Strong’s H999997",{exact:true}).waitFor();
 await global.press("Enter");
 await page.getByRole("heading",{name:"H999997 · Hebrew Bible"}).waitFor();
 failed=true;const exactSearch=page.getByRole("search",{name:"Strong’s concordance",exact:true});await exactSearch.getByRole("searchbox").fill("G999996");await exactSearch.getByRole("button",{name:"Search",exact:true}).click();
 try{await page.getByRole("status").filter({hasText:"The concordance index is unavailable. Try again when connected."}).waitFor();}catch(e){console.log("UNAVAILABLE INDEX DIAGNOSTIC",page.url(),await page.locator("main:visible").allTextContents(),await page.getByRole("searchbox",{name:/^Strong’s number/}).inputValue());throw e;}
 failed=false;await page.getByRole("button",{name:"Try again",exact:true}).click();await page.getByRole("heading",{name:"G999996 · Greek New Testament"}).waitFor();
 await exactSearch.getByRole("searchbox").fill("H999999");await exactSearch.getByRole("button",{name:"Search",exact:true}).click();
 await page.getByText("No indexed verses for H999999.",{exact:true}).waitFor();
 let lexicalCalls=0;await page.route("**/api/search/strongs-lexicon",async r=>{lexicalCalls++;if(lexicalCalls===1)await r.fulfill({status:503,body:"Unavailable"});else await r.continue();});
 const textInput=page.getByRole("searchbox",{name:/^Strong’s number/});await textInput.fill("bereshit");
 await page.waitForTimeout(200);assert.equal(lexicalCalls,0,"typing does not send a lexicon request");
 await textInput.press("Enter");await page.getByRole("status").filter({hasText:"Lexical search is unavailable. Try again when connected."}).waitFor();
 await page.getByRole("button",{name:"Try again",exact:true}).click();
 await page.getByRole("link",{name:/H7225/}).first().waitFor();assert.equal(lexicalCalls,2,"one explicit retry");

 await page.goto(base+"/read/genesis/1?v=1&resume=0");
 const firstWord=page.locator('[id="Gen.1.1"] button[data-word-study]').first();
 await firstWord.waitFor();
 // Verify the real fixture token and let the streamed reader hydrate before interacting.
 // A server-rendered word button can be visible before its React event handler is ready.
 const tokenResponse=await fetch(base+"/api/read/tokens/Gen.1.1");
 assert.equal(tokenResponse.status,200);
 assert.equal((await tokenResponse.json()).tokens.find(token=>token.position===0)?.lexiconId,"H999997");
 await page.waitForLoadState("networkidle");
 await firstWord.click();
 const wordLink=page.getByRole("link",{name:"H999997",exact:true});await wordLink.waitFor();
 assert.equal(await wordLink.getAttribute("href"),"/search/concordance?id=H999997");
 await wordLink.click();await page.getByRole("heading",{name:"H999997 · Hebrew Bible"}).waitFor();
 assert(metadataScoped>0);
 console.log("Word-study link, global search shortcut, unavailable-index retry, unknown exact ID, real SQL corpus isolation and metadata scoping PASS");
}finally{await browser?.close();if(next&&next.exitCode===null){next.kill();await once(next,"exit").catch(()=>{});}fixture?.closeAllConnections();fixture?.close();await db.close();}
