// Fail closed: a production-only key is never sufficient in a preview,
// unexpected project, different database, or unrecognized target.
export function productionAnalyticsEnvironment(env) {
  return env.VERCEL_ENV === "production" &&
    env.VERCEL_PROJECT_ID === "prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b" &&
    [undefined, "", "production"].includes(env.VERCEL_TARGET_ENV) &&
    env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") === "https://fhgjpkyjwnxysijcwjwl.supabase.co" &&
    !env.SUPABASE_SERVICE_ROLE_KEY;
}
