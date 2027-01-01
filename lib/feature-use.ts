/** Broad areas of the site, in the order the database allows them. Never a book, passage, collection or person (#812). */
export const featureAreas={browse:"Browse front page",reader:"Reader",editor:"Project editor",articles:"Articles",export:"Export",review:"Notifications",maps:"Maps",timeline:"Timeline",research:"Topics, people and places",words:"Word study"} as const;
export type FeatureArea=keyof typeof featureAreas;
const areas=Object.keys(featureAreas) as FeatureArea[];

/** Whether one page opening may be added to the total. Reads the request once and keeps nothing from it. */
export function mayCountUse({key,choice,header}:{key:string|undefined;/** A current, unexpired analytics answer, if any. */choice:string|null;header:(name:string)=>string|null}){
 if(!key||key.length<32||key.length>200)return false;
 // Silence, a refusal, and any answer to an older notice or past its time all mean no.
 if(choice!=="allow"&&choice!=="basic")return false;
 if(header("sec-gpc")==="1"||header("dnt")==="1")return false;
 // Saving something re-renders the page it was saved from; that is not another opening.
 if(header("next-action"))return false;
 if(/prefetch|prerender/i.test(`${header("sec-purpose")??""} ${header("purpose")??""}`))return false;
 const agent=header("user-agent")??"";
 return agent.length>0&&!/bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|facebookexternalhit|curl|wget|python|axios|node/i.test(agent);
}

export const featureWeeks=(days:number|null)=>days===null?4:days<=7?1:days<=30?4:days<=90?13:52;
export type FeatureUseReport={from:string;to:string;rows:{area:FeatureArea;/** The sum of the weeks with ten or more. Null when no week had ten. */uses:number|null}[]};
/** Null when switched off, unreadable or malformed: the admin page then shows nothing. */
export function decodeFeatureUse(raw:unknown,weeks:number):FeatureUseReport|null{
 if(raw===null||typeof raw!=="object"||Array.isArray(raw))return null;
 const v=raw as Record<string,unknown>,found=v.areas;
 const day=(x:unknown):x is string=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x));
 if(v.enabled!==true||!day(v.from)||!day(v.to)||(Date.parse(v.to)-Date.parse(v.from))/86400000!==weeks*7-1)return null;
 if(found===null||typeof found!=="object"||Array.isArray(found))return null;
 const rows:FeatureUseReport["rows"]=[];
 for(const [area,uses] of Object.entries(found)){
  if(!areas.includes(area as FeatureArea)||uses!==null&&!(typeof uses==="number"&&Number.isSafeInteger(uses)&&uses>=10))return null;
  rows.push({area:area as FeatureArea,uses:uses as number|null});
 }
 return {from:v.from,to:v.to,rows:rows.sort((a,b)=>(b.uses??0)-(a.uses??0)||areas.indexOf(a.area)-areas.indexOf(b.area))};
}
