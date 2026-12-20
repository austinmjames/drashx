// Fail closed: a production-only key is never sufficient in a preview,
// unexpected project, different database, or unrecognized target.
export function productionAnalyticsEnvironment(env) {
  return env.VERCEL_ENV === "production" &&
    env.VERCEL_PROJECT_ID === "prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b" &&
    [undefined, "", "production"].includes(env.VERCEL_TARGET_ENV) &&
    env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") === "https://fhgjpkyjwnxysijcwjwl.supabase.co" &&
    env.DRASHX_METRICS_BUDGET_POOL_HOST === "aws-1-us-east-2.pooler.supabase.com" &&
    !env.SUPABASE_SERVICE_ROLE_KEY;
}
