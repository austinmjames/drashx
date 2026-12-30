import assert from "node:assert/strict";
import { nonIndexableRoutes } from "../lib/indexing-routes";
import { decodeAdminAccess, decodeMessageReports } from "../lib/site-admin";
assert.deepEqual(decodeAdminAccess({ openReports: 2 }), { openReports: 2 });
for (const bad of [null, true, {}, [], { openReports: -1 }, { openReports: "2" }]) assert.equal(decodeAdminAccess(bad), null);
const person = { handle: "synthetic-one", name: null, avatar: null };
const row = { id: 1, reason: "threat", body: "<b>Hi</b>", at: "2026-12-24T00:00:00Z", closedAt: null, sender: person, reporter: person, senderReports: 2 };
assert.equal(decodeMessageReports([row])?.[0].reason, "Threat");
assert.equal(decodeMessageReports([row])?.[0].body, "<b>Hi</b>");
for (const bad of [{ ...row, reason: "odd" }, { ...row, sender: null }, { ...row, id: "1" }, { ...row, closedAt: 4 }]) assert.equal(decodeMessageReports([row, bad]), null, "one bad row must not be hidden");
assert.ok((nonIndexableRoutes as readonly string[]).includes("/admin"));
console.log("Site admin decoding passed.");

import { activityKeys,adminRange,decodeAdminOverview } from "../lib/admin-overview";
const today=new Date("2026-12-28T00:01:00Z");
assert.deepEqual(adminRange({period:"7"},today),{from:"2026-12-22",to:"2026-12-28",preset:7,invalid:false});
assert.equal(adminRange({from:"2026-02-31",to:"2026-12-28"},today).invalid,true);
assert.equal(adminRange({from:"2025-12-27",to:"2026-12-28"},today).invalid,true);
assert.equal(adminRange({from:"2026-12-28",to:"2026-12-29"},today).invalid,true);
assert.deepEqual(adminRange({from:"2026-12-27",to:"2026-12-28"},today),{from:"2026-12-27",to:"2026-12-28",preset:null,invalid:false});
const payload={from:"2026-12-27",to:"2026-12-28",registeredTotal:8,confirmedTotal:5,registeredInRange:3,confirmedInRange:2,
 series:[{day:"2026-12-27",registered:2,confirmed:0},{day:"2026-12-28",registered:1,confirmed:2}],
 activity:Object.fromEntries(activityKeys.map(key=>[key,{total:6,range:2,undated:1}]))};
assert.deepEqual(decodeAdminOverview(payload,payload.from,payload.to),payload);
for(const invalid of [{...payload,confirmedTotal:9},{...payload,registeredInRange:4},{...payload,series:[payload.series[0],payload.series[0]]},{...payload,activity:{...payload.activity,likes:{total:1,range:1,undated:1}}}])assert.equal(decodeAdminOverview(invalid,payload.from,payload.to),null);
console.log("Admin overview date limits, exact buckets and aggregate-only decoder PASS");

