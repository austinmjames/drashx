import assert from "node:assert/strict";
import { recoveryConfiguration } from "../lib/password-recovery-settings";
import { recoveryLoginPath, recoveryPassword, recoveryTokenFromFragment } from "../lib/password-recovery";

const prod = {
  DRASHX_PASSWORD_RECOVERY_ENABLED: "1",
  DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://www.drashx.com",
  DRASHX_PASSWORD_RECOVERY_SUPABASE_URL: "https://fhgjpkyjwnxysijcwjwl.supabase.co",
  NEXT_PUBLIC_SUPABASE_URL: "https://fhgjpkyjwnxysijcwjwl.supabase.co",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
  VERCEL_ENV: "production",
  VERCEL_PROJECT_ID: "prj_r5QpXsfGC9fnlxK54DNoAlxlgw6b",
};
assert.equal(recoveryConfiguration(prod)?.origin, prod.DRASHX_PASSWORD_RECOVERY_ORIGIN);
for (const change of [
  { DRASHX_PASSWORD_RECOVERY_ENABLED: "0" }, { VERCEL_ENV: "preview" }, { VERCEL_TARGET_ENV: "preview" },
  { VERCEL_PROJECT_ID: "fake" }, { DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://www.drashx.com.evil.test" },
  { DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://www.drashx.com/?x=1" }, { DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://drashx.com" },
  { NEXT_PUBLIC_SUPABASE_URL: "https://ireicugbjtmeqgajccoa.supabase.co" }, { SUPABASE_SERVICE_ROLE_KEY: "server-only" },
  { NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_fixture" },
]) assert.equal(recoveryConfiguration({ ...prod, ...change }), null);
const stage = { ...prod,
  DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://drashx-staging-sajcorp.vercel.app",
  DRASHX_PASSWORD_RECOVERY_SUPABASE_URL: "https://ireicugbjtmeqgajccoa.supabase.co",
  NEXT_PUBLIC_SUPABASE_URL: "https://ireicugbjtmeqgajccoa.supabase.co",
  VERCEL_ENV: "preview",
  VERCEL_PROJECT_ID: "prj_KSiHUjHeomHfKaAxdxObQJIfGPp4",
};
assert(recoveryConfiguration(stage));
assert.equal(recoveryConfiguration({ ...stage, DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://drashx-staging-other-sajcorp.vercel.app" }), null);
assert(recoveryConfiguration({ ...stage, DRASHX_PASSWORD_RECOVERY_ORIGIN: "https://drashx-staging-exact-sajcorp.vercel.app", VERCEL_URL: "drashx-staging-exact-sajcorp.vercel.app" }));
const preview = { ...stage, DRASHX_PASSWORD_RECOVERY_ORIGIN: "vercel-preview", VERCEL_URL: "drashx-staging-exact-sajcorp.vercel.app", VERCEL_GIT_COMMIT_REF: "dot/277-password-recovery" };
assert.equal(recoveryConfiguration(preview)?.origin, "https://drashx-staging-exact-sajcorp.vercel.app");
for (const change of [
  { VERCEL_URL: undefined }, { VERCEL_URL: "https://drashx-staging-exact-sajcorp.vercel.app" },
  { VERCEL_URL: "drashx-staging-exact-sajcorp.vercel.app.evil.test" }, { VERCEL_URL: "drashx-staging-exact-sajcorp.vercel.app:443" },
  { VERCEL_URL: "drashx-staging-exact-austinmjames-projects.vercel.app" }, { VERCEL_URL: "drashx-sajcorp.vercel.app" },
  { VERCEL_PROJECT_ID: "other" }, { VERCEL_ENV: "production" }, { VERCEL_TARGET_ENV: "production" },
  { VERCEL_GIT_COMMIT_REF: "main" }, { VERCEL_GIT_COMMIT_REF: undefined }, { VERCEL_GIT_COMMIT_REF: "refs/heads/dot/277-password-recovery" },
  { NEXT_PUBLIC_SUPABASE_URL: prod.NEXT_PUBLIC_SUPABASE_URL }, { DRASHX_PASSWORD_RECOVERY_SUPABASE_URL: prod.NEXT_PUBLIC_SUPABASE_URL },
]) assert.equal(recoveryConfiguration({ ...preview, ...change }), null);
assert.equal(recoveryConfiguration({ ...prod, DRASHX_PASSWORD_RECOVERY_ORIGIN: "vercel-preview", VERCEL_URL: preview.VERCEL_URL, VERCEL_GIT_COMMIT_REF: preview.VERCEL_GIT_COMMIT_REF }), null);

const local = { ...prod, VERCEL_ENV: undefined, VERCEL_PROJECT_ID: undefined, DRASHX_PASSWORD_RECOVERY_LOCAL_TEST: "1", DRASHX_PASSWORD_RECOVERY_ORIGIN: "http://127.0.0.1:3010", DRASHX_PASSWORD_RECOVERY_SUPABASE_URL: "http://127.0.0.1:4010", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:4010" };
assert(recoveryConfiguration(local));
assert(!recoveryConfiguration({ ...local, VERCEL: "1" }));
assert(!recoveryConfiguration({ ...local, DRASHX_PASSWORD_RECOVERY_ORIGIN: "vercel-preview", VERCEL_URL: preview.VERCEL_URL, VERCEL_GIT_COMMIT_REF: preview.VERCEL_GIT_COMMIT_REF }));
const token = "a".repeat(64);
assert.equal(recoveryTokenFromFragment("#token_hash=" + token), token);
for (const fragment of ["#access_token=" + token, "#token_hash=short", "#token_hash=" + token + "&token_hash=" + token, "#token_hash=" + token + "&next=https://evil.test", ""]) assert.equal(recoveryTokenFromFragment(fragment), null);
assert.equal(recoveryPassword("abc123", "abc123"), "valid");
assert.equal(recoveryPassword("short", "short"), "invalid-password");
assert.equal(recoveryPassword("abc123", "abc124"), "password-mismatch");
assert.equal(recoveryLoginPath("//evil.test"), "/login?next=%2Fprojects");
assert.equal(recoveryLoginPath("/\\evil.test"), "/login?next=%2Fprojects");
assert.equal(recoveryLoginPath("/projects/new"), "/login?next=%2Fprojects%2Fnew");
console.log("Password recovery environment fence, bounded recovery fragment and safe login paths passed.");
