import assert from "node:assert/strict";
import {randomBytes} from "node:crypto";
import {mcpRuntimeConfiguration} from "../lib/mcp-runtime-configuration";
const ref="fhgjpkyjwnxysijcwjwl",origin="https://www.drashx.com",login="drashx_mcp_login_prod",host="aws-1-us-test-1.pooler.supabase.com",
 password="synthetic-test-pa$s:word-47",key=randomBytes(32).toString("base64url"),dsn="postgresql://"+login+"."+ref+":"+encodeURIComponent(password)+"@"+host+":6543/postgres?sslmode=verify-full";
const env={DRASHX_MCP_ENABLED:"1",VERCEL_ENV:"production",VERCEL_TARGET_ENV:"production",VERCEL_PROJECT_ID:"prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",
 NEXT_PUBLIC_SUPABASE_URL:"https://"+ref+".supabase.co",NEXT_PUBLIC_SITE_URL:origin,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_synthetic_fixture",
 DRASHX_MCP_PUBLIC_ORIGIN:origin,DRASHX_MCP_RESOURCE_URL:origin+"/api/mcp",DRASHX_MCP_EXECUTOR_LOGIN:login,DRASHX_MCP_EXECUTOR_HOST:host,
 DRASHX_MCP_EXECUTOR_DSN:dsn,DRASHX_MCP_CONSENT_HMAC_KEY:key};
const config=mcpRuntimeConfiguration(env)!;assert(config);assert.equal(config.expectedLogin,login);assert.equal(config.resource,origin+"/api/mcp");
assert.deepEqual(config.executor,{host,port:6543,database:"postgres",user:login+"."+ref,password,ssl:{rejectUnauthorized:true},connectionTimeoutMillis:2500,query_timeout:7000,max:2,idleTimeoutMillis:10000});
assert.equal(config.consentKey.length,32);assert(!Object.hasOwn(config.executor,"connectionString"));
for(const overrides of [
 {DRASHX_MCP_ENABLED:"0"},{DRASHX_MCP_ENABLED:undefined},{VERCEL_ENV:"preview"},{VERCEL_TARGET_ENV:"staging"},{VERCEL_PROJECT_ID:"other"},
 {NEXT_PUBLIC_SUPABASE_URL:"https://different.supabase.co"},{NEXT_PUBLIC_SITE_URL:"https://drashx.com"},{DRASHX_MCP_PUBLIC_ORIGIN:"https://drashx.com"},
 {DRASHX_MCP_RESOURCE_URL:origin+"/different"},{SUPABASE_SERVICE_ROLE_KEY:"synthetic-secret"},{SUPABASE_SECRET_KEY:"synthetic-secret"},
 {NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY:"synthetic-secret"},{NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_secret_wrong"},
 {DRASHX_MCP_EXECUTOR_LOGIN:"postgres"},{DRASHX_MCP_EXECUTOR_LOGIN:"drashx_mcp_login_foreign",DRASHX_MCP_EXECUTOR_DSN:dsn},
 {DRASHX_MCP_EXECUTOR_HOST:"unverified.example.invalid"},{DRASHX_MCP_EXECUTOR_HOST:"aws-2-us-test-2.pooler.supabase.com"},
 {DRASHX_MCP_EXECUTOR_DSN:dsn.replace("verify-full","require")},{DRASHX_MCP_EXECUTOR_DSN:dsn+"&sslmode=disable"},
 {DRASHX_MCP_EXECUTOR_DSN:dsn+"&options=-c%20role%3Dpostgres"},{DRASHX_MCP_EXECUTOR_DSN:dsn+"#fragment"},
 {DRASHX_MCP_EXECUTOR_DSN:dsn.replace(":6543",":443")},{DRASHX_MCP_EXECUTOR_DSN:dsn.replace("/postgres?","/other?")},
 {DRASHX_MCP_EXECUTOR_DSN:dsn.replace(login+"."+ref,"postgres."+ref)},{DRASHX_MCP_EXECUTOR_DSN:dsn.replace(ref,"anotherproject")},
 {DRASHX_MCP_EXECUTOR_DSN:"postgresql://"+login+"."+ref+"@"+host+":6543/postgres?sslmode=verify-full"},
 {DRASHX_MCP_CONSENT_HMAC_KEY:"a".repeat(43)},{DRASHX_MCP_CONSENT_HMAC_KEY:undefined},
 {DRASHX_MCP_EXECUTOR_CA_PEM:"not a certificate"}
])assert.equal(mcpRuntimeConfiguration({...env,...overrides}),null,JSON.stringify(Object.keys(overrides)));
const direct="db."+ref+".supabase.co";
assert(mcpRuntimeConfiguration({...env,DRASHX_MCP_EXECUTOR_HOST:direct,DRASHX_MCP_EXECUTOR_DSN:"postgresql://"+login+":"+encodeURIComponent(password)+"@"+direct+":5432/postgres?sslmode=verify-full"}));
assert(mcpRuntimeConfiguration({...env,DRASHX_MCP_EXECUTOR_DSN:dsn.replace(":6543",":5432")}));
assert.equal(mcpRuntimeConfiguration({}),null);
console.log("MCP runtime configuration fences PASS: explicit production/project/resource, no broad role key, pinned narrow Supabase executor host/login/project, TLS verification, bounded pool, no credential provision.");
