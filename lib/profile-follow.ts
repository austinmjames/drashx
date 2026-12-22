export type ProfileFollowState={following:boolean;mutual:boolean;canFollow:boolean};
export function decodeProfileFollowState(value:unknown):ProfileFollowState|null{
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const r=value as Record<string,unknown>;
  if(typeof r.following!=="boolean"||typeof r.mutual!=="boolean"||typeof r.can_follow!=="boolean"||(!r.following&&r.mutual))return null;
  return {following:r.following,mutual:r.mutual,canFollow:r.can_follow};
}
export function safePrivateCount(value:unknown):number|null{
  const n=typeof value==="number"?value:typeof value==="string"&&/^\d+$/.test(value)?Number(value):NaN;
  return Number.isSafeInteger(n)&&n>=0?n:null;
}
