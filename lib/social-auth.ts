/** Provider allowlist, strict internal return and short-lived callback intent. */
export const socialProviders=["google","facebook"] as const;
export type SocialProvider=typeof socialProviders[number];
export type SocialSource="login"|"register";
export type SocialError="unavailable"|"cancelled"|"expired"|"failed"|"identity"|"referral";
export const socialProvider=(raw:unknown):SocialProvider|null=>raw==="google"||raw==="facebook"?raw:null;
export const socialSource=(raw:unknown):SocialSource=>raw==="register"?"register":"login";
export const socialIntentMaxAge=10*60;
export const socialCallbackPath="/auth/social/callback";
export const socialIntentCookie=process.env.NODE_ENV==="production"?"__Host-dx-social-intent":"dx-social-intent";
export const socialCookieOptions={httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax" as const,path:"/"};
const noncePattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const flowPattern=/^[a-zA-Z0-9_-]{8,64}$/;
export function socialFlowId(raw:string|null):string|null|undefined{
 return raw===null?undefined:flowPattern.test(raw)?raw:null;
}
export function socialAuthCode(raw:string|null){
 return raw!==null&&/^[A-Za-z0-9_-]{1,512}$/.test(raw)?raw:null;
}
export function socialNextPath(raw:unknown):string{
 if(typeof raw!=="string"||raw.length>1800||!raw.startsWith("/")||raw.startsWith("//")||/[\\\u0000-\u001f\u007f]/u.test(raw))return "/projects";
 try{
  const u=new URL(raw,"https://drashx.invalid"),decoded=decodeURIComponent(u.pathname);
  if(u.origin!=="https://drashx.invalid"||decoded.startsWith("//")||/[\\\u0000-\u001f\u007f]/u.test(decoded)||/^\/(?:auth|api|login|register|legal\/accept)(?:\/|$)/i.test(decoded))return "/projects";
  return u.pathname+u.search+u.hash;
 }catch{return "/projects";}
}
export function socialOrigin(raw:unknown):string|null{
 if(typeof raw!=="string"||raw.length>300)return null;
 try{
  const u=new URL(raw);if(u.username||u.password||u.pathname!=="/"||u.search||u.hash)return null;
  if(u.protocol!=="https:"&&!(u.protocol==="http:"&&(u.hostname==="localhost"||u.hostname==="127.0.0.1"||u.hostname==="[::1]")))return null;
  return u.origin;
 }catch{return null;}
}
export function allowedSocialOrigin(raw:unknown,allowlist:string|undefined):string|null{
 const origin=socialOrigin(raw);
 return origin&&allowlist?.split(",").some(s=>socialOrigin(s.trim())===origin)?origin:null;
}
export function socialProviderSettings(raw:unknown,enabled:readonly SocialProvider[]):SocialProvider[]{
 if(!raw||typeof raw!=="object")return [];
 const external=(raw as Record<string,unknown>).external;
 if(!external||typeof external!=="object")return [];
 return socialProviders.filter(p=>enabled.includes(p)&&(external as Record<string,unknown>)[p]===true);
}
export function validAuthorizeUrl(raw:unknown,supabaseUrl:string,provider:SocialProvider,callback:string,flowId:string):string|null{
 if(typeof raw!=="string"||raw.length>5000)return null;
 try{
  const u=new URL(raw),base=new URL(supabaseUrl);
  if(u.origin!==base.origin||u.username||u.password||u.pathname!=="/auth/v1/authorize"||u.searchParams.get("provider")!==provider||u.searchParams.getAll("provider").length!==1||u.searchParams.getAll("redirect_to").length!==1||u.searchParams.getAll("code_challenge").length!==1||u.searchParams.getAll("code_challenge_method").length!==1||
   u.searchParams.get("code_challenge_method")?.toLowerCase()!=="s256"||!/^[A-Za-z0-9_-]{43}$/.test(u.searchParams.get("code_challenge")??""))return null;
  const target=new URL(u.searchParams.get("redirect_to")??""),expected=new URL(callback);
  const returnedFlow=target.searchParams.get("sb_flow_id");
  if(returnedFlow!==null&&returnedFlow!==flowId)return null;
  target.searchParams.delete("sb_flow_id");
  return target.href===expected.href?u.href:null;
 }catch{return null;}
}
export type SocialIntent={nonce:string;provider:SocialProvider;source:SocialSource;next:string;origin:string;startedAt:number;flowId:string};
export function parseSocialIntent(raw:string|null|undefined,now=Date.now()):SocialIntent|null{
 try{
  const v=JSON.parse(raw??"null"),provider=socialProvider(v?.provider),origin=socialOrigin(v?.origin);
  if(!v||!provider||!origin||typeof v.flowId!=="string"||!flowPattern.test(v.flowId)||typeof v.nonce!=="string"||!noncePattern.test(v.nonce)||(v.source!=="login"&&v.source!=="register")||!Number.isFinite(v.startedAt)||v.startedAt>now||now-v.startedAt>socialIntentMaxAge*1000||socialNextPath(v.next)!==v.next)return null;
  return {nonce:v.nonce,provider,source:v.source,next:v.next,origin,startedAt:v.startedAt,flowId:v.flowId};
 }catch{return null;}
}
export function socialFailurePath(source:SocialSource,next:unknown,error:SocialError){
 return "/"+source+"?"+new URLSearchParams({next:socialNextPath(next),social:error});
}
export function socialErrorMessage(raw:unknown):string|null{
 switch(raw){
  case "cancelled":return "Social sign-in was cancelled. Try again or use email.";
  case "expired":return "That sign-in attempt expired. Please start again.";
  case "identity":return "The provider did not return a verified email identity. Try another sign-in method.";
  case "referral":return "Use email registration to attach your referral. Social sign-in does not attach referral credit yet.";
  case "unavailable":return "Social sign-in is unavailable right now. You can still use email.";
  case "failed":return "We couldn't complete social sign-in. Please try again or use email.";
  default:return null;
 }
}
/** Auth service user/identities only; never trust user-editable user_metadata. */
export function verifiedSocialIdentity(raw:unknown,provider:SocialProvider):boolean{
 if(!raw||typeof raw!=="object")return false;
 const u=raw as Record<string,unknown>;
 if(typeof u.id!=="string"||!u.id||typeof u.email!=="string"||!u.email.trim()||typeof u.email_confirmed_at!=="string"||!Number.isFinite(Date.parse(u.email_confirmed_at))||u.is_anonymous===true||!Array.isArray(u.identities))return false;
 const email=u.email.trim().toLowerCase();
 return u.identities.some(i=>i&&i.provider===provider&&i.user_id===u.id&&typeof i.id==="string"&&!!i.id&&i.identity_data?.email_verified===true&&typeof i.identity_data.email==="string"&&i.identity_data.email.trim().toLowerCase()===email);
}
