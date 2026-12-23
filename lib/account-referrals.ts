export function referralCode(raw:unknown):string|null{
 if(typeof raw!=="string")return null;const value=raw.trim().toLowerCase();
 return /^[a-f0-9]{32}$/.test(value)?value:null;
}
export function referralSignupPath(raw:unknown):string|null{
 const code=referralCode(raw);return code?"/register?"+new URLSearchParams({referral:code}):null;
}
export function optedInReferral(form:FormData):string|null{
 return form.get("referral_consent")==="yes"?referralCode(form.get("referral_code")):null;
}
export type ReferralSummary={code:string|null;confirmedReferrals:number;earnedMonths:number;promptEnabled:boolean};
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function decodeReferralSummary(raw:unknown):ReferralSummary|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>;
 if(!(r.code===null||referralCode(r.code)===r.code)||!count(r.confirmed_referrals)||!count(r.earned_months)||typeof r.prompt_enabled!=="boolean")return null;
 return {code:r.code as string|null,confirmedReferrals:r.confirmed_referrals,earnedMonths:r.earned_months,promptEnabled:r.prompt_enabled};
}

export function decodeReferralPrompt(raw:unknown):{claim:string;code:string}|null{
 if(!raw||typeof raw!=="object")return null;const r=raw as Record<string,unknown>,code=referralCode(r.code);
 return code&&typeof r.claim==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(r.claim)?{claim:r.claim,code}:null;
}

/** Explicit landing allowlist: never interrupt reader/editor, nested project
 * settings, invitation/auth/legal flows, export, or review work. */
export const referralReminderLandings=["/","/projects","/pricing","/settings"] as const;
export type ReferralReminderLanding=typeof referralReminderLandings[number];
export function referralReminderPath(path:unknown,expected:ReferralReminderLanding){
 return typeof path==="string"&&referralReminderLandings.includes(expected)&&path===expected;
}
