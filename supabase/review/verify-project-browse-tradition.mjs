import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated disposable PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE),db=new PGlite();
const [owner,editor,viewer,outsider]=Array.from({length:4},(_,i)=>`44800000-0000-4000-8000-00000000000${i+1}`);
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
async function actor(id,fn){await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await q("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const value=await fn();await db.exec("commit");return value;}catch(error){await db.exec("rollback");throw error;}}
const read=(id,project)=>actor(id,()=>q("select tradition from public.project_browse_traditions where project_id=$1",[project]));
const write=(id,project,tradition)=>actor(id,()=>q("insert into public.project_browse_traditions(project_id,tradition) values($1,$2) on conflict(project_id) do update set tradition=excluded.tradition returning tradition",[project,tradition]));
try{
 await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
 const files=(await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")&&f<="20261215213100_project_access_translation_base.sql").sort();
 for(const f of files)await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
 await db.exec(await readFile("supabase/migrations/20261216222700_revoke_collaborator_access.sql","utf8"));
 for(const id of [owner,editor,viewer,outsider]){await q("insert into auth.users(id) values($1)",[id]);await q("insert into public.profiles(id,full_name,details_prompted_at) values($1,'Private fixture',now()) on conflict(id) do nothing",[id]);await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[id]);}
 const [project]=await q("insert into public.projects(slug,title,owner_id) values('browse-fixture','Browse fixture',$1) returning id",[owner]);
 const [other]=await q("insert into public.projects(slug,title,owner_id) values('other-browse-fixture','Other fixture',$1) returning id",[outsider]);
 await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'editor','full_editor'),($1,$3,'viewer','read_only')",[project.id,editor,viewer]);
 const sql=await readFile("supabase/migrations/20261222224358_project_browse_tradition.sql","utf8");await db.exec(sql);
 for(const id of [owner,editor,viewer])assert.deepEqual(await read(id,project.id),[]);
 assert.deepEqual(await write(owner,project.id,"christianity"),[{tradition:"christianity"}]);
 for(const id of [owner,editor,viewer])assert.deepEqual(await read(id,project.id),[{tradition:"christianity"}]);
 assert.deepEqual(await read(outsider,project.id),[]);await assert.rejects(read(null,project.id),{code:"42501"});
 assert.deepEqual(await write(outsider,other.id,"judaism"),[{tradition:"judaism"}]);assert.deepEqual(await read(owner,other.id),[]);
 for(const id of [editor,viewer,outsider])await assert.rejects(write(id,project.id,"judaism"),{code:"42501"});
 await assert.rejects(write(owner,project.id,"unknown"),{code:"23514"});
 assert.deepEqual(await write(owner,project.id,null),[{tradition:null}]);
 assert.deepEqual(await read(viewer,project.id),[{tradition:null}]);
 assert.equal((await actor(owner,()=>q("delete from public.project_members where project_id=$1 and user_id=$2 returning user_id",[project.id,viewer]))).length,1);assert.deepEqual(await read(viewer,project.id),[]);
 console.log("Project Browse preference migration: member-only read, owner-only write, no backfill, clear, cross-project isolation and revoked membership PASS");
}finally{await db.close();}
