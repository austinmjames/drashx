import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,recipient,member,blocked,other,unconfirmed,spare,mailTarget,legacyTarget,quotaOwner]=Array.from({length:10},(_,i)=>"22900000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const ids=[owner,recipient,member,blocked,other,unconfirmed,spare,mailTarget,legacyTarget,quotaOwner];
const emails=new Map(ids.map((id,i)=>[id,"fixture-"+i+"@example.invalid"]));
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn,jwtEmail=emails.get(id))=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[id??"",JSON.stringify({email:jwtEmail})]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const inbox=id=>actor(id,()=>q("select * from public.my_project_invitations()"));
const count=id=>actor(id,()=>first("select public.my_project_invitation_count() count")).then(x=>x.count);
const outbox=(id,project)=>actor(id,()=>q("select * from public.my_project_invite_outbox($1)",[project]));
const request=(id,project,username,level="full_editor",permissions=[])=>actor(id,()=>first("select public.request_username_project_invite($1,$2,$3,$4) ok",[project,username,level,permissions])).then(x=>x.ok);
const emailInvite=(id,project,email,level="read_only")=>actor(id,()=>first("select public.create_email_project_invite($1,$2,$3,'{}') id",[project,email,level])).then(x=>x.id);
const respond=(id,kind,invite,accept=true,jwtEmail)=>actor(id,()=>first("select public.respond_project_invitation($1,$2,$3) slug",[kind,invite,accept]),jwtEmail).then(x=>x.slug);
const reserve=(id,project,invite)=>actor(id,()=>first("select public.reserve_project_invitation_email($1,$2) data",[project,invite])).then(x=>x.data);
const handle=id=>actor(id,()=>first("select public.my_username_status() status")).then(x=>x.status.handle);
const rejected=(promise,code)=>assert.rejects(promise,{code});
const isMember=(project,id)=>first("select role,access_level,permissions from public.project_members where project_id=$1 and user_id=$2",[project,id]);
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique, add column email_confirmed_at timestamptz, add column phone_confirmed_at timestamptz, add column raw_app_meta_data jsonb default '{}'::jsonb");
 const files=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort();
 for(const f of files)await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of ids){
  await q("insert into auth.users(id,email,email_confirmed_at) values($1,$2,case when $3 then now() else null end)",[id,emails.get(id),id!==unconfirmed]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
 }
 const project=(await first("insert into public.projects(slug,title,owner_id) values('invitation-fixture','Fixture Project',$1) returning id",[owner])).id;
 const otherProject=(await first("insert into public.projects(slug,title,owner_id) values('other-fixture','Other Private Project',$1) returning id",[other])).id;
 const quotaProject=(await first("insert into public.projects(slug,title,owner_id) values('quota-fixture','Quota project',$1) returning id",[quotaOwner])).id;
 await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','read_only')",[project,member]);
 assert.equal((await actor(owner,()=>first("select public.project_invitation_capability() ok"))).ok,false);
 await rejected(request(owner,project,await handle(recipient)),"42501");
 // Existing valid links and acceptance are retained while disabled.
 const legacyInvite=await actor(owner,()=>first("insert into public.project_invites(project_id,email,role,invited_by) values($1,$2,'editor',$3) returning id,token",[project,emails.get(legacyTarget),owner]));
 await q("update private.project_invitation_controls set enabled=true");
 await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[blocked,owner]);
 const rHandle=await handle(recipient),bHandle=await handle(blocked),mHandle=await handle(member),uHandle=await handle(unconfirmed),ownHandle=await handle(owner);
 await rejected(request(member,project,rHandle),"42501");await rejected(request(owner,otherProject,rHandle),"42501");
 await rejected(request(unconfirmed,project,rHandle),"42501");await rejected(request(owner,project,rHandle,"owner"),"42501");
 await rejected(request(owner,project,rHandle,"custom",["add_commentary","add_commentary"]),"42501");
 await rejected(request(owner,project,"invalid name"),"42501");
 await rejected(emailInvite(owner,project,"a,b@example.invalid"),"42501");await rejected(emailInvite(owner,project,"x@example.invalid y@example.invalid"),"42501");
 await rejected(actor(owner,()=>q("insert into public.project_members(project_id,user_id,role) values($1,$2,'viewer')",[project,other])),"42501");
 await rejected(actor(owner,()=>q("insert into public.project_invites(project_id,email,role,invited_by) values($1,'direct@example.invalid','viewer',$2)",[project,owner])),"42501");
 for(const username of [rHandle,bHandle,mHandle,uHandle,ownHandle,"missing-name-fixture"]){assert.equal(await request(owner,project,username,"custom",["add_replies"]),true);}
 assert.equal(await request(owner,project,"@"+rHandle.toUpperCase()),true);
 const requested=await outbox(owner,project);assert.equal(requested.length,6);assert(requested.every(row=>row.state==="pending"&&!Object.hasOwn(row,"recipient_id")&&!Object.hasOwn(row,"exists")));
 assert.equal((await outbox(member,project)).length,0);assert.equal((await outbox(other,project)).length,0);
 assert.equal((await inbox(blocked)).length,0);assert.equal((await inbox(member)).length,0);assert.equal((await inbox(unconfirmed)).length,0);assert.equal(await count(owner),0);
 const rInbox=await inbox(recipient);assert.equal(rInbox.length,1);assert.equal(rInbox[0].project_title,"Fixture Project");assert.equal(rInbox[0].access_level,"custom");assert.deepEqual(rInbox[0].permissions,["add_replies"]);assert(!Object.hasOwn(rInbox[0],"project_id"));
 assert.equal(await count(recipient),1);assert.equal(await isMember(project,recipient),undefined);
 assert.equal(await respond(other,"username",rInbox[0].id),null);
 assert.equal(await respond(owner,"username",rInbox[0].id),null);
 // Username change after request keeps recipient linked by stable account.
 await actor(recipient,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name) values($1,'first-claim-recipient','Private Recipient')",[recipient]));
 assert.equal((await inbox(recipient))[0].id,rInbox[0].id);
 assert.equal(await respond(recipient,"username",rInbox[0].id,false),"");
 assert.equal(await isMember(project,recipient),undefined);assert.equal((await inbox(recipient)).length,0);
 assert.equal((await outbox(owner,project)).find(i=>i.id===rInbox[0].id).state,"declined");
 assert(await request(owner,project,"first-claim-recipient","custom",["add_replies"]));
 const next=(await inbox(recipient))[0];assert.equal(await respond(recipient,"username",next.id),"invitation-fixture");
 assert.deepEqual(await isMember(project,recipient),{role:"viewer",access_level:"custom",permissions:["add_replies"]});
 assert.equal(await respond(recipient,"username",next.id),null);assert.equal(await count(recipient),0);
 // Revocation, expiry and a subsequent block suppress an otherwise valid request.
 assert(await request(owner,project,await handle(spare),"full_editor"));
 let pending=(await inbox(spare))[0];assert(pending);
 assert((await actor(owner,()=>first("select public.revoke_username_project_invite($1,$2) ok",[project,pending.id]))).ok);
 assert.equal(await respond(spare,"username",pending.id),null);
 assert(await request(owner,project,await handle(spare)));
 pending=(await inbox(spare))[0];await q("update private.direct_project_invites set expires_at=now()-interval '1 second' where id=$1",[pending.id]);
 assert.equal(await respond(spare,"username",pending.id),null);
 assert(await request(owner,project,await handle(spare)));
 pending=(await inbox(spare))[0];await q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2)",[spare,owner]);
 assert.equal(await count(spare),0);assert.equal(await respond(spare,"username",pending.id),null);
 await q("delete from private.user_blocks where blocker_id=$1 and blocked_id=$2",[spare,owner]);
 // Existing pending email links are preserved, with their exact role.
 const preserved=await emailInvite(owner,project,emails.get(legacyTarget),"read_only");assert.equal(preserved,legacyInvite.id);
 assert.equal((await first("select token,role from public.project_invites where id=$1",[preserved])).token,legacyInvite.token);
 assert.equal((await first("select role from public.project_invites where id=$1",[preserved])).role,"editor");
 assert.equal((await actor(legacyTarget,()=>first("select public.accept_my_invites() count"))).count,1);
 assert.equal((await isMember(project,legacyTarget)).role,"editor");
 // New email invite cannot autojoin or be consumed by a GET token RPC.
 const mailId=await emailInvite(owner,project,emails.get(mailTarget),"reply_only");
 const mailRow=await first("select token,requires_confirmation,access_level from public.project_invites where id=$1",[mailId]);assert(mailRow.requires_confirmation);
 assert.equal((await actor(owner,()=>q("select * from public.my_project_email_invites($1)",[project]))).find(x=>x.id===mailId).token,mailRow.token);
 assert.deepEqual(await actor(other,()=>q("select * from public.my_project_email_invites($1)",[project])),[]);
 assert.equal(await emailInvite(owner,project,emails.get(mailTarget),"admin"),mailId);
 assert.equal((await first("select access_level from public.project_invites where id=$1",[mailId])).access_level,"reply_only");
 assert.equal((await actor(mailTarget,()=>first("select public.accept_my_invites() count"))).count,0);
 await assert.rejects(actor(mailTarget,()=>q("select public.accept_project_invite($1)",[mailRow.token])),/explicit invitation response required/);
 await assert.rejects(actor(other,()=>q("select public.accept_project_invite($1)",[mailRow.token]),emails.get(mailTarget)),/invite not found/);
 assert.equal(await isMember(project,mailTarget),undefined);
 const link=await actor(mailTarget,()=>first("select public.project_invite_link_state($1) data",[mailRow.token]));assert(link.data.requires_confirmation);assert.equal(link.data.access_level,"reply_only");
 const wrong=await actor(other,()=>first("select public.project_invite_link_state($1) data",[mailRow.token]),emails.get(mailTarget));assert.equal(wrong.data,null);
 assert.equal(await respond(other,"email",mailId,true,emails.get(mailTarget)),null);
 assert.equal((await actor(other,()=>q("select * from public.project_invites where id=$1",[mailId]),emails.get(mailTarget))).length,0);
 assert.equal(await reserve(owner,project,mailId),null);
 await q("update private.project_invitation_controls set email_delivery_enabled=true");
 const booking=await reserve(owner,project,mailId);assert.equal(booking.email,emails.get(mailTarget));assert.equal(booking.token,mailRow.token);assert.match(booking.attempt,/^[a-f0-9-]{36}$/);
 assert.equal(await reserve(owner,project,mailId),null);assert.equal(await reserve(member,project,mailId),null);
 assert.equal(await respond(mailTarget,"email",mailId,false),"");assert.equal(await isMember(project,mailTarget),undefined);
 assert.equal((await actor(owner,()=>q("select * from public.my_project_email_invites($1)",[project]))).find(x=>x.id===mailId).token,null);
 const newMail=await emailInvite(owner,project,emails.get(mailTarget),"reply_only");assert.notEqual(newMail,mailId);
 assert.equal(await respond(mailTarget,"email",newMail),"invitation-fixture");assert.equal((await isMember(project,mailTarget)).access_level,"reply_only");
 assert.equal(await respond(mailTarget,"email",newMail),null);
 // All mail attempts count even when the owner revokes the invitation.
 const toUnknown="not-an-account@example.invalid";
 const unknown=await emailInvite(owner,project,toUnknown);assert(await reserve(owner,project,unknown));
 await actor(owner,()=>q("delete from public.project_invites where id=$1 and accepted_at is null",[unknown]));
 assert.equal((await first("select count(*)::int count from private.project_invite_email_attempts where invite_id=$1",[unknown])).count,1);
 const blockedEmail=await emailInvite(owner,project,emails.get(blocked));assert.equal(await reserve(owner,project,blockedEmail),null);
 // Verified account requirement and anti-abuse request cap.
 for(let i=0;i<30;i++)assert(await request(quotaOwner,quotaProject,"missing-quota-"+i));
 await rejected(request(quotaOwner,quotaProject,"missing-quota-30"),"54000");
 await rejected(actor(other,()=>q("select * from private.direct_project_invites")),"42501");
 await rejected(actor(null,()=>q("select public.my_project_invitation_count()")),"42501");
 // Disabling new creation leaves existing response/revocation paths working.
 await q("update private.project_invitation_controls set enabled=false");
 await rejected(request(owner,project,"another-missing-name"),"42501");
 console.log("Direct invitations exact schema: non-enumerating outbox, stable identity, custom access, decline/accept/revoke/expiry/block, explicit email, verified address, provider quotas retained, legacy compatibility PASS");
}finally{await db.close();}
