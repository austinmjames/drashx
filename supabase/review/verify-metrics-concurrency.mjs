import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Client } from "pg";
import { metricsIdentityFence } from "../../lib/analytics-budget-settings.mjs";

const host = '127.0.0.1';
const port = Number(process.env.QA_PG_PORT);
if (!process.env.QA_PG_TEST_PASSWORD || port !== 57541)
  throw new Error("A disposable local test server is required, never a hosted database.");
const lease = "select private.reserve_public_metrics_attempt() as allowed";
const clients = [];
async function connect(user = "drashx_qa_admin") {
  const c = new Client({
    host, port, user, database: "postgres", password: process.env.QA_PG_TEST_PASSWORD,
    connectionTimeoutMillis: 2500, statement_timeout: 1200, query_timeout: 2600,
  });
  clients.push(c);
  await c.connect();
  return c;
}
const db = await connect();
try {
  await db.query(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin;
    create schema private;
  `);
  await db.query(await readFile(new URL("../migrations/20261220143034_analytics_attempt_budget.sql", import.meta.url), "utf8"));
  const password = process.env.QA_PG_TEST_PASSWORD;
  assert.match(password, /^[0-9a-f]{48}$/);
  await db.query(`create role drashx_metrics_client login password '${password}' in role drashx_metrics_reserver`);
  const keeper = await connect();
  const callers = await Promise.all(Array.from({length:8}, () => connect("drashx_metrics_client")));
  const attemptReservation = async c => (await c.query(lease)).rows[0].allowed;
  const counters = async () => (await db.query("select minute_attempts,day_attempts from private.metrics_delivery_usage")).rows[0];
  assert.equal(await attemptReservation(callers[0]), false, "absence of limits must refuse even a legitimate reserver");
  await db.query("insert into private.metrics_delivery_limits (enabled,minute_cap,day_cap) values (false,3,3)");
  assert.equal(await attemptReservation(callers[0]), false, "disabled budget must refuse");
  await db.query("update private.metrics_delivery_limits set enabled=true");
  for (const table of ["metrics_delivery_usage", "metrics_delivery_limits"]) {
    await keeper.query("begin");
    try {
      await keeper.query(`select singleton from private.${table} where singleton for update`);
      const denied=await Promise.all(callers.map(attemptReservation));
      assert.deepEqual(denied,Array(8).fill(false), `all clients refuse while ${table} is locked`);
      assert.deepEqual(await counters(),{minute_attempts:0,day_attempts:0});
    } finally {await keeper.query("rollback");}
  }
  await callers[0].query("begin");
  assert.equal(await attemptReservation(callers[0]),true);
  assert.equal(await attemptReservation(callers[1]),false,"in-flight reservation must not allow a second one through");
  await callers[0].query("rollback");
  assert.deepEqual(await counters(),{minute_attempts:0,day_attempts:0});
  let allowed=0;
  for(let n=0;n<6;n++) allowed+=(await Promise.all(callers.map(attemptReservation))).filter(Boolean).length;
  assert.equal(allowed,3);
  assert.equal((await counters()).day_attempts,allowed);
  assert.equal(await attemptReservation(callers[0]),false,"daily cap must block further attempts");
  await assert.rejects(callers[0].query("select * from private.metrics_delivery_usage"),{code:"42501"});
  await assert.rejects(callers[0].query("update private.metrics_delivery_limits set enabled=false"),{code:"42501"});
  for (const role of ["anon","authenticated","service_role"]) {
    const untrusted=await connect();
    await untrusted.query(`set role ${role}`);
    await assert.rejects(untrusted.query(lease),{code:"42501"});
  }
  // Validate the app query using a real login. Superuser and SET ROLE alone never pass.
  await db.query("update private.metrics_delivery_usage set minute_attempts=0,day_attempts=0");
  assert.equal((await db.query(metricsIdentityFence)).rows[0].allowed,false);
  await db.query("set role drashx_metrics_client");
  assert.equal((await db.query(metricsIdentityFence)).rows[0].allowed,false, "SET ROLE is not the dedicated login");
  assert.equal(await attemptReservation(db),false, "direct security-definer call must reject SET ROLE");
  await db.query("reset role");
  const scoped=await connect("drashx_metrics_client");
  assert.equal((await scoped.query(metricsIdentityFence)).rows[0].allowed,true);
  await db.query("grant authenticated to drashx_metrics_client");
  assert.equal((await scoped.query(metricsIdentityFence)).rows[0].allowed,false, "unexpected extra grant must close the connector");
  assert.equal(await attemptReservation(scoped),false, "the SQL function itself refuses role drift");
  assert.equal((await counters()).day_attempts,1);
  await db.query("revoke authenticated from drashx_metrics_client");
  const now = "clock_timestamp()";
  await db.query("update private.metrics_delivery_limits set minute_cap=2,day_cap=5");
  await db.query(`update private.metrics_delivery_usage set minute_bucket=date_trunc('minute',${now},'UTC'),day_bucket=(${now} at time zone 'UTC')::date, minute_attempts=2,day_attempts=2`);
  assert.equal(await attemptReservation(scoped),false,"minute cap independently blocks");
  await db.query("update private.metrics_delivery_usage set minute_bucket=minute_bucket - interval '1 minute'");
  assert.equal(await attemptReservation(scoped),true,"next minute resets only minute attempts");
  assert.deepEqual(await counters(),{minute_attempts:1,day_attempts:3});
  await db.query("update private.metrics_delivery_usage set day_attempts=5");
  assert.equal(await attemptReservation(scoped),false,"day cap independently blocks");
  await db.query("update private.metrics_delivery_usage set day_bucket=day_bucket-1,minute_bucket=minute_bucket-interval '1 day'");
  assert.equal(await attemptReservation(scoped),true,"next day resets both budgets");
  assert.deepEqual(await counters(),{minute_attempts:1,day_attempts:1});
  await db.query("update private.metrics_delivery_usage set minute_bucket=minute_bucket+interval '1 day'");
  assert.equal(await attemptReservation(scoped),false,"clock reversal cannot reopen a budget");
  await db.query("delete from private.metrics_delivery_usage");
  assert.equal(await attemptReservation(scoped),false,"missing counter fails closed");
  assert.equal((await db.query("select has_schema_privilege('drashx_metrics_budget_owner','private','CREATE') allowed")).rows[0].allowed,false);
  for (const role of ["drashx_metrics_budget_owner","drashx_metrics_reserver"]) {
    assert.equal((await db.query("select rolcanlogin from pg_roles where rolname=$1",[role])).rows[0].rolcanlogin,false);
  }
  console.log("UTC cap rollover, clock-skew refusal, absent row and no-login/create fences passed.");
  console.log("Verified dedicated-login identity fence and refusal after role-grant drift.");
  console.log("Real PostgreSQL: independent connections deny under either lock, rollback releases the lease, 48 competing requests spend only three permits, and non-reserver roles cannot call or inspect it.");
} finally {
  await Promise.allSettled(clients.map(c=>c.end()));
}
