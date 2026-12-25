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
const local = { ...prod, VERCEL_ENV: undefined, VERCEL_PROJECT_ID: undefined, DRASHX_PASSWORD_RECOVERY_LOCAL_TEST: "1", DRASHX_PASSWORD_RECOVERY_ORIGIN: "http://127.0.0.1:3010", DRASHX_PASSWORD_RECOVERY_SUPABASE_URL: "http://127.0.0.1:4010", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:4010" };
assert(recoveryConfiguration(local));
assert(!recoveryConfiguration({ ...local, VERCEL: "1" }));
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
