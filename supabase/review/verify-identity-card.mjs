import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,member,stranger]=Array.from({length:3},(_,i)=>"45100000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column if not exists email text unique, add column if not exists email_confirmed_at timestamptz, add column if not exists banned_until timestamptz, add column if not exists deleted_at timestamptz");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const [id,name] of [[owner,"Owner Chosen"],[member,"Chosen Member"],[stranger,"Private Stranger"]]){
  await q("insert into auth.users(id,email,raw_user_meta_data,email_confirmed_at) values($1,$2,$3,now())",[id,id+"@example.invalid",JSON.stringify({full_name:"Private Account",collaboration_name:name,collaboration_avatar:"leaf",profile_details_seen:true})]);
 }
 const projects=[];
 for(const slug of ["identity-one","identity-two"]){
  const p=(await q("insert into public.projects(slug,title,owner_id) values($1,'Identity fixture',$2) returning id",[slug,owner]))[0].id;projects.push(p);
  await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'viewer')",[p,member]);
 }
 const handle=(await q("select handle from private.usernames where user_id=$1",[member]))[0].handle;
 const read=(id)=>actor(id,async()=> (await q("select public.read_identity_card($1) result",[handle]))[0].result);
 assert.equal(await read(owner),null);
 await db.exec("update private.identity_card_controls set enabled=true; update private.user_block_controls set enabled=true; update private.user_follow_controls set enabled=true");
 assert.equal(await read(null),null);
 assert.equal(await read(stranger),null);
 await q("update auth.users set banned_until=now()+interval '1 day' where id=$1",[owner]);assert.equal(await read(owner),null);
 await q("update auth.users set banned_until=null where id=$1",[owner]);
 // Simulate a separately installed future guard: a denial must be obeyed.
 await db.exec("create function private.account_access_allowed() returns boolean language sql stable as $$select false$$");
 assert.equal(await read(owner),null);
 await db.exec("drop function private.account_access_allowed()");
 const data=await read(owner);
 assert.equal(data.display_name,"Chosen Member");assert.equal(data.shared_projects,2);assert.equal(data.status,"");assert.equal(data.profile_accessible,false);assert.equal(data.avatar_style.icon,"leaf");assert.equal(JSON.stringify(data).includes(member),false);assert.equal(JSON.stringify(data).includes("Private Account"),false);
 const self=await read(member);assert.equal(self.self,true);assert.equal(self.shared_projects,null);
 const mutate=(id,kind,val)=>actor(id,async()=> (await q("select public.set_identity_card_"+kind+"($1,$2) result",[handle,val]))[0].result);
 assert.equal(await mutate(stranger,"follow",true),null);
 assert.equal((await mutate(owner,"follow",true)).following,true);
 assert.equal((await mutate(owner,"block",true)).blocked_by_me,true);
 assert.equal((await read(owner)).shared_projects,null);
 assert.equal((await mutate(owner,"block",false)).following,false);
 await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[member,owner]);assert.equal(await read(owner),null);
 await q("delete from private.user_blocks where blocker_id=$1 and blocked_id=$2",[member,owner]);
 for(const p of projects)await q("delete from public.project_members where project_id=$1 and user_id=$2",[p,member]);
 assert.equal(await read(owner),null);
 await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[member]);
 const privacy=(await q("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1"))[0].version;
 await actor(member,()=>q("update public.public_profile_drafts set public_name='Published Name',status='Published status',published=true,publication_consent_at=now(),publication_privacy_version=$2 where user_id=$1",[member,privacy]));
 const guest=await read(null);assert.equal(guest.display_name,"Published Name");assert.equal(guest.profile_accessible,true);assert.equal(guest.shared_projects,null);assert.equal(guest.status,"");assert.equal(guest.can_follow,false);assert.equal(guest.can_block,false);
 // Public cards must use the exact consented public projection.
 await actor(member,()=>q("update public.public_profile_drafts set show_status_public=true where user_id=$1",[member]));
 assert.equal((await read(null)).status,"Published status");
 await actor(member,()=>q("update public.public_profile_drafts set show_status_public=false where user_id=$1",[member]));
 assert.equal((await read(null)).status,"");
 await actor(member,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[member]));assert.equal(await read(null),null);
 console.log("Identity cards: default-off, private isolation, chosen name, shared count, avatar, authorized follow/block, inbound block, membership revocation PASS");
}finally{await db.close();}
