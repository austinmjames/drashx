// Production Next route, disposable PGlite roles and fixture data, no hosted services.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
const owner="262aaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa",viewer="262bbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb",outsider="262ccccc-cccc-4ccc-accc-cccccccccccc";
for(const id of [owner,viewer,outsider])await db.query("insert into auth.users(id) values($1)",[id]);
await db.exec(`insert into public.projects(slug,title,owner_id) values('tags-fixture','Tag fixture','${owner}'),('tags-other','Other fixture','${outsider}');
insert into public.project_members(project_id,user_id,role) select id,'${viewer}','viewer' from public.projects where slug='tags-fixture';
insert into public.chapters(book_id,number) select id,1 from public.books where osis_code='Gen' on conflict do nothing;
insert into public.verses(chapter_id,number,osis_id,original_text) select c.id,1,'Gen.1.1','אב' from public.chapters c join public.books b on b.id=c.book_id where b.osis_code='Gen' and c.number=1 on conflict do nothing;
insert into public.commentaries(project_id,verse_id,author_id,title,body,sort_order) select p.id,v.id,p.owner_id,'Note title','Synthetic private body',0 from public.projects p cross join public.verses v where p.slug in ('tags-fixture','tags-other') and v.osis_id='Gen.1.1';
insert into public.chapter_intro_articles(project_id,scope,title,body,position) select id,'project','Article title','Fixture article',0 from public.projects where slug='tags-fixture';`);
let chain=Promise.resolve();
const actor=(id,sql,args=[])=>{const run=async()=>{await db.exec("begin;set local role "+(id?"authenticated":"anon"));try{await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await db.query(sql,args);await db.exec("commit");return result.rows;}catch(e){await db.exec("rollback");throw e;}};const r=chain.then(run);chain=r.catch(()=>{});return r;};
const ids=(await db.query("select p.slug,p.id,c.id note from public.projects p join public.commentaries c on c.project_id=p.id order by p.slug")).rows;
const note=ids.find(x=>x.slug==="tags-fixture"),other=ids.find(x=>x.slug==="tags-other"),article=(await db.query("select id from public.chapter_intro_articles")).rows[0];
await actor(owner,"select public.set_project_entry_tags('commentary',$1,array['QA private tag','Other'])",[note.note]);
await actor(owner,"select public.set_project_entry_tags('article',$1,array['QA private tag'])",[article.id]);
await actor(outsider,"select public.set_project_entry_tags('commentary',$1,array['QA private tag'])",[other.note]);
const enc=x=>Buffer.from(JSON.stringify(x)).toString("base64url"),user=id=>({id,email:"synthetic@example.invalid",aud:"authenticated",role:"authenticated",app_metadata:{},user_metadata:{}});
const token=id=>{const expires_at=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:expires_at}),"fixture"].join("."),expires_at,refresh_token:"fixture",user:user(id)});};
const who=req=>{try{const id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;return [owner,viewer,outsider].includes(id)?id:null;}catch{return null;}};
const eq=(u,k)=>u.searchParams.get(k)?.replace(/^eq\./,"")??null;
let rpcCount=0;
const api=createServer(async(req,res)=>{const id=who(req),u=new URL(req.url,"http://127.0.0.1"),n=u.pathname.split("/").at(-1);
const send=(rows,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(rows))rows=rows[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(rows));};
try{
 if(n==="user")return id?send(user(id)):send({message:"Sign in required"},401);
 if(n==="projects")return send(await actor(id,"select id from public.projects where slug=$1",[eq(u,"slug")]));
 if(n==="project_members")return send(await actor(id,"select project_id from public.project_members where project_id=$1 and user_id=$2",[eq(u,"project_id"),eq(u,"user_id")]));
 if(n==="project_verse_numbering")return send(await actor(id,"select numbering from public.project_verse_numbering where project_id=$1",[eq(u,"project_id")]));
 if(n==="search_project_tags"){rpcCount++;const parts=[];for await(const c of req)parts.push(c);const p=JSON.parse(Buffer.concat(parts));return send(await actor(id,"select * from public.search_project_tags($1,$2)",[p.p_slug,p.p_query]));}
 if(n==="search_public_profiles"||n==="search_project_writing")return send([]);
 return send([]);
}catch(e){console.error("fixture",n,e.message);return send({code:e.code??"XX000",message:"Fixture failure"},400);}});
api.listen(4567,"127.0.0.1");await once(api,"listening");
const base="http://127.0.0.1:4568",app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","4568"],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:4567",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
try{
 for(let i=0;i<80;i++){try{if((await fetch(base+"/pricing")).ok)break;}catch{}await sleep(100);}
 const search=async(id,project,type="tag",q="QA private tag",site="same-origin")=>{const r=await fetch(base+"/api/search",{method:"POST",headers:{"Content-Type":"application/json","Sec-Fetch-Site":site,...(id?{Cookie:"sb-127-auth-token="+token(id)}:{})},body:JSON.stringify({q,type,project})});assert.match(r.headers.get("cache-control"),/private, no-store/);return {status:r.status,results:(await r.json()).results};};
 for(const id of [owner,viewer]){let {status,results}=await search(id,"tags-fixture");assert.equal(status,200);assert.equal(results.length,2);assert.deepEqual(results.map(r=>r.kind).sort(),["article","commentary"]);for(const r of results){assert.equal(r.tag,"QA private tag");assert(r.href.includes("/projects/tags-fixture/"));assert(!r.title.includes("Synthetic private body"));}console.log(id===owner?"owner":"viewer","actual private tag API returns correct entry links PASS");}
 const before=rpcCount;for(const id of [outsider,null])assert.deepEqual((await search(id,"tags-fixture")).results,[]);
 assert.deepEqual((await search(owner,"tags-other")).results,[]);assert.deepEqual((await search(owner,undefined)).results,[]);assert.equal(rpcCount,before,"unauthorized lookup must not call tags RPC");
 assert.equal((await search(owner,"tags-fixture","tag","QA private tag","cross-site")).status,415);
 assert.deepEqual((await search(owner,"tags-fixture","tag","q")).results,[]);
 assert(!(await search(owner,"tags-fixture","all")).results.some(r=>r.tag),"tags stay out of broad search");
 console.log("nonmember, guest, other project, no project, short query, cross-site and broad search isolation PASS");
}finally{app.kill();api.closeAllConnections();api.close();await db.close();}
