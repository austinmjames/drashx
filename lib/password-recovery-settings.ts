const productionDatabase = "https://fhgjpkyjwnxysijcwjwl.supabase.co";
const stagingDatabase = "https://ireicugbjtmeqgajccoa.supabase.co";
const productionProject = "prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b";
const stagingProject = "prj_KSiHUjHeomHfKaAxdxObQJIfGPp4";
const stagingHost = /^drashx-staging-(?:[a-z0-9-]+-)?sajcorp\.vercel\.app$/;
const localHost = new Set(["localhost", "127.0.0.1", "[::1]"]);

function exactOrigin(raw: string | undefined) {
  if (!raw || raw.trim() !== raw) return null;
  try {
    const url = new URL(raw);
    return !url.username && !url.password && !url.search && !url.hash && url.pathname === "/" &&
      (url.protocol === "https:" || (url.protocol === "http:" && localHost.has(url.hostname))) ? url : null;
  } catch { return null; }
}

/** Explicit activation and an environment/provider fence; no host header or caller-controlled origin. */
export function recoveryConfiguration(env: Record<string, string | undefined>) {
  if (env.DRASHX_PASSWORD_RECOVERY_ENABLED !== "1" || env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const provider = exactOrigin(env.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const expected = exactOrigin(env.DRASHX_PASSWORD_RECOVERY_SUPABASE_URL);
  const stagingDeployment = env.VERCEL_ENV === "preview" && env.VERCEL_PROJECT_ID === stagingProject &&
    [undefined, "", "preview", "staging"].includes(env.VERCEL_TARGET_ENV) &&
    provider?.origin === stagingDatabase && expected?.origin === stagingDatabase;
  // The Vercel-generated preview hostname is not known before deployment.
  // Permit the sentinel only for the exact dedicated staging deployment;
  // never derive this from the HTTP request or use a wildcard origin.
  const previewHost = env.VERCEL_URL;
  const origin = env.DRASHX_PASSWORD_RECOVERY_ORIGIN === "vercel-preview"
    ? stagingDeployment && env.VERCEL_GIT_COMMIT_REF === "dot/277-password-recovery" &&
      previewHost && stagingHost.test(previewHost)
      ? exactOrigin(`https://${previewHost}`) : null
    : exactOrigin(env.DRASHX_PASSWORD_RECOVERY_ORIGIN);
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  // Never run recovery with an elevated key in the public client.
  if (!origin || !provider || !expected || provider.origin !== expected.origin || !key || key.startsWith("sb_secret_")) return null;
  if (!key.startsWith("sb_publishable_")) {
    try {
      const payload = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString());
      if (payload.role !== "anon") return null;
    } catch { return null; }
  }
  const production = env.VERCEL_ENV === "production" && env.VERCEL_PROJECT_ID === productionProject &&
    [undefined, "", "production"].includes(env.VERCEL_TARGET_ENV) &&
    provider.origin === productionDatabase && origin.origin === "https://www.drashx.com";
  const staging = stagingDeployment && origin.protocol === "https:" && !origin.port &&
    stagingHost.test(origin.hostname) &&
    (origin.hostname === "drashx-staging-sajcorp.vercel.app" || origin.hostname === env.VERCEL_URL);
  // Test only with two loopback origins. A preview/production deployment cannot use this exception.
  const local = !env.VERCEL && !env.VERCEL_ENV && !env.VERCEL_PROJECT_ID &&
    env.DRASHX_PASSWORD_RECOVERY_LOCAL_TEST === "1" &&
    localHost.has(provider.hostname) && localHost.has(origin.hostname);
  return production || staging || local ? { origin: origin.origin, provider: provider.origin, key } : null;
}
