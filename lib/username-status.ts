export type UsernameStatus={handle:string;hasClaimed:boolean;pro:boolean;canChange:boolean;nextChangeAt:string|null};
export const usernameShape=/^[a-z][a-z0-9-]{2,29}$/;
export function decodeUsernameStatus(value:unknown):UsernameStatus|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const r=value as Record<string,unknown>;
 if(typeof r.handle!=="string"||!usernameShape.test(r.handle)||typeof r.has_claimed!=="boolean"||typeof r.pro!=="boolean"||typeof r.can_change!=="boolean"||
   (r.next_change_at!==null&&(typeof r.next_change_at!=="string"||!Number.isFinite(Date.parse(r.next_change_at)))))return null;
 if(!r.has_claimed&&(!r.can_change||r.next_change_at!==null))return null;
 if(r.has_claimed&&(r.next_change_at===null||(r.can_change&&!r.pro)))return null;
 return {handle:r.handle,hasClaimed:r.has_claimed,pro:r.pro,canChange:r.can_change,nextChangeAt:r.next_change_at};
}
export function usernameExplanation(status:UsernameStatus):string{
 if(!status.hasClaimed)return "This temporary username is yours. Your first custom username is free, anytime. Saving a different username uses that choice.";
 if(!status.pro)return "Your custom username is yours to keep. Further changes require Pro.";
 if(status.canChange)return "You can change your username now.";
 const date=status.nextChangeAt?new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(status.nextChangeAt)):null;
 return date?"Next eligible change: "+date+".":"Your username cannot be changed yet.";
}
