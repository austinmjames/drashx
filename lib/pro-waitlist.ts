export const waitlistInterests={print:"Print-ready book export","photo-notes":"Photo-to-notes import",research:"Advanced research tools",other:"Something else"} as const;
export type WaitlistInterest=keyof typeof waitlistInterests;
export function isWaitlistInterest(value:unknown):value is WaitlistInterest{
 return typeof value==="string"&&Object.hasOwn(waitlistInterests,value);
}
export type WaitlistStatus={available:boolean;joined:boolean;canJoin:boolean;interest:WaitlistInterest|null};
const record=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
export function decodeWaitlistStatus(value:unknown):WaitlistStatus|null{
 const v=record(value);if(!v||typeof v.available!=="boolean"||typeof v.joined!=="boolean"||typeof v.canJoin!=="boolean"||(v.interest!==null&&!isWaitlistInterest(v.interest))||(!v.joined&&v.interest!==null)||(!v.available&&v.canJoin))return null;
 return {available:v.available,joined:v.joined,canJoin:v.canJoin,interest:v.interest as WaitlistInterest|null};
}
export const interestKeys=[...Object.keys(waitlistInterests),"unspecified"] as const;
export type WaitlistReport={available:boolean;total:number;external:number;internal:number;interests:Record<string,number>};
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function decodeWaitlistReport(value:unknown):WaitlistReport|null{
 const v=record(value),interests=v&&record(v.interests);
 if(!v||!interests||typeof v.available!=="boolean"||!count(v.total)||!count(v.external)||!count(v.internal)||v.external+v.internal!==v.total)return null;
 const parsed:Record<string,number>={};
 for(const [key,n] of Object.entries(interests)){
  if(!interestKeys.includes(key)||!count(n))return null;parsed[key]=n;
 }
 if(Object.values(parsed).reduce((a,b)=>a+b,0)!==v.external)return null;
 return {available:v.available,total:v.total,external:v.external,internal:v.internal,interests:parsed};
}
