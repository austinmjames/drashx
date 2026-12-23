import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,outsider]=["67000000-0000-4000-8000-000000000001","67000000-0000-4000-8000-000000000002"];
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const profile=()=>actor(null,()=>first("select public.read_public_profile('bookstore-fixture') data")).then(r=>r.data);
const save=(id,url,visible)=>actor(id,()=>q("update public.public_profile_drafts set bookstore_url=$1,show_bookstore_public=$2 where user_id=$3 returning user_id",[url,visible,owner]));
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique,add column email_confirmed_at timestamptz");
 const files=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort();
 const migration=files.find(x=>x.endsWith("_profile_bookstore_link.sql"));
 for(const f of files.filter(x=>x<migration))await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of [owner,outsider]){
   await q("insert into auth.users(id,email,email_confirmed_at) values($1::uuid,$1::uuid::text||'@example.invalid',now())",[id]);await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Private account',now()) on conflict(id) do nothing",[id]);await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 await actor(owner,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,author_url,organization_name,show_author_website_public,published,publication_consent_at,publication_privacy_version) values($1,'bookstore-fixture','Public Writer','https://author.example','Private organization',true,true,now(),'2026-12-15.1')",[owner]));
 const before=await profile();await db.exec(await readFile("supabase/migrations/"+migration,"utf8"));
 for(const [k,v] of Object.entries(before))assert.deepEqual((await profile())[k],v);
 assert.equal((await profile()).bookstore_url,"");assert.equal((await first("select show_bookstore_public from public.public_profile_drafts where user_id=$1",[owner])).show_bookstore_public,false);
 await save(owner,"https://bookstore.example/author",false);assert.equal((await profile()).bookstore_url,"");
 assert.equal((await actor(outsider,()=>q("select * from public.public_profile_drafts where user_id=$1",[owner]))).length,0);
 assert.equal((await save(outsider,"https://evil.example",true)).length,0);
 await save(owner,"https://bookstore.example/author",true);let pub=await profile();assert.equal(pub.bookstore_url,"https://bookstore.example/author");assert.equal(pub.author_url,"https://author.example");assert.equal(pub.organization_name,"");assert(!Object.hasOwn(pub,"show_bookstore_public"));
 await save(owner,"http://bookstore.example/author",true);assert.equal((await profile()).bookstore_url,"http://bookstore.example/author");
 for(const bad of ["javascript:alert(1)","data:text/html,hello","https:example.com","https://u:p@bookstore.example","https://bookstore.example\\@evil.test","https://bookstore.example/\n","https://","https://bad host","https://bookstore.example/"+"a".repeat(300)])await assert.rejects(save(owner,bad,true),{code:"23514"});
 await save(owner,"http://bookstore.example/author",false);assert.equal((await profile()).bookstore_url,"");
 assert.equal((await actor(owner,()=>first("select bookstore_url from public.public_profile_drafts where user_id=$1",[owner]))).bookstore_url,"http://bookstore.example/author");
 await save(owner,"https://bookstore.example",true);await actor(owner,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[owner]));
 assert.equal(await profile(),null);
 console.log("Bookstore migration exact SQL: legacy preservation, owner-only, valid HTTP(S), rejected unsafe URLs, private field independence and unpublish PASS");
}finally{await db.close();}
