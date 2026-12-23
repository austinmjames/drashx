export const CONTRIBUTION_CATEGORIES=["replies","commentary","translations"] as const;
export type ContributionCategory=typeof CONTRIBUTION_CATEGORIES[number];
export type ContributionCounts=Record<ContributionCategory,number>;
export type ProjectContributionCounts={totals:ContributionCounts;members:Map<string,ContributionCounts>};

function counts(value:unknown):ContributionCounts|null{
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(CONTRIBUTION_CATEGORIES.some(k=>!Number.isSafeInteger(row[k])||Number(row[k])<0))return null;
 return {replies:Number(row.replies),commentary:Number(row.commentary),translations:Number(row.translations)};
}
export function decodeProjectContributions(raw:unknown):ProjectContributionCounts|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const row=raw as Record<string,unknown>,totals=counts(row.totals);
 if(!totals||!Array.isArray(row.members))return null;
 const members=new Map<string,ContributionCounts>();
 const sum:ContributionCounts={replies:0,commentary:0,translations:0};
 for(const member of row.members){
  if(!member||typeof member!=="object"||typeof member.user_id!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(member.user_id)||members.has(member.user_id))return null;
  const data=counts(member);
  if(!data||CONTRIBUTION_CATEGORIES.some(k=>data[k]>totals[k]))return null;
  for(const k of CONTRIBUTION_CATEGORIES){sum[k]+=data[k];if(!Number.isSafeInteger(sum[k])||sum[k]>totals[k])return null;}
  members.set(member.user_id,data);
 }
 return {totals,members};
}
/** Do not suggest a small nonzero share is zero or a partial share is 100%. */
export function contributionShare(count:number,total:number):string|null{
 if(!Number.isSafeInteger(count)||!Number.isSafeInteger(total)||count<0||total<=0||count>total)return null;
 if(!count)return "0%";
 if(count===total)return "100%";
 const rounded=Math.round(count/total*100);
 return rounded===0?"<1%":rounded===100?">99%":rounded+"%";
}
