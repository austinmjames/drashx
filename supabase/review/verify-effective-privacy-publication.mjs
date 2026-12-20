import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { effectivePrivacyPublication as select, privacyAcknowledgmentMatches as matches } from "./effective-privacy-publication.mjs";

const row = (version, published_at, body) => ({
  slug:"privacy", version, published_at, title:"Privacy Policy", body, requires_acceptance:true
});
const prior = row("2026-12-14.2", "2026-12-14T15:37:00.000Z", "historical");
const old = row("2026-12-15.1", "2026-12-15T15:37:00.000Z", "policy without analytics");
const next = row("2026-12-20.1", "2026-12-20T08:00:00.000Z", "optional analytics");
const manifest = r => ({version:r.version,publishedAt:r.published_at,title:r.title,sha256:createHash("sha256").update(r.body).digest("hex")});
const oldPolicy=manifest(old), nextPolicy=manifest(next), reviewed=[oldPolicy,nextPolicy];
const time=Date.parse(next.published_at);
assert.equal(select([old,prior], reviewed, time),oldPolicy);
assert.equal(select([{...old,published_at:"2026-12-15T15:37:00+00:00"},prior],reviewed,time),oldPolicy);
assert.equal(select([next,old],reviewed,time),nextPolicy);
assert.equal(select([next,old],reviewed,time-1),null);
assert.equal(select([next,old],[oldPolicy],time),null);
assert.equal(select([next,old],[...reviewed,nextPolicy],time),null);
assert.equal(select([{...next,body:next.body+" "},old],reviewed,time),null);
assert.equal(select([{...next,title:"Terms"},old],reviewed,time),null);
assert.equal(select([next,{...old,published_at:next.published_at}],reviewed,time),null);
assert.equal(select([old,next],reviewed,time),null);
assert.equal(select([{...next,requires_acceptance:false},old],reviewed,time),null);
assert.equal(select([next,{...old,published_at:"invalid"}],reviewed,time),null);
assert.equal(select(null,reviewed,time),null);
assert.equal(select([],reviewed,time),null);
assert.equal(matches(oldPolicy,select([next,old],reviewed,time)),false);
assert.equal(matches(nextPolicy,select([next,old],reviewed,time)),true);
assert.equal(matches({...nextPolicy,sha256:oldPolicy.sha256},nextPolicy),false);
assert.equal(matches(nextPolicy,null),false);
assert.equal(matches(nextPolicy,select([old,prior],reviewed,time)),false);
assert.equal(matches(oldPolicy,select([old,prior],reviewed,time)),true);
console.log("Privacy cutover replay, stale/tampered submissions, and rollback all passed.");

const {loadEffectivePrivacyPublication:load}=await import("./load-effective-privacy-publication.mjs");
const calls=[];
const clients=(data,error=null)=>{
  const query=Object.fromEntries(["select","eq","order"].map(method=>[method,(...args)=>{calls.push([method,...args]);return query;}]));
  query.limit=(n)=>{calls.push(["limit",n]);return Promise.resolve({data,error});};
  return {from(name){calls.push(["from",name]);return query;}};
};
assert.equal(await load(clients([old,prior]),reviewed,time),oldPolicy);
assert.deepEqual(calls.splice(0), [
  ["from","legal_documents"],["select","slug,version,published_at,title,body,requires_acceptance"],
  ["eq","slug","privacy"],["eq","requires_acceptance",true],["order","published_at",{ascending:false}],
  ["order","version",{ascending:false}],["limit",2],
]);
assert.equal(await load(clients([next,old]),reviewed,time), nextPolicy);
assert.equal(await load(clients([next,old],{message:"Database unavailable"}),reviewed,time),null);
assert.equal(await load({from(){throw new Error("Network unavailable");}},reviewed,time),null);
assert.equal(await load(null,reviewed,time),null);
console.log("Read-only policy loader matches invitation ordering and fails closed on database errors.");

const {selectPrivacyForCutover:choose}=await import("../../lib/privacy-cutover.mjs");
const previousRendered={version:oldPolicy.version,publishedAt:oldPolicy.publishedAt,title:oldPolicy.title,body:"Same old disclosure; current support contact"};
const newRendered={version:nextPolicy.version,publishedAt:nextPolicy.publishedAt,title:nextPolicy.title,body:next.body};
assert.equal(choose(select([old,prior],reviewed,time),oldPolicy,nextPolicy,previousRendered,newRendered),"legacy");
assert.equal(choose(select([next,old],reviewed,time),oldPolicy,nextPolicy,previousRendered,newRendered),"future");
assert.equal(choose(select([old,prior],reviewed,time),oldPolicy,nextPolicy,previousRendered,newRendered),"legacy");
assert.equal(choose(null,oldPolicy,nextPolicy,previousRendered,newRendered),null);
assert.equal(choose({...nextPolicy},oldPolicy,nextPolicy,previousRendered,newRendered),null);
assert.equal(choose(nextPolicy,oldPolicy,nextPolicy,previousRendered,{...newRendered,body:"not the reviewed notice"}),null);
console.log("One prepared app can keep legacy signup available before switch and after rollback.");
