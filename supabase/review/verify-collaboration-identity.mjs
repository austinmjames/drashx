import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,member,legacy,stranger]=Array.from({length:4},(_,i)=>"22100000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique, add column email_confirmed_at timestamptz");
 const migrations=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort();
 for(const f of migrations.filter(x=>!x.includes("collaboration_identity")))await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 await q("insert into auth.users(id,email,raw_user_meta_data) values($1,'legacy@example.invalid',$2)",[legacy,JSON.stringify({full_name:"Secret Legacy"})]);
 await db.exec(await readFile("supabase/migrations/"+migrations.find(x=>x.includes("collaboration_identity")),"utf8"));
 for(const [id,name,avatar] of [[owner,"Owner Chosen","book"],[member,"מִרְיָם","leaf"],[stranger,"Private Stranger","not-valid"]]){
  await q("insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)",[id,id+"@example.invalid",JSON.stringify({full_name:"Private Account",collaboration_name:name,collaboration_avatar:avatar,profile_details_seen:true})]);
 }
 const p=(await q("insert into public.projects(slug,title,owner_id) values('identity-fixture','Identity fixture',$1) returning id",[owner]))[0].id;
 for(const id of [member,legacy])await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'viewer')",[p,id]);
 const people=()=>q("select * from public.studio_member_names($1) order by user_id",[p]);
 assert.deepEqual(await actor(owner,people),[{user_id:owner,display_name:"Owner Chosen"},{user_id:member,display_name:"מִרְיָם"}]);
 assert.deepEqual(await actor(stranger,people),[]);await assert.rejects(actor(null,people),{code:"42501"});
 assert.deepEqual(await actor(owner,()=>q("select full_name from public.profiles where id=$1",[member])),[]);
 assert.equal((await actor(owner,()=>q("select * from public.studio_member_icons($1) where user_id=$2",[p,legacy])))[0].initials,"");
 const draft=(await q("select handle,avatar_style,show_avatar_project,show_avatar_public,published,public_name from public.public_profile_drafts where user_id=$1",[member]))[0];
 assert.equal(draft.avatar_style.icon,"leaf");assert.equal(draft.show_avatar_project,true);assert.equal(draft.published,false);assert.equal(draft.show_avatar_public,false);assert.equal(draft.public_name,"");
 assert.equal((await actor(null,()=>q("select public.read_public_profile($1) result",[draft.handle])))[0].result,null);
 assert.equal((await actor(null,()=>q("select public.collaboration_identity_available() available")))[0].available,true);
 const links=()=>q("select * from public.studio_member_public_handles($1)",[p]);
 assert.deepEqual(await actor(owner,links),[]);
 await assert.rejects(actor(null,links),{code:"42501"});
 await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[member]);
 await actor(member,()=>q("update public.public_profile_drafts set public_name='Public Chosen',published=true,publication_consent_at=now(),publication_privacy_version='2026-12-15.1' where user_id=$1",[member]));
 assert.deepEqual(await actor(owner,links),[{user_id:member,handle:draft.handle}]);
 assert.deepEqual(await actor(stranger,links),[]);
 await actor(member,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[member]));
 assert.deepEqual(await actor(owner,links),[]);
 const before=(await q("select collaboration_revision::int from public.profiles where id=$1",[member]))[0].collaboration_revision;
 await actor(member,()=>q("update public.profiles set reader_prefs='{}',collaboration_revision=999 where id=$1",[member]));
 assert.equal((await q("select collaboration_revision::int from public.profiles where id=$1",[member]))[0].collaboration_revision,before);
 assert.equal((await actor(member,()=>q("update public.profiles set collaboration_name='Revised Name' where id=$1 and collaboration_revision=$2 returning id",[member,before]))).length,1);
 assert.equal((await actor(member,()=>q("update public.profiles set collaboration_name='Stale Name' where id=$1 and collaboration_revision=$2 returning id",[member,before]))).length,0);
 assert.equal((await actor(owner,people))[1].display_name,"Revised Name");
 await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[member,owner]);assert.equal((await actor(owner,people)).length,1);
 assert.equal((await q("select full_name from public.profiles where id=$1",[member]))[0].full_name,"Private Account");
 console.log("Collaboration identity: signup metadata, legacy no-backfill, private account names, anonymous/public isolation, project scope, avatar, edit and block PASS");
}finally{await db.close();}
