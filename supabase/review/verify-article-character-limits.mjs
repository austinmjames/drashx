import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set isolated PGlite module");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,editor,viewer,outsider]=Array.from({length:4},(_,i)=>"28200000-0000-4000-8000-00000000000"+(i+1));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const proUntil=new Date(Date.now()+86400000).toISOString(),expired="2000-01-01T00:00:00Z";
const meta=(id,value)=>q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[id,JSON.stringify(value)]);
const doc=body=>JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:body,marks:[{type:"bold"}]}]}]});
let project,other;
const cap=(id,p=project)=>actor(id,()=>first("select public.my_article_character_limit($1) value",[p.id])).then(r=>r.value);
const create=(id,body,p=project,document=doc(body))=>actor(id,()=>first("insert into public.chapter_intro_articles(project_id,scope,title,body,body_doc) values($1,'project','Fixture',$2,$3::jsonb) returning id,body",[p.id,body,document]));
const update=(id,article,body,document=doc(body))=>actor(id,()=>q("update public.chapter_intro_articles set body=$1,body_doc=$2::jsonb where id=$3 returning body",[body,document,article]));
const rejected=(promise,message="Article character limit exceeded")=>assert.rejects(promise,e=>e.code==="22023"&&e.message===message);
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique,add column email_confirmed_at timestamptz,add column raw_app_meta_data jsonb default '{}'::jsonb,add column raw_user_meta_data jsonb default '{}'::jsonb");
 for(const name of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+name,"utf8"));
 for(const id of [owner,editor,viewer,outsider]){
  await q("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,id+"@example.invalid"]);
  await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Synthetic',now()) on conflict(id) do nothing",[id]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 project=await first("insert into public.projects(slug,title,owner_id) values('limit-fixture','Fixture',$1) returning id",[owner]);
 other=await first("insert into public.projects(slug,title,owner_id) values('other-limit','Other',$1) returning id",[editor]);
 await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'editor'),($1,$3,'viewer'),($4,$5,'editor')",[project.id,editor,viewer,other.id,owner]);
 assert.equal(await cap(owner),20000);assert.equal(await cap(editor),20000);assert.equal(await cap(viewer),null);assert.equal(await cap(outsider),null);
 await assert.rejects(cap(null),{code:"42501"});
 await rejected(create(owner,"a".repeat(20001)));
 await create(owner,"a".repeat(20000));
 await assert.rejects(actor(owner,()=>q("update private.article_limit_controls set enabled=true")),{code:"42501"});
 await q("update private.article_limit_controls set enabled=true");
 assert.equal(await cap(owner),50000);
 await q("update auth.users set raw_user_meta_data=$1::jsonb where id=$2",[JSON.stringify({drashx_author_pro_until:proUntil,drashx_pro_for_owned_projects:true}),editor]);assert.equal(await cap(editor),50000);
 for(const [n,allowed] of [[49999,true],[50000,true],[50001,false]]){
  if(allowed)assert.equal((await create(owner,"😀".repeat(n))).body,"😀".repeat(n));
  else await rejected(create(owner,"😀".repeat(n)));
 }
 await rejected(create(owner,"short",project,doc("😀".repeat(51000))),"Article text does not match document");
 const rich={type:"doc",content:[{type:"heading",attrs:{level:2},content:[{type:"text",text:"Title"}]},{type:"paragraph",content:[{type:"text",text:"שָׁלוֹם"},{type:"hardBreak"},{type:"text",text:"😀"},{type:"footnoteReference",attrs:{body:"note"}}]}]};
 assert.equal((await create(editor,"Title\nשָׁלוֹם\n😀",project,JSON.stringify(rich))).body,"Title\nשָׁלוֹם\n😀");
 // Tables: the same text, shape and limits as lib/chapter-intro-document.ts.
 const cell=(text,type="tableCell")=>({type,content:[{type:"paragraph",...(text?{content:[{type:"text",text}]}:{})}]});
 const table=(...rows)=>JSON.stringify({type:"doc",content:[{type:"table",content:rows.map(cells=>({type:"tableRow",content:cells}))}]});
 const mixed=table([cell("Word","tableHeader"),cell("מילה","tableHeader")],[cell("λόγος"),cell("")]);
 assert.equal((await create(editor,"Word\nמילה\nλόγος",project,mixed)).body,"Word\nמילה\nλόγος");
 await rejected(create(editor,"Word",project,mixed),"Article text does not match document");
 const full=Array.from({length:50},()=>Array.from({length:8},()=>cell("a")));
 await create(editor,Array(400).fill("a").join("\n"),project,table(...full));
 for(const bad of [table(),table([]),table([cell("a"),cell("b")],[cell("c")]),table(Array.from({length:9},()=>cell("a"))),table(...full,[...full[0]])])await rejected(create(editor,"a",project,bad),"Invalid article table");
 for(const content of [[{type:"table",content:[{type:"paragraph",content:[{type:"text",text:"a"}]}]}],[{type:"tableRow",content:[cell("a")]}],[{type:"bulletList",content:[{type:"listItem",content:[{type:"paragraph"},{type:"table",content:[{type:"tableRow",content:[cell("a")]}]}]}]}]])
  await rejected(create(editor,"a",project,JSON.stringify({type:"doc",content})),"Invalid article document");
 // 8,000 characters each in seven cells pass 50,000 together.
 await rejected(create(editor,Array(7).fill("ש".repeat(8000)).join("\n"),project,table(Array.from({length:7},()=>cell("ש".repeat(8000))))));
 await meta(owner,{drashx_pro_for_owned_projects:true});assert.equal(await cap(owner),150000);assert.equal(await cap(owner,other),50000);assert.equal(await cap(editor),50000);
 await rejected(create(owner,"a".repeat(50001),other));
 await meta(editor,{plan:"pro",drashx_author_pro_until:"bad"});assert.equal(await cap(editor),50000);
 await meta(editor,{drashx_author_pro_until:proUntil});assert.equal(await cap(editor),150000);
 assert.equal((await create(editor,"ש".repeat(149999))).body.length,149999);
 const long=await create(editor,"😀".repeat(150000));
 await rejected(create(editor,"😀".repeat(150001)));
 assert.equal((await actor(viewer,()=>first("select char_length(body) count from public.chapter_intro_articles where id=$1",[long.id]))).count,150000);
 assert.equal((await actor(outsider,()=>q("select id from public.chapter_intro_articles where id=$1",[long.id]))).length,0);
 assert.equal((await update(viewer,long.id,"bad")).length,0);assert.equal((await update(outsider,long.id,"bad")).length,0);
 await meta(editor,{drashx_author_pro_until:expired});assert.equal(await cap(editor),50000);
 await update(editor,long.id,"ש".repeat(150000));
 await update(editor,long.id,"ש".repeat(120000));
 await rejected(update(editor,long.id,"ש".repeat(120001)));
 await update(editor,long.id,"ש".repeat(49999));
 await update(editor,long.id,"ש".repeat(50000));
 await rejected(update(editor,long.id,"ש".repeat(50001)));
 // Changing only an unrelated title does not rewrite or truncate an article.
 await actor(owner,()=>q("update public.chapter_intro_articles set title='Renamed' where id=$1",[long.id]));
 await q("update private.article_limit_controls set enabled=false");assert.equal(await cap(owner),20000);
 await update(owner,long.id,"a".repeat(50000));await rejected(update(owner,long.id,"a".repeat(50001)));
 await rejected(create(owner,"a".repeat(20001)));
 assert.equal((await first("select char_length(body) count from public.chapter_intro_articles where id=$1",[long.id])).count,50000);
 // Malformed document cannot be used to hide a render-only payload.
 await rejected(create(owner,"short",project,JSON.stringify({type:"doc",content:[{type:"iframe"}]})),"Invalid article document");
 console.log("Article migration: actual Unicode limits, plan scope, forged metadata/body, protected row access, expiry/non-growth and paused gate PASS");
}finally{await db.close();}
