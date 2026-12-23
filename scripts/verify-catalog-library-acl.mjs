// Disposable local PostgreSQL/PGlite only. Never connects to a hosted database.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to a separately installed PGlite module");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const migrations=(await readdir("supabase/migrations")).filter(f=>f.endsWith(".sql")).sort(),acl=migrations.find(f=>f.endsWith("_harden_catalog_library_acl.sql"));assert(acl);const index=migrations.indexOf(acl);
const sql=await readFile("supabase/tests/catalog_library_acl.sql","utf8"),shell=await readFile("scripts/test-schema.sh","utf8");
const fixtures=[...shell.matchAll(/supabase\/tests\/([^"\n]+\.sql)/g)].map(m=>m[1]).filter(x=>x!=="auth_stub.sql"&&x!=="catalog_library_acl.sql");
const tables=["categories","category_religions","user_library_items","user_library_prefs"],seq=["categories_id_seq","user_library_items_id_seq"];
async function snapshot(db){
 const results=[];const modern=Number((await db.query("select current_setting('server_version_num') as version")).rows[0].version)>=170000;
 for(const role of ["anon","authenticated","service_role"]){
  for(const table of tables){for(const privilege of role==="service_role"?["SELECT","INSERT","UPDATE","DELETE","TRUNCATE","REFERENCES","TRIGGER",...(modern?["MAINTAIN"]:[])]:["SELECT"])results.push((await db.query("select has_table_privilege($1,$2,$3) as allowed",[role,"public."+table,privilege])).rows[0]);}
  for(const name of seq){for(const privilege of role==="service_role"?["SELECT","USAGE","UPDATE"]:["SELECT"])results.push((await db.query("select has_sequence_privilege($1,$2,$3) as allowed",[role,"public."+name,privilege])).rows[0]);}
 }return results;
}
for(const modeled of [false,true]){
 const db=new PGlite();try{
  await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
  if(modeled)await db.exec("alter default privileges in schema public grant all privileges on tables to anon, authenticated, service_role; alter default privileges in schema public grant all privileges on sequences to anon, authenticated, service_role;");
  for(const migration of migrations.slice(0,index))await db.exec(await readFile("supabase/migrations/"+migration,"utf8"));
  const pre=await snapshot(db);let red=false;try{await db.exec(sql);}catch(error){red=String(error.message).includes("catalog ACL write privilege remains");await db.exec("rollback");}assert(red,"pre-migration fixture must reject surplus ACL");
  await db.exec(await readFile("supabase/migrations/"+acl,"utf8"));assert.deepEqual(await snapshot(db),pre,"SELECT and every service-role privilege must remain identical");await db.exec(sql);console.log(modeled?"Supabase default grants":"Normal schema","red-before/green-after, service access, owner-only SELECT and denied DML PASS");
  for(const migration of migrations.slice(index+1))await db.exec(await readFile("supabase/migrations/"+migration,"utf8"));
  if(index+1<migrations.length)await db.exec(sql);
  if(!modeled&&process.env.DRASHX_CATALOG_ACL_ONLY!=="1"){for(const fixture of fixtures){await db.exec("reset role; select set_config('request.jwt.claim.sub','',false); select set_config('request.jwt.claims','',false);");await db.exec(await readFile("supabase/tests/"+fixture,"utf8"));console.log("Schema fixture PASS",fixture);}}
 }finally{await db.close();}
}
