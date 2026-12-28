import assert from "node:assert/strict";
import {stagingDxtFixtureAllowed,stagingQaIdentity,stagingQaTarget,validStagingQaClaims,matchingStagingQaIdentity,stagingProjectId,stagingDatabaseUrl,stagingQaAudience,stagingQaRepository,stagingQaRepositoryId,stagingQaWorkflowRef,stagingQaSubject} from "../lib/staging-qa-identity.mjs";
const host="drashx-staging-fixture-sajcorp.vercel.app",commit="a".repeat(40);
const env={VERCEL_PROJECT_ID:stagingProjectId,NEXT_PUBLIC_SUPABASE_URL:stagingDatabaseUrl,VERCEL_ENV:"preview",VERCEL_URL:host,VERCEL_GIT_COMMIT_SHA:commit};
const marker=stagingQaIdentity(env);assert(marker);assert(stagingQaIdentity({...env,VERCEL_TARGET_ENV:"staging"}));
assert.deepEqual(stagingQaIdentity({...env,VERCEL_GIT_COMMIT_SHA:undefined},commit),marker,"guarded source-file commit marker");
assert.equal(stagingQaIdentity(env,"b".repeat(40)),null,"mismatched embedded marker");
assert.equal(stagingQaIdentity({...env,VERCEL_ENV:"production"},commit),null,"embedded marker never admits production");
for(const extra of [{VERCEL_PROJECT_ID:"production"},{NEXT_PUBLIC_SUPABASE_URL:"https://production.supabase.co"},{VERCEL_ENV:"production"},{VERCEL_ENV:"production",VERCEL_TARGET_ENV:"staging"},{VERCEL_TARGET_ENV:"production"},{VERCEL_URL:"drashx.com"},{VERCEL_GIT_COMMIT_SHA:""},{DRASHX_QA_COMMIT_SHA:"b".repeat(40)},{SUPABASE_SERVICE_ROLE_KEY:"not-allowed"}])assert.equal(stagingQaIdentity({...env,...extra}),null);
for(const url of ["https://drashx.com/","https://evil.net/","https://drashx-staging-evil-sajcorp.vercel.app.evil.net/",`https://${host}/?token=bad`,`http://${host}/`,`https://user@${host}/`,`https://${host}/private`])assert.equal(stagingQaTarget(url),null,url);
assert(stagingQaTarget("https://drashx-staging-93smrfyax-sajcorp.vercel.app/"));assert.equal(stagingQaTarget("https://drashx-staging-fixture-austinmjames-projects.vercel.app/"),null,"retired team rejected");assert.equal(stagingQaTarget("https://drashx-fixture-sajcorp.vercel.app/"),null,"production project hostname rejected");assert.equal(stagingQaIdentity({...env,VERCEL_URL:"drashx-staging-fixture-austinmjames-projects.vercel.app"}),null,"retired project hostname rejected");assert(matchingStagingQaIdentity(marker,commit,stagingQaTarget("https://drashx-staging-sajcorp.vercel.app/")));assert(!matchingStagingQaIdentity(marker,commit,stagingQaTarget("https://drashx-staging-other-sajcorp.vercel.app/")));assert(stagingQaTarget(`https://${host}/`));assert(matchingStagingQaIdentity(marker,commit,stagingQaTarget(`https://${host}/`)));assert(!matchingStagingQaIdentity(marker,"b".repeat(40)));assert(!matchingStagingQaIdentity({...marker,projectId:"production"},commit));
const fixture="qa-dxt-core-release-20261227",writer="qa-writer@drashx-staging.example.invalid";
assert.equal(stagingDxtFixtureAllowed(env,fixture,writer,true),true);
for(const [e,slug,email,owner] of [
 [env,"other-project",writer,true],[env,fixture,"other@example.invalid",true],[env,fixture,writer,false],
 [{...env,VERCEL_ENV:"production"},fixture,writer,true],
 [{...env,NEXT_PUBLIC_SUPABASE_URL:"https://production.supabase.co"},fixture,writer,true],
 [{...env,VERCEL_PROJECT_ID:"production"},fixture,writer,true],
 [{...env,VERCEL_GIT_COMMIT_SHA:""},fixture,writer,true],
 [{...env,VERCEL_URL:"drashx.com"},fixture,writer,true],
 [{...env,SUPABASE_SERVICE_ROLE_KEY:"not-allowed"},fixture,writer,true]
])assert.equal(stagingDxtFixtureAllowed(e,slug,email,owner),false);
// Confirm the fixture path cannot be entered using mismatched embedded metadata,
// a production target, or malformed/missing account and role values.
assert.equal(stagingDxtFixtureAllowed(env,fixture,writer,true,"b".repeat(40)),false);
assert.equal(stagingDxtFixtureAllowed({...env,VERCEL_TARGET_ENV:"production"},fixture,writer,true),false);
assert.equal(stagingDxtFixtureAllowed(env,fixture,undefined,true),false);
assert.equal(stagingDxtFixtureAllowed(env,fixture,writer,"true"),false);
assert.equal(stagingDxtFixtureAllowed(env,fixture.toUpperCase(),writer,true),false);
const claims={iss:"https://token.actions.githubusercontent.com",sub:stagingQaSubject,repository:stagingQaRepository,repository_id:stagingQaRepositoryId,workflow_ref:stagingQaWorkflowRef,ref:"refs/heads/main",environment:"staging-qa",aud:stagingQaAudience,exp:Math.floor(Date.now()/1000)+300};
const encode=payload=>`fixture.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.fixture`;
assert(validStagingQaClaims(encode(claims)));for(const mismatch of [{sub:"repo:another/repo:environment:staging-qa"},{sub:undefined},{ref:"refs/heads/fork"},{repository_id:"someone-else"},{workflow_ref:"another-workflow"},{environment:"production"},{aud:"wrong"},{exp:0}])assert(!validStagingQaClaims(encode({...claims,...mismatch})));
console.log("Staging identity fails closed on production, wrong SHA/host and unscoped OIDC claims.");
