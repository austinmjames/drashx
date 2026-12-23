// Isolated real PostgreSQL engine via development-only PGlite, no hosted service.
import assert from "node:assert/strict";
import {readFile,readdir,writeFile} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const A="10000000-0000-4000-8000-000000000001",B="10000000-0000-4000-8000-000000000002";
const q=async(s,args=[])=> (await db.query(s,args)).rows;
const first=async(s,args=[])=> (await q(s,args))[0];
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
await db.exec("alter table auth.users add column if not exists email text unique,add column if not exists email_confirmed_at timestamptz,add column if not exists raw_app_meta_data jsonb default '{}'::jsonb");
for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")&&!x.endsWith("_manage_book_credits.sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
for(const [id,email] of [[A,"fixture-a@example.test"],[B,"fixture-b@example.test"]]){
 await q("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,email]);
 await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
}
await db.exec("update private.publication_credit_controls set enabled=true;update private.project_credit_choice_controls set enabled=true;update private.publication_credit_preferences_controls set enabled=true");
await q("insert into private.publication_credit_settings(user_id,credit,custom_role) values($1,'Old approved','Author'),($2,'Other user','Editor')",[A,B]);
const project=async(slug,owner=A)=>(await actor(owner,()=>first("insert into public.projects(slug,title,owner_id) values($1,$1,$2) returning id",[slug,owner]),null)).id;
const p1=await project("old-one"),p2=await project("old-two"),p3=await project("old-three",B),former=await project("former",B);
await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','read_only'),($3,$2,'viewer','read_only')",[p3,A,former]);
await q("insert into private.project_credit_choices(user_id,project_id,project_label,mode,credit,credit_role) values($1,$2,'old-two','custom','Previous pen','Translator'),($1,$3,'old-three','withhold','',''),($1,$4,'former','custom','Former pen','Editor')",[A,p2,p3,former]);
await q("delete from public.project_members where project_id=$1 and user_id=$2",[former,A]);
const printed=async(id)=>first("select private.printable_project_credit($1,$2) name,private.printable_project_credit_role($1,$2) role",[A,id]);
const before=await Promise.all([p1,p2,p3,former].map(printed));
await db.exec(await readFile("supabase/migrations/20261223161500_manage_book_credits.sql","utf8"));
assert.deepEqual(await Promise.all([p1,p2,p3,former].map(printed)),before);
await db.exec(await readFile("supabase/tests/security_definer_grants.sql","utf8"));
async function actor(id,fn,role="authenticated"){
 await db.exec("begin");try{if(role)await db.exec("set local role "+role);await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(e){await db.exec("rollback");throw e;}
}
const state=(id=A)=>actor(id,async()=>(await first("select public.my_book_credit_manager() data")).data);
async function change(id=A,op,opts={}){const s=await state(id);const args=[op,opts.rev??s.revision,opts.card??null,opts.name??"",opts.role??"",opts.def??false,opts.all??false,opts.confirm??"",opts.count??null,opts.project??null,opts.projectRev??null,opts.consent??true];
 return actor(id,async()=>(await first("select public.manage_my_book_credits($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) data",args)).data);}
let s=await state();assert.equal(s.enabled,false);assert.equal(s.credits.length,1);const old=s.credits[0].id;const other=(await state(B)).credits[0].id;
assert.equal(await change(A,"edit",{card:old,name:"Should fail",role:"Editor"}),false);
assert.equal(await change(A,"create",{name:"Second",role:"Author"}),false);
await db.exec("update private.book_credit_manager_controls set enabled=true");
assert.equal(await change(A,"create",{name:"Second",role:"Author"}),false);
assert.equal(await change(A,"default",{card:other}),false);
assert.equal(await change(A,"edit",{card:old,name:"Unauthorised",role:"Editor",consent:false}),false);
assert.equal(await change(A,"default",{card:old}),true);
assert.deepEqual(await Promise.all([p1,p2,p3,former].map(printed)),before);
const p4=await project("new-free");assert.deepEqual(await printed(p4),{name:"Old approved",role:"Author"});
assert.equal(await change(A,"assign",{card:old,project:p2,projectRev:(await state()).projects.find(x=>x.id===p2).revision}),false);
await q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[A,JSON.stringify({drashx_author_pro_until:"2099-01-01T00:00:00Z"})]);
assert.equal(await change(A,"create",{name:"שָׁלוֹם λόγος",role:"Research editor",def:true}),true);
s=await state();const second=s.credits.find(x=>x.id!==old).id;
assert.deepEqual(await printed(p1),before[0]);assert.equal((await printed(p3)).name,null);
const p5=await project("new-pro");assert.deepEqual(await printed(p5),{name:"שָׁלוֹם λόγος",role:"Research editor"});
assert.equal(await change(A,"assign",{card:second,project:p2,projectRev:s.projects.find(x=>x.id===p2).revision}),true);
assert.deepEqual(await printed(p2),{name:"שָׁלוֹם λόγος",role:"Research editor"});
assert.equal(await change(A,"assign",{card:second,project:former,projectRev:0}),false);
const allRows=async()=>q("select * from private.project_credit_choices where user_id=$1 order by project_id",[A]);
const unchanged=await allRows();const count=(await state()).projects.filter(x=>x.member).length;
assert.equal(await change(A,"apply",{card:second,confirm:"WRONG",count}),false);
assert.equal(await change(A,"apply",{card:second,confirm:"APPLY TO ALL",count:count+1}),false);
assert.equal(await change(A,"apply",{card:second,confirm:"APPLY TO ALL",count,rev:0}),false);
assert.deepEqual(await allRows(),unchanged);
assert.equal(await change(A,"apply",{card:second,confirm:"APPLY TO ALL",count}),true);
for(const id of [p1,p2,p3,p4,p5])assert.deepEqual(await printed(id),{name:"שָׁלוֹם λόγος",role:"Research editor"});
assert.deepEqual(await printed(former),before[3]);
const b=await first("select id from public.books where slug='genesis'");
const ch=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[b.id]);
const v=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[ch.id]);
await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Fixture','Synthetic commentary'),($4,$2,$3,0,'note','Fixture','Synthetic commentary')",[p1,v.id,A,p2]);
const catalog=pid=>actor(A,async()=>(await first("select public.project_credit_candidates($1) data",[pid])).data);
assert.equal(await change(A,"edit",{card:second,name:"Revised future",role:"New role"}),true);
assert.equal((await printed(p1)).name,"שָׁלוֹם λόγος");
assert.equal(await change(A,"assign",{card:second,project:p1,projectRev:(await state()).projects.find(x=>x.id===p1).revision}),true);
const approvedCatalog=await catalog(p1);assert.equal(approvedCatalog.candidates[0].name,"Revised future");assert.equal(approvedCatalog.candidates[0].preferred_role,"New role");
assert.equal(await change(A,"withdraw-project",{project:p1,projectRev:(await state()).projects.find(x=>x.id===p1).revision}),true);
const uncreditedCatalog=await catalog(p1);assert.equal(uncreditedCatalog.candidates.length,0);
if(process.env.DRASHX_CREDIT_MANAGER_PDF_FIXTURE)await writeFile(process.env.DRASHX_CREDIT_MANAGER_PDF_FIXTURE,JSON.stringify([approvedCatalog,uncreditedCatalog]));

