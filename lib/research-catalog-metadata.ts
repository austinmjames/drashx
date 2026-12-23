/** Syntax and provenance completeness only. A valid citation record does not
 * establish the claimed license, historical identification or data accuracy.
 * Sources require independent rights and editorial verification before import.
 */
export type CatalogIssue = {path: string; code: string};
export function catalogText(value: unknown, max=500): value is string {
  return typeof value==="string"&&value.length<=max&&Boolean(value.trim())&&!/[\u0000-\u001f\u007f]/.test(value);
}
export function catalogRecord(value: unknown): Record<string,unknown>|null {
  return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;
}
export function validCatalogCitation(value: unknown): boolean {
  const source=catalogRecord(value);
  if (!source || !catalogText(source.title)||!catalogText(source.version)||!catalogText(source.attribution)||
      !catalogText(source.license)||!catalogText(source.rightsEvidence,2000)) return false;
  if (source.url===undefined) return true; // Bibliographic evidence is allowed.
  if (!catalogText(source.url,2000)) return false;
  try {const url=new URL(source.url); return url.protocol==="https:"&&!url.username&&!url.password;} catch {return false;}
}
export function validatePeoplePlaces(input:unknown):CatalogIssue[] {
  if(!Array.isArray(input))return [{path:"$",code:"array-required"}];
  const issues:CatalogIssue[]=[];
  const ids=new Set<string>();
  Array.from(input).forEach((raw,i)=>{
    const path=`[${i}]`,row=catalogRecord(raw);
    const issue=(field:string,code:string)=>issues.push({path:path+field,code});
    if(!row){issue("","record-required");return;}
    const kind=row.kind;
    if(kind!=="person"&&kind!=="place")issue(".kind","invalid-kind");
    if((kind!=="person"&&kind!=="place")||typeof row.id!=="string"||row.id.length>128||!(/^(person|place):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id))||!row.id.startsWith(kind+":"))issue(".id","invalid-id");
    else if(ids.has(row.id))issue(".id","duplicate-id");else ids.add(row.id);
    if(!catalogText(row.name,200))issue(".name","invalid-name");
    if(!validCatalogCitation(row.citation))issue(".citation","missing-or-invalid-provenance");
    if(row.latitude!==undefined||row.longitude!==undefined){
      if(typeof row.latitude!=="number"||!Number.isFinite(row.latitude)||Math.abs(row.latitude)>90||
         typeof row.longitude!=="number"||!Number.isFinite(row.longitude)||Math.abs(row.longitude)>180)issue(".coordinates","invalid-pair");
    }
  });
  return issues;
}

/** Historical year values use signed BCE/CE (1 BCE = -1, 1 CE = 1);
 * no year zero. No chronology is inferred for undated maps. A range is
 * metadata, not proof of a historical claim. */
const historicalYear=(value:unknown):value is number=>typeof value==="number"&&Number.isSafeInteger(value)&&value!==0;
export function validateMapsTimelines(input:unknown):CatalogIssue[]{
  if(!Array.isArray(input))return [{path:"$",code:"array-required"}];
  const issues:CatalogIssue[]=[],ids=new Set<string>();
  Array.from(input).forEach((raw,i)=>{
    const path=`[${i}]`,row=catalogRecord(raw);
    const issue=(field:string,code:string)=>issues.push({path:path+field,code});
    if(!row){issue("","record-required");return;}
    const kind=row.kind;
    if(kind!=="map"&&kind!=="timeline")issue(".kind","invalid-kind");
    if((kind!=="map"&&kind!=="timeline")||typeof row.id!=="string"||row.id.length>128||!(/^(map|timeline):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id))||!row.id.startsWith(kind+":"))issue(".id","invalid-id");
    else if(ids.has(row.id))issue(".id","duplicate-id");else ids.add(row.id);
    if(!catalogText(row.title,200))issue(".title","invalid-title");
    if(kind==="map"&&!catalogText(row.altText,1000))issue(".altText","required-map-description");
    if(!validCatalogCitation(row.citation))issue(".citation","missing-or-invalid-provenance");
    const hasRange=row.startYear!==undefined||row.endYear!==undefined;
    if(kind==="timeline"||hasRange){
      if(!historicalYear(row.startYear)||!historicalYear(row.endYear)||row.startYear>row.endYear)issue(".dateRange","invalid-historical-range");
    }
    if(row.approximate!==undefined&&typeof row.approximate!=="boolean")issue(".approximate","invalid-flag");
  });
  return issues;
}
