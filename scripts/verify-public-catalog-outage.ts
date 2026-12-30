import assert from "node:assert/strict";
import {loadChapter,publicBooks} from "../lib/scripture";

const originalFetch=globalThis.fetch;
const env={...process.env};
let mode:"healthy"|"refused"|"hanging"|"denied"|"missing"|"partial"|"rpc-denied"|"rpc-hang"="healthy";
let calls:string[]=[];
let signals:AbortSignal[]=[];
process.env.NEXT_PUBLIC_SUPABASE_URL="https://outage-fixture.example";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="fixture";
globalThis.fetch=async(input,init)=>{
 const url=new URL(input instanceof Request?input.url:input);
 assert.equal(url.hostname,"outage-fixture.example");
 const table=url.pathname.split("/").at(-1)!;
 calls.push(table);
 const signal=init?.signal;assert(signal);signals.push(signal);
 if(mode==="refused")throw new TypeError("Synthetic connection refused");
 if(mode==="hanging" || (mode==="partial"&&table==="verses")){
  return new Promise<Response>((_resolve,reject)=>{
   if(signal.aborted)reject(signal.reason);
   else signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
  });
 }
 if(mode==="denied")return Response.json({message:"denied"},{status:403});
 if(mode==="missing")return Response.json(null);
 if(table==="books")return Response.json({id:1,work_id:1});
 if(table==="chapters")return Response.json({id:1});
 if(table==="work_base_translations")return Response.json({translation_id:1,translations:{title:"Fixture English",slug:"fixture-base",license:"public-domain",language_code:"en"}});
 if(table==="public_book_translation_availability"){
  if(mode==="rpc-denied")return Response.json({code:"42501",message:"denied"},{status:403});
  if(mode==="rpc-hang")return new Promise<Response>((_resolve,reject)=>{
   if(signal.aborted)reject(signal.reason);else signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
  });
  return Response.json([{id:1,title:"Fixture English",slug:"fixture-base"},{id:2,title:"Alternate",slug:"fixture-alt"}]);
 }
 if(table==="translations")throw Error("Unexpected fallback");
 if(table==="verses")return Response.json([{osis_id:"Gen.1.1",number:1,original_text:"בְּרֵאשִׁית",verse_translations:[{translation_id:1,body:"Live fixture English"},{translation_id:2,body:"Alternate"}]}]);
 throw Error("Unexpected table: "+table);
};
async function main(){
 try{
  for(const failure of ["refused","hanging","denied","missing","partial","rpc-denied","rpc-hang"] as const){
   mode=failure;calls=[];signals=[];
   // AbortSignal.timeout uses an unref'ed timer; keep this standalone mock alive.
   const keepAlive=setInterval(()=>{},1000);
   const start=performance.now();
   try{
    const result=await loadChapter("genesis",1,undefined,false,"database");
    assert(result);assert.equal(result.source,"files");assert.equal(result.verses[0].osisId,"Gen.1.1");
    assert.ok(result.verses[0].translation.trim());assert.ok(result.verses[0].original.trim());
    assert.match(result.notice??"",failure==="missing"?/not in the database yet/:/Online Scripture is unavailable/);
    assert.ok(performance.now()-start<4200,"Public lookup exceeded its shared deadline");
    assert.equal(calls.filter(t=>t==="books").length,1,"Must never retry first query");
    if(!["partial","rpc-denied","rpc-hang"].includes(failure))assert.deepEqual(calls,["books"],"No redundant existence probe or further calls");
    else {assert.equal(calls.filter(t=>t==="verses").length,1);assert.equal(new Set(signals).size,1,"All lookups share the same deadline");assert(!calls.includes("translations"));}
   }finally{clearInterval(keepAlive);}
  }
  // Canonical source is the native default: even a completely failing database
  // is never contacted for the base text. Verify all 66 books and comparison choices.
  mode="hanging";calls=[];signals=[];
  const canonical=publicBooks().filter(book=>book.work==="tanakh"||book.work==="nt");
  assert.equal(canonical.length,66);
  for(const book of canonical){
   const local=await loadChapter(book.slug,book.chapters[0]);
   assert(local);assert.equal(local.source,"files");assert.equal(local.notice,null);assert(local.verses.length>0);
   assert.equal(local.translationTitle,book.translationTitle);
  }
  const fixedProject=await loadChapter("genesis",1,undefined,true);
  assert(fixedProject);assert(fixedProject.publicTranslationChoices?.some(e=>e.slug==="asv"));
  assert.deepEqual(calls,[],"Canonical file base must not trigger a database fetch");
  console.log("All 66 canonical books: native source, no fallback banner, no online lookup PASS");
  mode="healthy";calls=[];signals=[];
  const result=await loadChapter("genesis",1,undefined,false,"database");assert(result);assert.equal(result.source,"database");assert.equal(result.notice,null);
  assert.equal(result.verses[0].translation,"Live fixture English");assert.equal(result.verses[0].publicTranslationTexts?.["fixture-alt"],"Alternate");
  assert.equal(new Set(signals).size,1);
  console.log("Public catalog: refused, hanging, denied, missing, partial failure, no retries/probe and healthy recovery PASS");
 }finally{globalThis.fetch=originalFetch;process.env=env;}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
