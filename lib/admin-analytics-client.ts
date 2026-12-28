// Server-side protocol helper only. No environment variables or session data
// here, so the exact OAuth and aggregate report calls can be tested in isolation.
import {createPrivateKey,sign} from "node:crypto";
import {analyticsReportRequest,decodeFeatureAnalytics,type FeatureAnalytics} from "./admin-analytics-report";

const SCOPE="https://www.googleapis.com/auth/analytics.readonly";
const TOKEN="https://oauth2.googleapis.com/token";
const unavailable={status:"unavailable"} as const;

export async function fetchGoogleFeatureReport(property:string,raw:string,from:string,to:string,request:typeof fetch=fetch):Promise<FeatureAnalytics>{
 if(!/^\d{1,20}$/.test(property)||raw.length>16000||!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||to<from||Date.parse(to)-Date.parse(from)>365*86400000)return unavailable;
 try{
  const credential=JSON.parse(raw) as {type?:unknown;client_email?:unknown;private_key?:unknown};
  if(credential.type!=="service_account"||typeof credential.client_email!=="string"||!credential.client_email.endsWith(".iam.gserviceaccount.com")||typeof credential.private_key!=="string")return unavailable;
  const key=createPrivateKey(credential.private_key);if(key.asymmetricKeyType!=="rsa")return unavailable;
  const now=Math.floor(Date.now()/1000),b64=(v:unknown)=>Buffer.from(JSON.stringify(v)).toString("base64url");
  const input=b64({alg:"RS256",typ:"JWT"})+"."+b64({iss:credential.client_email,scope:SCOPE,aud:TOKEN,iat:now-5,exp:now+300});
  const signature=sign("RSA-SHA256",Buffer.from(input),key).toString("base64url");
  const token=await request(TOKEN,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:input+"."+signature}),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  if(!token.ok)return unavailable;
  const auth=await token.json() as {access_token?:unknown};
  if(typeof auth.access_token!=="string"||auth.access_token.length>10000||!auth.access_token)return unavailable;
  const result=await request(`https://analyticsdata.googleapis.com/v1beta/properties/${property}:runReport`,{method:"POST",headers:{authorization:"Bearer "+auth.access_token,"content-type":"application/json"},body:JSON.stringify(analyticsReportRequest(from,to)),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(5000)});
  return result.ok?decodeFeatureAnalytics(await result.json()):unavailable;
 }catch{return unavailable;}
}
