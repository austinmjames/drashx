export const WORD_CONTRIBUTION_CATEGORIES=["commentary","articles","translations"] as const;
export type WordContributionCategory=typeof WORD_CONTRIBUTION_CATEGORIES[number];
export type WordContributionCounts=Record<WordContributionCategory,number>;
export type ProjectWordContributions={totals:WordContributionCounts;members:Map<string,WordContributionCounts>;unassigned:WordContributionCounts;other:WordContributionCounts;unmeasuredTranslations:number};
function parseCounts(raw:unknown):WordContributionCounts|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const row=raw as Record<string,unknown>;
 if(WORD_CONTRIBUTION_CATEGORIES.some(k=>!Number.isSafeInteger(row[k])||Number(row[k])<0))return null;
 return {commentary:Number(row.commentary),articles:Number(row.articles),translations:Number(row.translations)};
}
export function decodeProjectWordContributions(raw:unknown):ProjectWordContributions|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const row=raw as Record<string,unknown>,totals=parseCounts(row.totals),unassigned=parseCounts(row.unassigned),other=parseCounts(row.other);
 if(row.version!==1||!totals||!unassigned||!other||!Array.isArray(row.members)||!Number.isSafeInteger(row.unmeasured_translations)||Number(row.unmeasured_translations)<0)return null;
 if(!Number.isSafeInteger(totals.commentary+totals.articles))return null;
 const members=new Map<string,WordContributionCounts>();
 const sums={commentary:unassigned.commentary+other.commentary,articles:unassigned.articles+other.articles,translations:unassigned.translations+other.translations};
 for(const item of row.members){
  if(!item||typeof item!=="object"||typeof item.user_id!=="string"||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(item.user_id)||members.has(item.user_id))return null;
  const counts=parseCounts(item);if(!counts)return null;
  for(const k of WORD_CONTRIBUTION_CATEGORIES)sums[k]+=counts[k];
  members.set(item.user_id,counts);
 }
 if(WORD_CONTRIBUTION_CATEGORIES.some(k=>!Number.isSafeInteger(sums[k])||sums[k]!==totals[k]))return null;
 return {totals,members,unassigned,other,unmeasuredTranslations:Number(row.unmeasured_translations)};
}
export const writingWords=(counts:WordContributionCounts)=>counts.commentary+counts.articles;