import { analyticsReportRequest,decodeFeatureAnalytics } from "../lib/admin-analytics-report";
const reportBody=analyticsReportRequest("2026-12-01","2026-12-28");
assert.deepEqual(reportBody.dimensions,[{name:"pageTitle"},{name:"eventName"}]);
assert.deepEqual(reportBody.metrics,[{name:"eventCount"}]);
const report={dimensionHeaders:[{name:"pageTitle"},{name:"eventName"}],metricHeaders:[{name:"eventCount"}],rowCount:3,metadata:{timeZone:"America/Chicago",subjectToThresholding:true},rows:[
 {dimensionValues:[{value:"Editor"},{value:"page_view"}],metricValues:[{value:"12"}]},
 {dimensionValues:[{value:"Maps"},{value:"page_view"}],metricValues:[{value:"5"}]},
 {dimensionValues:[{value:"Editor"},{value:"search_used"}],metricValues:[{value:"3"}]}
]};
assert.deepEqual(decodeFeatureAnalytics(report),{status:"ready",visits:[{label:"Editor",count:12},{label:"Maps",count:5}],actions:[{label:"Search actions",count:3}],timeZone:"America/Chicago",limited:true});
assert.deepEqual(decodeFeatureAnalytics({...report,rowCount:0,rows:[]}).status,"ready");
assert.deepEqual(decodeFeatureAnalytics({...report,rows:[{...report.rows[0],dimensionValues:[{value:"Private project title"},{value:"page_view"}]}]}),{status:"unavailable"});
assert.deepEqual(decodeFeatureAnalytics({...report,rows:[{...report.rows[0],metricValues:[{value:"not a count"}]}]}),{status:"unavailable"});
console.log("Read-only GA feature report query and safe aggregate-only response decoding PASS");
import {generateKeyPairSync,verify} from "node:crypto";
import {fetchGoogleFeatureReport} from "../lib/admin-analytics-client";
// Verify the exact signed standard JWT and two fixed hosts with a disposable RSA key.
async function providerProtocol(){
 const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:2048});
 const credential=JSON.stringify({type:"service_account",client_email:"fixture@demo.iam.gserviceaccount.com",private_key:privateKey.export({type:"pkcs8",format:"pem"})});
 let calls=0;
 const fake:typeof fetch=async (input,init)=>{
  calls++;
  assert.equal(init?.method,"POST");assert.equal(init?.redirect,"error");assert.equal(init?.cache,"no-store");
  if(calls===1){
   assert.equal(input,"https://oauth2.googleapis.com/token");
   const body=init?.body as URLSearchParams;assert.equal(body.get("grant_type"),"urn:ietf:params:oauth:grant-type:jwt-bearer");
   const [header,payload,signature]=body.get("assertion")!.split(".");
   assert(verify("RSA-SHA256",Buffer.from(header+"."+payload),publicKey,Buffer.from(signature,"base64url")));
   const claims=JSON.parse(Buffer.from(payload,"base64url").toString());
   assert.equal(claims.scope,"https://www.googleapis.com/auth/analytics.readonly");assert.equal(claims.aud,"https://oauth2.googleapis.com/token");
   assert.equal(claims.iss,"fixture@demo.iam.gserviceaccount.com");assert.ok(claims.exp-claims.iat<=305);
   return Response.json({access_token:"SYNTHETIC-TOKEN"});
  }
  assert.equal(input,"https://analyticsdata.googleapis.com/v1beta/properties/123456:runReport");assert.equal(new Headers(init?.headers).get("authorization"),"Bearer SYNTHETIC-TOKEN");
  assert.deepEqual(JSON.parse(String(init?.body)),analyticsReportRequest("2026-12-01","2026-12-28"));
  return Response.json(report);
 };
 const passed=await fetchGoogleFeatureReport("123456",credential,"2026-12-01","2026-12-28",fake);
 assert.equal(passed.status,"ready");assert.equal(calls,2);
 assert.equal((await fetchGoogleFeatureReport("bad",credential,"2026-12-01","2026-12-28",fake)).status,"unavailable");
 assert.equal((await fetchGoogleFeatureReport("123456","{}","2026-12-01","2026-12-28",fake)).status,"unavailable");assert.equal(calls,2);
 assert.deepEqual(await fetchGoogleFeatureReport("123456",credential,"2026-12-01","2026-12-28",async()=>new Response("",{status:403})),{status:"unavailable"});
 console.log("Mocked Google readonly signed OAuth protocol, fixed endpoints, safe dimensions and unavailable state PASS");
}
void providerProtocol().catch(error=>{console.error(error);process.exitCode=1;});

import {adminCohort,decodeCohortOverview} from "../lib/admin-overview";
import {decodeInternalAccounts} from "../lib/admin-internal-accounts";
assert.equal(adminCohort({cohort:"external"}),true);
assert.equal(adminCohort({cohort:["external"]}),false);
const all={...payload,excludeInternal:false,internalCount:2};
assert.equal(decodeCohortOverview(all,payload.from,payload.to,false)?.internalCount,2);
assert.equal(decodeCohortOverview(all,payload.from,payload.to,true),null);
const external={...payload,excludeInternal:true,internalCount:2,activity:Object.fromEntries(activityKeys.map(key=>[key,{total:3,range:2,undated:1,unattributed:1}]))};
assert.equal(decodeCohortOverview(external,payload.from,payload.to,true)?.unattributed.maps,1);
assert.equal(decodeCohortOverview({...external,internalCount:-1},payload.from,payload.to,true),null);
assert.equal(decodeCohortOverview({...external,activity:payload.activity},payload.from,payload.to,true),null);
assert.deepEqual(decodeInternalAccounts({handles:["synthetic-one"],withoutHandle:1}),{handles:["synthetic-one"],withoutHandle:1});
for(const invalid of [{handles:["private@example.invalid"],withoutHandle:0},{handles:["same","same"],withoutHandle:0},{handles:[],withoutHandle:-1},null])assert.equal(decodeInternalAccounts(invalid),null);
console.log("Admin internal/test cohort and handle-only decoder PASS");
