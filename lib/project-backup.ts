/** The archive is sent as intact JSON text, not parsed by the web client.
 * JSONB numeric identities may exceed JavaScript's safe integer range.
 */
export const PROJECT_BACKUP_MAX_BYTES = 4_000_000;
export type BackupPreview = {
  title: string;
  sourceSlug: string;
  counts: Record<string, number>;
  blockers: string[];
  exclusions: string[];
};
const validList = (v:unknown): v is string[] => Array.isArray(v) && v.length <= 30
  && v.every(x => typeof x === "string" && x.length > 0 && x.length <= 500);

export function decodeBackupPreview(raw:unknown):BackupPreview|null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const v=raw as Record<string,unknown>;
  if (typeof v.title!=="string" || !v.title.trim() || v.title.length>200 || typeof v.sourceSlug!=="string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(v.sourceSlug) || !v.counts || typeof v.counts!=="object" || Array.isArray(v.counts)
    || !validList(v.blockers) || !validList(v.exclusions))return null;
  const counts=Object.entries(v.counts);
  if(counts.length>50 || counts.some(([key,n])=>!/^\w{1,70}$/u.test(key)||typeof n!=="number"||!Number.isSafeInteger(n)||n<0)
    || counts.reduce((sum,[,n])=>sum+(n as number),0)>50_000)return null;
  return {title:v.title,sourceSlug:v.sourceSlug,counts:Object.fromEntries(counts) as Record<string,number>,blockers:v.blockers,exclusions:v.exclusions};
}

export function validBackupRequestId(value:string|null):value is string {
  return typeof value==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu.test(value);
}

export async function readBackupRequest(request:Request):Promise<string|null>{
  const contentLength=request.headers.get("content-length");
  if(contentLength!==null&&(!/^\d+$/u.test(contentLength)||Number(contentLength)>PROJECT_BACKUP_MAX_BYTES))return null;
  if(!request.body)return null;
  const reader=request.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});
  let total=0,body="";
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(!value)continue;
      total+=value.byteLength;
      if(total>PROJECT_BACKUP_MAX_BYTES){await reader.cancel();return null;}
      body+=decoder.decode(value,{stream:true});
    }
    body+=decoder.decode();
    return total&&body.trim()?body:null;
  }catch{return null;}finally{reader.releaseLock();}
}
