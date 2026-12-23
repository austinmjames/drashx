import assert from "node:assert/strict";
import {readFile,readdir,writeFile} from "node:fs/promises";
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const [owner,pro,free,mail,single,oldApi,other,skip,legacyRecipient]=Array.from({length:9},(_,i)=>"38000000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const ids=[owner,pro,free,mail,single,oldApi,other,skip,legacyRecipient];
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const actor=async(id,fn)=>{await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[id??"",JSON.stringify({email:id?id+"@example.invalid":""})]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}};
const json=(id,sql,args=[])=>actor(id,()=>first(sql,args)).then(x=>x.data);
const manage=id=>json(id,"select public.my_project_credit_choices() data");
const inviteOptions=id=>json(id,"select public.invite_credit_options() data");
const global=(id,name,allow,rev=0)=>json(id,"select public.set_my_publication_credit($1,$2,$3) data",[name,allow,rev]);
const set=(id,p,mode,credit="",rev=0)=>json(id,"select public.set_my_project_credit_choice($1,$2,$3,$4) data",[p,mode,credit,rev]);
const credits=(id,p)=>json(id,"select public.project_credit_candidates($1) data",[p]);
const handle=id=>first("select handle from private.usernames where user_id=$1",[id]).then(x=>x.handle);
const member=(p,id)=>first("select role from public.project_members where project_id=$1 and user_id=$2",[p,id]);
const direct=async(id,p)=>{await actor(owner,()=>q("select public.request_username_project_invite($1,$2,'full_editor','{}')",[p,awaitableHandles.get(id)]));return (await actor(id,()=>q("select * from public.my_project_invitations()"))).find(x=>x.project_title===projectNames.get(p));};
const respond=(id,kind,invite,mode,credit="",globalRev=0,name=null)=>json(id,"select public.respond_project_invitation_with_credit($1,$2,$3,$4,$5,$6,$7) data",[kind,invite,0,mode,credit,globalRev,name]);
const redeem=(id,token,mode,credit="",rev=0,name=null)=>json(id,"select public.redeem_single_use_project_invite_with_credit($1,$2,$3,$4,$5,$6) data",[token,0,mode,credit,rev,name]);
const awaitableHandles=new Map(),projectNames=new Map();
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 await db.exec("alter table auth.users add column email text unique, add column email_confirmed_at timestamptz, add column raw_app_meta_data jsonb default '{}'::jsonb");
 for(const f of (await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")).sort())await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 for(const id of ids){
  const entitlement=id===pro||id===single?{drashx_author_pro_until:"2099-01-01T00:00:00Z"}:{};
  await q("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data,raw_app_meta_data) values($1,$2,now(),$3,$4)",[id,id+"@example.invalid",JSON.stringify({full_name:"Private Account",drashx_author_pro_until:"2099-01-01T00:00:00Z"}),JSON.stringify(entitlement)]);
  await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);
  awaitableHandles.set(id,await handle(id));
 }
 const create=async(slug,title,who=owner)=>{const p=(await first("insert into public.projects(slug,title,owner_id) values($1,$2,$3) returning id",[slug,title,who])).id;projectNames.set(p,title);return p;};
 const p=await create("credit-one","Credit One"),p2=await create("credit-two","Credit Two"),p3=await create("credit-three","Credit Three"),p4=await create("credit-four","Credit Four"),unshared=await create("credit-other","Other Secret",other);
 for(const id of [pro,free])for(const project of [p,p2])await q("insert into public.project_members(project_id,user_id,role) values($1,$2,'editor')",[project,id]);
 await q("update private.publication_credit_controls set enabled=true");
 await q("update private.project_invitation_controls set enabled=true,single_use_enabled=true,pending_access_enabled=true");
 assert.equal((await inviteOptions(pro)).enabled,false);
 assert.equal(await set(pro,p,"custom","Not yet"),false);
 await global(pro,"Global Pen",true);await global(free,"Free Default",false);await global(mail,"",true);await global(oldApi,"Old Global",false);await global(skip,"Skip Global",false);
 await q("update private.project_credit_choice_controls set enabled=true");
 assert.equal((await manage(pro)).pro,true);assert.equal((await manage(free)).pro,false); // metadata spoof ignored
 assert.equal(await set(free,p,"custom","Not entitled"),false);
 assert.equal(await set(pro,unshared,"custom","Not a member"),false);
 assert.equal(await set(pro,p,"custom","First Book Pen"),true);
 assert.equal(await set(pro,p,"custom","Stale Override"),false);
 assert.equal(await set(pro,p2,"custom","Second Book Pen"),true);
 const book=await first("select id from public.books where slug='genesis'");
 const ch=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
 const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[ch.id]);
 for(const project of [p,p2])await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,body) values($1,$2,$3,0,'note','Authored work'),($1,$2,$4,1,'note','Free work')",[project,verse.id,pro,free]);
 const name=async(project,id)=>(await credits(owner,project)).candidates.find(c=>c.user_id===id)?.name;
 assert.equal(await name(p,pro),"First Book Pen");assert.equal(await name(p2,pro),"Second Book Pen");assert.equal(await name(p,free),"Free Default");
 if(process.env.DRASHX_PROJECT_CREDIT_PDF_FIXTURE)await writeFile(process.env.DRASHX_PROJECT_CREDIT_PDF_FIXTURE,JSON.stringify([await credits(owner,p),await credits(owner,p2)]));
 await q("update auth.users set raw_app_meta_data='{}' where id=$1",[pro]);assert.equal((await manage(pro)).pro,false);
 assert.equal(await set(pro,p,"custom","Expired Pro new name",1),false);assert.equal(await name(p,pro),"First Book Pen");
 assert.equal(await set(pro,p,"global","",1),true);assert.equal(await name(p,pro),"Global Pen");
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[p2,pro]);
 await q("update public.projects set title='Renamed Private Project' where id=$1",[p2]);
 const departed=(await manage(pro)).projects.find(x=>x.id===p2);assert.equal(departed.member,false);assert.equal(departed.title,"Credit Two");assert.equal(departed.printed_name,"Second Book Pen");
 assert.equal(await set(pro,p2,"global","",1),false);assert.equal(await name(p2,pro),"Second Book Pen");
 await q("update private.project_credit_choice_controls set enabled=false");assert.equal(await set(pro,p2,"withhold","",1),true);assert.equal(await name(p2,pro),null);
 await q("update private.project_credit_choice_controls set enabled=true");
 await assert.rejects(actor(free,()=>q("select * from private.project_credit_choices")),{code:"42501"});
 assert(!JSON.stringify(await manage(free)).includes("Second Book Pen"));
 // A free user's forged custom option must roll back acceptance; choosing a
 // new global Credit then joins exactly once and changes global explicitly.
 const inv=await direct(free,p3);assert(inv);
 await assert.rejects(respond(free,"username",inv.id,"custom","Forged override",1),{code:"22023"});
 assert.equal(await member(p3,free),undefined);assert.equal((await first("select state from private.direct_project_invites where id=$1",[inv.id])).state,"pending");
 await assert.rejects(respond(free,"username",inv.id,"new-global","Stale global",0),{code:"22023"});
 assert.equal(await respond(free,"username",inv.id,"new-global","Free Updated Global",1),"credit-three");
 assert.equal((await inviteOptions(free)).global.credit,"Free Updated Global");
 assert.equal(await respond(free,"username",inv.id,"new-global","Replay",2),null);
 assert.equal((await inviteOptions(free)).global.credit,"Free Updated Global");
 // Approved username choice on a modern email invitation, confirmed account.
 const emailId=await actor(owner,()=>first("select public.create_email_project_invite($1,$2,'full_editor','{}') id",[p3,mail+"@example.invalid"]));
 const mailName=await handle(mail);
 await actor(mail,()=>q("insert into public.public_profile_drafts(user_id,handle) values($1,'approved-credit-newhandle')",[mail]));
 await assert.rejects(respond(mail,"email",emailId.id,"username","",1,mailName),{code:"22023"});assert.equal(await member(p3,mail),undefined);
 assert.equal(await respond(mail,"email",emailId.id,"username","",1,"approved-credit-newhandle"),"credit-three");
 assert.equal((await manage(mail)).projects.find(x=>x.id===p3).printed_name,"approved-credit-newhandle");
 // Single-use invitation + Pro override; wrong account cannot consume via invalid choice;
 // successful replay cannot edit the received user's credit.
 await actor(owner,()=>q("select public.create_single_use_project_invite($1,'full_editor','{}')",[p4]));
 const one=(await actor(owner,()=>q("select * from public.my_single_use_project_invites($1)",[p4])))[0];
 await assert.rejects(redeem(other,one.token,"custom","No Pro"),{code:"22023"});assert.equal(await member(p4,other),undefined);
 assert.equal(await redeem(single,one.token,"custom","One Book Only"),"credit-four");assert.equal((await manage(single)).projects.find(x=>x.id===p4).printed_name,"One Book Only");
 assert.equal(await redeem(skip,one.token,"withhold"),null);assert.equal(await member(p4,skip),undefined);
 // Old API joining under active gate defaults withheld. Explicit skip leaves
 // global name untouched. No cross-project leak, no public profile mutation.
 let old=await direct(oldApi,p3);assert.equal(await json(oldApi,"select public.respond_project_invitation('username',$1,true,0) data",[old.id]),"credit-three");
 assert.equal((await manage(oldApi)).projects.find(x=>x.id===p3).printed_name,null);assert.equal((await inviteOptions(oldApi)).global.credit,"Old Global");
 let skipped=await direct(skip,p3);assert.equal(await respond(skip,"username",skipped.id,"withhold"),"credit-three");assert.equal((await manage(skip)).projects.find(x=>x.id===p3).printed_name,null);
 assert.equal((await inviteOptions(skip)).global.credit,"Skip Global");
 await global(legacyRecipient,"Legacy Global",false);
 await q("insert into public.project_invites(project_id,email,invited_by,role,requires_confirmation) values($1,$2,$3,'editor',false)",[p3,legacyRecipient+"@example.invalid",owner]);
 assert.equal(await json(legacyRecipient,"select public.accept_my_invites() data"),1);
 assert.equal((await manage(legacyRecipient)).projects.find(x=>x.id===p3).printed_name,null);assert.equal((await inviteOptions(legacyRecipient)).global.credit,"Legacy Global");
 assert.equal(await credits(other,p),null);
 assert.equal((await q("select count(*)::int n from public.public_profile_drafts where published"))[0].n,0);
 const prefs=(id,useName,credit,defaultRole,customRole,rev)=>json(id,"select public.set_my_publication_credit_preferences($1,$2,false,$3,$4,$5) data",[useName,credit,defaultRole,customRole,rev]);
 const projectPrefs=(id,project,mode,credit,role,rev)=>json(id,"select public.set_my_project_credit_preferences($1,$2,$3,$4,$5) data",[project,mode,credit,role,rev]);
 const candidate=async(project,id)=>(await credits(owner,project)).candidates.find(c=>c.user_id===id);
 await q("update public.profiles set collaboration_name='Approved default name' where id=$1",[pro]);
 let revision=(await manage(pro)).global.revision;
 assert.equal(await prefs(pro,true,"Approved default name","Author","",revision),null); // new gate remains off
 await q("update private.publication_credit_preferences_controls set enabled=true");
 assert.equal(await prefs(pro,true,"Wrong snapshot","Author","",revision),null);
 assert.equal(await prefs(pro,true,"Approved default name","Bad\nrole","",revision),null);
 let approved=await prefs(pro,true,"Approved default name","Author","",revision);
 assert(approved.use_name);assert.equal(approved.default_role,"Author");
 assert.equal((await candidate(p,pro)).name,"Approved default name");assert.equal((await candidate(p,pro)).preferred_role,"Author");
 await q("update public.profiles set collaboration_name='Private changed name' where id=$1",[pro]);
 assert.equal((await candidate(p,pro)).name,"Approved default name"); // no implicit new consent
 approved=await prefs(pro,false,"Custom Pen","Author","Scholar",approved.revision);
 assert.equal((await candidate(p,pro)).name,"Custom Pen");assert.equal((await candidate(p,pro)).preferred_role,"Scholar");
 await q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[pro,JSON.stringify({drashx_author_pro_until:"2099-01-01T00:00:00Z"})]);
 revision=(await manage(pro)).projects.find(x=>x.id===p).revision;
 assert.equal(await projectPrefs(pro,p,"custom","Project role pen","Research editor",revision),true);
 assert.equal(await projectPrefs(pro,p,"global","","stale role",revision),false);
 assert.equal((await candidate(p,pro)).name,"Project role pen");assert.equal((await candidate(p,pro)).preferred_role,"Research editor");
 let freeRev=(await manage(free)).projects.find(x=>x.id===p).revision;
 assert.equal(await projectPrefs(free,p,"global","","Forged role",freeRev),false);
 assert.equal(await projectPrefs(pro,unshared,"custom","Forbidden","Other",0),false);
 await q("update auth.users set raw_app_meta_data='{}' where id=$1",[pro]);
 revision=(await manage(pro)).projects.find(x=>x.id===p).revision;
 assert.equal(await projectPrefs(pro,p,"custom","Project role pen","Changed after lapse",revision),false);
 assert.equal((await candidate(p,pro)).preferred_role,"Research editor");
 assert.equal(await projectPrefs(pro,p,"withhold","","",revision),true);
 assert.equal((await candidate(p,pro)).name,null);assert.equal((await candidate(p,pro)).preferred_role,null);
 assert.equal((await q("select count(*)::int n from public.public_profile_drafts where published"))[0].n,0);
 await assert.rejects(actor(null,()=>q("select public.set_my_publication_credit_preferences(true,'Name',false,'Author','',0)")),{code:"42501"});
 await assert.rejects(actor(free,()=>q("select * from private.publication_credit_preferences_controls")),{code:"42501"});
 console.log("Name snapshot consent, global default/custom roles, project role precedence, gate, stale, Pro lapse, withdrawal and privilege checks PASS");
 console.log("Project Credit SQL: entitlement, independent override precedence, lapse/leave and snapshot privacy, modern username/email/single accepts, atomic rollback, skip and replay, old API pending, gate-off withdrawal PASS");
}finally{await db.close();}
