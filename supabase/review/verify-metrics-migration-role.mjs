import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";

const password = process.env.QA_PG_TEST_PASSWORD;
if (!/^[a-f0-9]{48}$/.test(password ?? "") || Number(process.env.QA_PG_PORT) !== 57541) {
  throw new Error("Disposable loopback PostgreSQL only");
}
const options = {host:"127.0.0.1", port:57541, database:"postgres", password, connectionTimeoutMillis:1500};
const admin = new Client({...options,user:"drashx_qa_admin"});
const migrator = new Client({...options,user:"drashx_qa_migrator"});
await admin.connect();
try {
  await admin.query(`create role drashx_qa_migrator login createrole nosuperuser nocreatedb nobypassrls password '${password}';
    create role anon nologin; create role authenticated nologin; create role service_role nologin;
    grant create on database postgres to drashx_qa_migrator;
  `);
  await migrator.connect();
  await migrator.query("create schema private; revoke all on schema private from public; grant usage on schema private to authenticated;");
  await migrator.query(await readFile(new URL("../migrations/20261220143034_analytics_attempt_budget.sql",import.meta.url),"utf8"));
  const {rows} = await admin.query(`select c.relname, r.rolname, c.relrowsecurity
    from pg_class c join pg_roles r on r.oid=c.relowner join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relname in ('metrics_delivery_limits','metrics_delivery_usage') order by c.relname`);
  assert.deepEqual(rows, [
    {relname:"metrics_delivery_limits",rolname:"drashx_metrics_budget_owner",relrowsecurity:true},
    {relname:"metrics_delivery_usage",rolname:"drashx_metrics_budget_owner",relrowsecurity:true},
  ]);
  assert.equal((await admin.query("select has_schema_privilege('drashx_metrics_budget_owner','private','CREATE') allowed")).rows[0].allowed,false);
  for (const role of ["anon","authenticated","service_role","drashx_metrics_reserver"]) {
    assert.equal((await admin.query("select has_table_privilege($1,'private.metrics_delivery_limits','SELECT') allowed",[role])).rows[0].allowed,false);
    assert.equal((await admin.query("select has_function_privilege($1,'private.reserve_public_metrics_attempt()','EXECUTE') allowed",[role])).rows[0].allowed,role==="drashx_metrics_reserver");
  }
  await migrator.query("set role drashx_metrics_budget_owner");
  assert.equal((await migrator.query("select count(*)::int n from private.metrics_delivery_limits")).rows[0].n,0);
  await migrator.query("reset role");
  console.log("Non-superuser CREATEROLE migration succeeds; isolated no-login owner, RLS, and least-privilege grants verified.");
} finally {
  await migrator.end().catch(()=>{});
  await admin.end();
}
