export const stagingProjectId="prj_KSiHUjHeomHfKaAxdxObQJIfGPp4";
export const stagingDatabaseUrl="https://ireicugbjtmeqgajccoa.supabase.co";
export const stagingQaAudience="drashx-staging-qa";
export const stagingQaRepository="austinmjames/drashx";
export const stagingQaRepositoryId="1193784710";
export const stagingQaSubject="repo:austinmjames/drashx:environment:staging-qa";
export const stagingQaWorkflowRef="austinmjames/drashx/.github/workflows/staging-qa.yml@refs/heads/main";
const stageHost=/^drashx-staging-(?:[a-z0-9-]+-)?sajcorp\.vercel\.app$/;
const sha=/^[a-f0-9]{40}$/;
export function stagingQaTarget(raw){try{const url=new URL(raw);return url.protocol==="https:"&&stageHost.test(url.hostname)&&!url.port&&!url.username&&!url.password&&url.pathname==="/"&&!url.search&&!url.hash?url:null;}catch{return null;}}
/** Server marker: exact dedicated project and database, preview or staging only. */
export function stagingQaIdentity(env,buildCommit){
 const host=env.VERCEL_URL;
 const commits=[env.VERCEL_GIT_COMMIT_SHA,env.DRASHX_QA_COMMIT_SHA,buildCommit].filter(Boolean);
 const commit=commits[0];
 if(env.VERCEL_PROJECT_ID!==stagingProjectId||env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/,"")!==stagingDatabaseUrl||!host||!stageHost.test(host)||!sha.test(commit??"")||env.SUPABASE_SERVICE_ROLE_KEY)return null;
 if(commits.some(value=>value!==commit))return null;
 if(env.VERCEL_ENV!=="preview"||![undefined,"","preview","staging"].includes(env.VERCEL_TARGET_ENV))return null;
 return {kind:"drashx-staging-qa",projectId:stagingProjectId,host,commit};
}
/** Only the existing protected release fixture is intentionally smaller than
 * the bundled native text. Production, other projects and other users must
 * keep the canonical native source, including fail-closed DXT coverage.
 * @returns {boolean} */
export function stagingDxtFixtureAllowed(env,slug,email,isOwner,buildCommit){
 return slug==="qa-dxt-core-release-20261227"&&email==="qa-writer@drashx-staging.example.invalid"&&isOwner===true&&Boolean(stagingQaIdentity(env,buildCommit));
}
/** Defense in depth; Vercel also validates signature and exact claims. */
export function validStagingQaClaims(token){try{const claims=JSON.parse(Buffer.from(token.split(".")[1],"base64url"));return token.split(".").length===3&&claims.iss==="https://token.actions.githubusercontent.com"&&claims.sub===stagingQaSubject&&claims.repository===stagingQaRepository&&String(claims.repository_id)===stagingQaRepositoryId&&claims.workflow_ref===stagingQaWorkflowRef&&claims.ref==="refs/heads/main"&&claims.environment==="staging-qa"&&(Array.isArray(claims.aud)?claims.aud.includes(stagingQaAudience):claims.aud===stagingQaAudience)&&Number.isFinite(claims.exp)&&claims.exp>Math.floor(Date.now()/1000);}catch{return false;}}
export function matchingStagingQaIdentity(marker,expectedCommit,target){return !!marker&&marker.kind==="drashx-staging-qa"&&marker.projectId===stagingProjectId&&stageHost.test(marker.host??"")&&sha.test(marker.commit??"")&&(!expectedCommit||marker.commit===expectedCommit)&&(!target||target.hostname==="drashx-staging-sajcorp.vercel.app"||marker.host===target.hostname);}
