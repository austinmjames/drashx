import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client, Pool } from "pg";
import { handlePublicPageView } from "../../lib/analytics-delivery.ts";
import { analyticsNoticeVersion } from "../../lib/analytics-privacy.ts";
import { createMetricsReservation } from "../../lib/analytics-budget-transport.mjs";

const password = process.env.QA_PG_TEST_PASSWORD;
if (!/^[a-f0-9]{48}$/.test(password ?? "") || Number(process.env.QA_PG_PORT) !== 57541) {
  throw new Error("Disposable loopback PostgreSQL only");
}
const options = {host:"127.0.0.1", port:57541, database:"postgres", password, connectionTimeoutMillis:1500};
const admin = new Client({...options,user:"drashx_qa_admin"});
const pool = new Pool({...options,user:"drashx_metrics_client",max:1,statement_timeout:250,query_timeout:350});
pool.on("error", () => {});
await admin.connect();
try {
  await admin.query("create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema private");
  await admin.query(await readFile(new URL("../migrations/20261220143034_analytics_attempt_budget.sql",import.meta.url),"utf8"));
  await admin.query(`create role drashx_metrics_client login password '${password}' in role drashx_metrics_reserver`);
  const reserve = createMetricsReservation(pool);
  const delivered = [];
  let enabled = true;
  let authorized = true;
  let deliverySucceeded = true;
  const expectedOrigin = "https://www.drashx.com";
  const body = {version:analyticsNoticeVersion,page:"public_reader",visit:"123.456"};
  const send = async (value=body, headers={}) => handlePublicPageView(
    new Request(expectedOrigin+"/api/metrics/public-page", {
      method:"POST",
      headers: {"Content-Type":"application/json",origin:expectedOrigin,"sec-fetch-site":"same-origin",...headers},
      body:JSON.stringify(value),
    }),
    {enabled,origin:expectedOrigin,authorize:async()=>authorized,reserve,deliver:async payload=>{
      delivered.push(payload); return deliverySucceeded;
    }},
  );
  const counters = async() => (await admin.query("select minute_attempts,day_attempts from private.metrics_delivery_usage")).rows[0];
  assert.equal((await send()).status,503,"absence of limits refuses");
  await admin.query("insert into private.metrics_delivery_limits(enabled,minute_cap,day_cap) values (false,3,3)");
  assert.equal((await send()).status,503,"disabled limits refuse");
  await admin.query("update private.metrics_delivery_limits set enabled=true");
  enabled=false; assert.equal((await send()).status,404); enabled=true;
  assert.equal((await send(body,{"sec-gpc":"1"})).status,403);
  assert.equal((await send(body,{origin:"https://other.invalid"})).status,403);
  assert.equal((await send({...body, privateText:"synthetic manuscript"})).status,400);
  assert.equal((await send({...body,page:"project"})).status,400);
  authorized=false; assert.equal((await send()).status,503); authorized=true;
  assert.equal(delivered.length,0);
  assert.deepEqual(await counters(),{minute_attempts:0,day_attempts:0});
  assert.equal((await send()).status,204);
  assert.equal(delivered.length,1);
  assert.deepEqual(delivered[0],{
    client_id:"123.456",
    consent:{ad_user_data:"DENIED",ad_personalization:"DENIED"},
    events:[{name:"page_view",params:{page_title:"Public Reader",page_location:expectedOrigin+"/read",page_referrer:""}}],
  });
  deliverySucceeded=false; assert.equal((await send()).status,503); deliverySucceeded=true;
  assert.equal((await send()).status,204);
  assert.equal((await send()).status,503,"budget exhausted");
  assert.equal(delivered.length,3,"failed provider attempt is never refunded or retried");
  assert.deepEqual(await counters(),{minute_attempts:3,day_attempts:3});
  console.log("Actual request handler, loopback pg transport, private aggregate budget and captured sanitized payload passed. No external provider calls.");
} finally {
  await pool.end();
  await admin.end();
}
