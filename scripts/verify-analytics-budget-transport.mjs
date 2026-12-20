import assert from "node:assert/strict";
import { Pool } from "pg";
import { X509Certificate } from "node:crypto";
import { analyticsPoolOptions, metricsIdentityFence } from "../lib/analytics-budget-settings.mjs";
const ref="exampleabcxyz0123456";
assert.equal(ref.length,20);
const environment={
  NEXT_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co`,
  DRASHX_METRICS_BUDGET_POOL_HOST:"aws-0-us-east-1.pooler.supabase.com",
  DRASHX_METRICS_BUDGET_PASSWORD:"synthetic-local-only-secret",
};
const verified=analyticsPoolOptions(environment);
assert.equal(verified.user,`drashx_metrics_client.${ref}`);
assert.equal(verified.port,6543);
assert.equal(verified.ssl.rejectUnauthorized,true);
assert.equal(verified.ssl.servername, environment.DRASHX_METRICS_BUDGET_POOL_HOST);
const ca = new X509Certificate(verified.ssl.ca);
assert.equal(ca.fingerprint256, "80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA");
assert.equal(ca.ca, true);
assert.equal(ca.verify(ca.publicKey), true);
assert.equal(verified.max,1);
assert.equal(verified.statement_timeout<verified.query_timeout,true);
const pool=new Pool(verified);
assert.equal(pool.totalCount,0);
await pool.end();
for(const env of [
  {...environment,DRASHX_METRICS_BUDGET_POOL_HOST:"aws-0-us-east-1.pooler.supabase.com.attacker.invalid"},
  {...environment,DRASHX_METRICS_BUDGET_POOL_HOST:"https://aws-0-us-east-1.pooler.supabase.com"},
  {...environment,NEXT_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co/other`},
  {...environment,NEXT_PUBLIC_SUPABASE_URL:`http://${ref}.supabase.co`},
  {...environment,NEXT_PUBLIC_SUPABASE_URL:`https://${ref}.supabase.co:6443`},
  {...environment,DRASHX_METRICS_BUDGET_PASSWORD:" "},
]) assert.equal(analyticsPoolOptions(env),null);
assert.match(metricsIdentityFence,/session_user = current_user/);
assert.match(metricsIdentityFence,/drashx_metrics_reserver/);
assert.match(metricsIdentityFence,/not r\.rolsuper/);
assert.match(metricsIdentityFence,/else false/);
console.log("Pool options pin TLS, Supabase transaction pooler, project ref, role and timeouts without opening a database connection.");

const { createMetricsReservation } = await import("../lib/analytics-budget-transport.mjs");
function fixture(query) {
  const state = {close:[],sql:[]};
  const pool = {connect:async()=>({
    query:async sql=>{state.sql.push(sql);return await query();},
    release:destroy=>state.close.push(destroy),
  })};
  return [pool,state];
}
for(const rows of [[{allowed:true}],[{allowed:false}],[{allowed:"true"}],[],[{allowed:true},{allowed:true}]]) {
  const [f, state]=fixture(async()=>({rows}));
  assert.equal(await createMetricsReservation(f)(),rows.length===1 && rows[0].allowed===true);
  assert.deepEqual(state.sql,[metricsIdentityFence]);
  assert.deepEqual(state.close,[false]);
}
{
  const [f,state]=fixture(async()=>{throw Error("Database refused role");});
  assert.equal(await createMetricsReservation(f)(),false);
  assert.deepEqual(state.close,[true]);
}
{
  const [f,state]=fixture(()=>new Promise(resolve=>setTimeout(()=>resolve({rows:[{allowed:true}]}),55)));
  const reserve=createMetricsReservation(f,{timeoutMs:12});
  const timed=reserve();
  assert.equal(await reserve(),false);
  assert.equal(await timed,false);
  await new Promise(resolve=>setTimeout(resolve,60));
  assert.deepEqual(state.close,[true]);
}
{
  let connect;
  const pool={connect:()=>new Promise(resolve=>{connect=resolve;})};
  const reserve=createMetricsReservation(pool,{timeoutMs:12});
  assert.equal(await reserve(),false);
  assert.equal(await reserve(),false);
  let queried=false;let destroyed=false;
  connect({query:()=>{queried=true;},release:flag=>{destroyed=flag;}});
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(queried,false);
  assert.equal(destroyed,true);
}
console.log("Budget transport refuses overlap, errors, malformed responses, late clients and timed-out queries.");
