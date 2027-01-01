// Disposable-only PostgreSQL catalog audit. Never connects to hosted Supabase.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to the isolated development-only PGlite module");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const files=(await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort(),migration=files.find(f=>f.endsWith("_harden_security_definer_role_grants.sql"));assert(migration);const index=files.indexOf(migration);
const fixture=await readFile("supabase/tests/security_definer_grants.sql","utf8");
const changed=["public.accept_my_invites()","public.accept_project_invite(text)","public.has_current_legal_acceptance(uuid)","public.search_public_profiles(text)","public.seed_project_book(bigint, bigint)"].sort();
async function audit(db){return (await db.query(`select format('%I.%I(%s)',n.nspname,p.proname,oidvectortypes(p.proargtypes)) signature,p.proconfig config,
 exists(select 1 from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a where a.grantee=0 and a.privilege_type='EXECUTE') as public_execute,
 has_function_privilege('anon',p.oid,'EXECUTE') as anon,has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,has_function_privilege('service_role',p.oid,'EXECUTE') as service,
 has_function_privilege('supabase_auth_admin',p.oid,'EXECUTE') as auth_admin,has_function_privilege('drashx_metrics_reserver',p.oid,'EXECUTE') as metrics
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where p.prosecdef and n.nspname in ('public','private') order by signature`)).rows;}
async function expectRejected(db,expected){let rejected=false;try{await db.exec(fixture);}catch(error){rejected=String(error.message).includes(expected);await db.exec("rollback");}assert(rejected,"audit must reject "+expected);}
let normal;
for(const modeled of [false,true]){
 const db=new PGlite();try{
  await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));await db.exec("create role supabase_auth_admin nologin");
  if(modeled)await db.exec("alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;");
  for(const f of files.slice(0,index))await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
  const before=await audit(db);
  // The historical migration predates several currently reviewed endpoints.
  // Compare its exact explicit vs hosted-default catalogs here; use the latest
  // allowlist only after ALL migrations have been applied.
  if(!modeled){normal=before;}else{
   assert.deepEqual(before.filter(row=>row.service&&!normal.find(ref=>ref.signature===row.signature)?.service).map(row=>row.signature).sort(),changed);
  }
  await db.exec(await readFile("supabase/migrations/"+migration,"utf8"));
  const after=await audit(db);assert.deepEqual(after,normal,"Every role and fixed path must equal the explicit normal baseline");
  for(const f of files.slice(index+1))await db.exec(await readFile("supabase/migrations/"+f,"utf8"));
  await db.exec(fixture);
  for(const [mutation,revert,expected] of [
   ["grant execute on function public.accept_my_invites() to public","revoke execute on function public.accept_my_invites() from public","SECURITY DEFINER PUBLIC EXECUTE"],
   ["grant execute on function public.seed_project_book(bigint,bigint) to anon","revoke execute on function public.seed_project_book(bigint,bigint) from anon","Unexpected SECURITY DEFINER anon grants"],
   ["grant execute on function public.search_public_profiles(text) to service_role","revoke execute on function public.search_public_profiles(text) from service_role","Unexpected SECURITY DEFINER service grants"],
   ["alter function public.accept_my_invites() set search_path=public,pg_temp","alter function public.accept_my_invites() set search_path=''","SECURITY DEFINER search path not fixed"],
   ["revoke execute on function public.search_public_profiles(text) from anon","grant execute on function public.search_public_profiles(text) to anon","Unexpected SECURITY DEFINER anon grants"],
   ["grant execute on function private.reserve_public_metrics_attempt() to service_role","revoke execute on function private.reserve_public_metrics_attempt() from service_role","Unexpected SECURITY DEFINER service grants"],
   ["grant execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) to service_role","revoke execute on function public.save_my_text_ranking(bigint,text,text,text[],bigint) from service_role","Unexpected SECURITY DEFINER service grants"],
  ]){await db.exec(mutation);await expectRejected(db,expected);await db.exec(revert);}
  await db.exec(fixture);console.log(modeled?"Modeled default grants":"Explicit normal grants",after.length,"definer functions, fixed paths, exact role grants, dedicated auth/metrics, seven mutation checks PASS");
 }finally{await db.close();}
}
