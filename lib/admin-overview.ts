export const activityKeys=["commentary","likes","posts","replies","translations","articles","projects","maps","timelines"] as const;
export type ActivityKey=typeof activityKeys[number];
export type Count={total:number;range:number;undated:number};
export type GrowthPoint={day:string;registered:number;confirmed:number};
export type AdminOverview={from:string;to:string;registeredTotal:number;confirmedTotal:number;registeredInRange:number;confirmedInRange:number;series:GrowthPoint[];activity:Record<ActivityKey,Count>};
const DAY=86400000;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
export const utcDate=(value:Date)=>value.toISOString().slice(0,10);
function validDay(value:unknown):value is string{
 if(typeof value!=="string"||!datePattern.test(value)||value<"2000-01-01")return false;
 const dt=new Date(value+"T00:00:00Z");return Number.isFinite(dt.valueOf())&&utcDate(dt)===value;
}
export const daySpan=(from:string,to:string)=>Math.round((Date.parse(to)-Date.parse(from))/DAY)+1;
export function adminRange(query:{from?:unknown;to?:unknown;period?:unknown},now=new Date()){
 const today=utcDate(now);
 const preset=typeof query.period==="string"&&["7","30","90","365"].includes(query.period)?Number(query.period):30;
 const fallback={from:utcDate(new Date(Date.parse(today)-(preset-1)*DAY)),to:today};
 if(query.from===undefined&&query.to===undefined)return {...fallback,preset,invalid:false};
 if(!validDay(query.from)||!validDay(query.to)||query.to>today||query.from>query.to||daySpan(query.from,query.to)>366)return {...fallback,preset,invalid:true};
 return {from:query.from,to:query.to,preset:null,invalid:false};
}
const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const n=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
export function decodeAdminOverview(raw:unknown,from:string,to:string):AdminOverview|null{
 const v=object(raw),activity=object(v?.activity);
 if(!v||!activity||v.from!==from||v.to!==to||!validDay(from)||!validDay(to)||daySpan(from,to)<1||daySpan(from,to)>366)return null;
 const {registeredTotal,confirmedTotal,registeredInRange,confirmedInRange}=v;
 if(!n(registeredTotal)||!n(confirmedTotal)||!n(registeredInRange)||!n(confirmedInRange)||confirmedTotal>registeredTotal||registeredInRange>registeredTotal||confirmedInRange>confirmedTotal||!Array.isArray(v.series)||v.series.length!==daySpan(from,to))return null;
 const series:GrowthPoint[]=[];
 for(const [i,item] of v.series.entries()){
  const point=object(item),day=utcDate(new Date(Date.parse(from)+i*DAY));
  if(!point||point.day!==day||!n(point.registered)||!n(point.confirmed))return null;
  series.push({day,registered:point.registered,confirmed:point.confirmed});
 }
 if(series.reduce((sum,p)=>sum+p.registered,0)!==registeredInRange||series.reduce((sum,p)=>sum+p.confirmed,0)!==confirmedInRange)return null;
 const counts={} as Record<ActivityKey,Count>;
 for(const key of activityKeys){
  const row=object(activity[key]);if(!row||!n(row.total)||!n(row.range)||!n(row.undated)||row.range+row.undated>row.total)return null;
  counts[key]={total:row.total,range:row.range,undated:row.undated};
 }
 return {from,to,registeredTotal,confirmedTotal,registeredInRange,confirmedInRange,series,activity:counts};
}

/** The original overview decoder remains compatible with its old RPC. */
export type CohortOverview=AdminOverview&{
 excludeInternal:boolean;
 internalCount:number;
 unattributed:Record<ActivityKey,number>;
};
export function decodeCohortOverview(raw:unknown,from:string,to:string,excludeInternal:boolean):CohortOverview|null{
 const base=decodeAdminOverview(raw,from,to),value=object(raw),activity=object(value?.activity);
 if(!base||!value||!activity||value.excludeInternal!==excludeInternal||!n(value.internalCount))return null;
 const unattributed={} as Record<ActivityKey,number>;
 for(const key of activityKeys){
  const row=object(activity[key]),unknown=row?.unattributed;
  if(excludeInternal&&!n(unknown))return null;
  unattributed[key]=excludeInternal&&n(unknown)?unknown:0;
 }
 return {...base,excludeInternal,internalCount:value.internalCount,unattributed};
}
export function adminCohort(query:{cohort?:unknown}):boolean{return query.cohort==="external";}
