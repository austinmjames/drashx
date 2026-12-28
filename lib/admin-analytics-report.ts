// Read-only, aggregate Google Analytics Data API report. These values are the
// existing sanitized analytics page kinds, never raw paths or user properties.
export const featurePages=["Public Reader","Browse","Search","Resources","Research","Projects","New project","Project","Editor","Articles","Export","Project tools","Notifications","Published work","Project maps","Project timelines","Find and replace","Maps and timelines","Maps","Timelines","Two passages","Related passages","People and places","Topics","Strong's concordance"] as const;
export const featureEvents=["project_created","export_started","share","search_used"] as const;
export type FeatureAnalytics={status:"unconfigured"|"unavailable"}|{status:"ready";visits:{label:string;count:number}[];actions:{label:string;count:number}[];timeZone:string|null;limited:boolean};
const actionNames:Record<string,string>={project_created:"Projects created",export_started:"Exports started",share:"Share actions",search_used:"Search actions"};
const object=(v:unknown):Record<string,unknown>|null=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const count=(v:unknown):number|null=>typeof v==="string"&&/^\d{1,15}$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):null;
export function analyticsReportRequest(from:string,to:string){
 return {dateRanges:[{startDate:from,endDate:to}],dimensions:[{name:"pageTitle"},{name:"eventName"}],metrics:[{name:"eventCount"}],
  dimensionFilter:{andGroup:{expressions:[
    {filter:{fieldName:"pageTitle",inListFilter:{values:[...featurePages],caseSensitive:true}}},
    {filter:{fieldName:"eventName",inListFilter:{values:["page_view",...featureEvents],caseSensitive:true}}}
  ]}},limit:Math.max(150,featurePages.length*(featureEvents.length+1)),keepEmptyRows:false};
}
export function decodeFeatureAnalytics(raw:unknown):FeatureAnalytics{
 const v=object(raw);if(!v)return {status:"unavailable"};
 const metadata=object(v.metadata);
 const headers=Array.isArray(v.dimensionHeaders)?v.dimensionHeaders.map(h=>object(h)?.name):[];
 const metrics=Array.isArray(v.metricHeaders)?v.metricHeaders.map(h=>object(h)?.name):[];
 if(headers.length!==2||headers[0]!=="pageTitle"||headers[1]!=="eventName"||metrics.length!==1||metrics[0]!=="eventCount")return {status:"unavailable"};
 const rows=v.rows===undefined?[]:v.rows;
 const rowCount=v.rowCount===undefined&&Array.isArray(rows)&&rows.length===0?0:v.rowCount;
 if(!Array.isArray(rows)||rows.length>150||typeof rowCount!=="number"||!Number.isSafeInteger(rowCount)||rowCount<0||rowCount<rows.length)return {status:"unavailable"};
 const visits=new Map<string,number>(),actions=new Map<string,number>();
 for(const rawRow of rows){
  const row=object(rawRow),ds=Array.isArray(row?.dimensionValues)?row.dimensionValues:[],ms=Array.isArray(row?.metricValues)?row.metricValues:[];
  if(ds.length!==2||ms.length!==1)return {status:"unavailable"};
  const page=object(ds[0])?.value,event=object(ds[1])?.value,n=count(object(ms[0])?.value);
  if(typeof page!=="string"||!(featurePages as readonly string[]).includes(page)||typeof event!=="string"||n===null)return {status:"unavailable"};
  if(event!=="page_view"&&!(featureEvents as readonly string[]).includes(event))return {status:"unavailable"};
  const key=event==="page_view"?page:actionNames[event],map=event==="page_view"?visits:actions;
  if(!key)return {status:"unavailable"};
  const next=(map.get(key)??0)+n;if(!Number.isSafeInteger(next))return {status:"unavailable"};map.set(key,next);
 }
 const order=(map:Map<string,number>)=>[...map.entries()].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([label,count])=>({label,count}));
 let timeZone:string|null=null;
 if(typeof metadata?.timeZone==="string"&&/^[A-Za-z0-9_+\-/]{1,80}$/.test(metadata.timeZone)){
  try{new Intl.DateTimeFormat("en-US",{timeZone:metadata.timeZone}).format();timeZone=metadata.timeZone;}catch{/* Invalid provider timezone. */}
 }
 return {status:"ready",visits:order(visits),actions:order(actions),timeZone,limited:rowCount>rows.length||metadata?.subjectToThresholding===true||metadata?.dataLossFromOtherRow===true||Array.isArray(metadata?.samplingMetadatas)&&metadata.samplingMetadatas.length>0};
}