const p6=await project("future-revised");assert.deepEqual(await printed(p6),{name:"Revised future",role:"New role"});
// Modern invitation skip supersedes automatic future default. A stale saved
// selection cannot override a project or leak another user's credit.
const p7=await project("new-invite",B);await actor(A,()=>q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','read_only')",[p7,A]),null);
assert.equal((await printed(p7)).name,"Revised future");
s=await state();assert.equal(await actor(A,async()=>(await first("select private.apply_invite_credit_choice($1,'saved',$2,$3,$4) data",[p7,String(other),s.revision,"Other user"])).data,null),false);
assert.equal(await actor(A,async()=>(await first("select private.apply_invite_credit_choice($1,'withhold','',$2,null) data",[p7,s.revision])).data,null),true);
assert.equal((await printed(p7)).name,null);
await q("update auth.users set raw_app_meta_data='{}'::jsonb where id=$1",[A]);s=await state();assert.equal(s.pro,false);assert.equal(s.credits.length,2);
assert.equal(await change(A,"create",{name:"Third",role:"Author"}),false);
assert.equal(await change(A,"assign",{card:second,project:p3,projectRev:s.projects.find(x=>x.id===p3).revision}),false);
assert.equal(await change(A,"withdraw-all",{confirm:"APPLY TO ALL",count:s.projects.filter(x=>x.member).length}),true);
assert.equal((await printed(p1)).name,null);assert.equal((await state()).default_id,second);assert.deepEqual(await printed(former),before[3]);
assert.equal(await change(A,"default",{card:null}),true);const p8=await project("future-uncredited");assert.equal((await printed(p8)).name,null);
assert.equal(await actor(null,async()=>(await first("select has_function_privilege('anon','public.manage_my_book_credits(text,bigint,bigint,text,text,boolean,boolean,text,integer,bigint,bigint,boolean)','EXECUTE') ok")).ok,"anon"),false);
await assert.rejects(actor(A,()=>q("select * from private.saved_book_credits")),/permission denied/);
assert.equal((await first("select count(*)::int n from public.public_profile_drafts where published")).n,0);
await db.close();
console.log("Manage credits: legacy parity, gate, exact snapshots, future default, Pro/Free/downgrade, membership and own-card authorization, consent, typed atomic apply-all, former records, invite default/skip, no public profile, ACL PASS");
