import assert from "node:assert/strict";
import {productionAnalyticsEnvironment} from "../lib/analytics-production-environment.mjs";
const prod={VERCEL_ENV:"production",VERCEL_PROJECT_ID:"prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",VERCEL_TARGET_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://fhgjpkyjwnxysijcwjwl.supabase.co",DRASHX_METRICS_BUDGET_POOL_HOST:"aws-1-us-east-2.pooler.supabase.com"};
assert.equal(productionAnalyticsEnvironment(prod),true);
for(const [key,value] of [
 ["VERCEL_ENV","preview"],["VERCEL_PROJECT_ID","prj_KSiHUjHeomHfKaAxdxObQJIfGPp4"],
 ["VERCEL_TARGET_ENV","staging"],["NEXT_PUBLIC_SUPABASE_URL","https://ireicugbjtmeqgajccoa.supabase.co"],
 ["DRASHX_METRICS_BUDGET_POOL_HOST","aws-0-us-east-1.pooler.supabase.com"],["SUPABASE_SERVICE_ROLE_KEY","not-authorized"]
])assert.equal(productionAnalyticsEnvironment({...prod,[key]:value}),false);
console.log("Exact production-only metrics environment verified; stage and service credentials rejected.");
