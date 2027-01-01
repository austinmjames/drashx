import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { previewProjectImport,PROJECT_IMPORT_MAX_BYTES,requestedImportChapters,type ImportVerse,type ProjectImportKind } from "./project-import-csv";
import { planProjectImport,projectImportFingerprint,type ImportSnapshot } from "./project-import-preview";
import { importReviewReference,type ImportReview } from "./project-import-review";
import type { VerseNumbering } from "./verse-numbering";

const integer=(x:unknown)=>typeof x==="number"&&Number.isSafeInteger(x)&&x>0;
const object=(value:unknown):Record<string,unknown>|null=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;
function decodeCatalog(raw:unknown):ImportVerse[]|null{
 if(!Array.isArray(raw)||raw.length>35000)return null;
 const results:ImportVerse[]=[];
 for(const value of raw){
  const row=object(value);
  if(!row||typeof row.book!=="string"||!(/^[1-4]?[A-Za-z][A-Za-z0-9]{1,15}$/).test(row.book)||!integer(row.chapter)||!integer(row.verse)||!integer(row.id))return null;
  results.push({book:row.book,chapter:Number(row.chapter),verse:Number(row.verse),id:Number(row.id)});
 }
 return results;
}
function decodeSnapshot(raw:unknown,projectId:number,actorId:string,verseIds:Set<number>):ImportSnapshot|null{
 const row=object(raw);
 if(!row||row.projectId!==projectId||row.actorId!==actorId||!Array.isArray(row.commentary)||!Array.isArray(row.translations)||!Array.isArray(row.sourceHistory)||row.commentary.length>20000||row.translations.length>10000||row.sourceHistory.length>10000)return null;
 const notes:ImportSnapshot["commentary"][number][]=[],translations:ImportSnapshot["translations"][number][]=[],history:ImportSnapshot["sourceHistory"][number][]=[];
 for(const item of row.commentary){
  if(!object(item)||!integer(item.verseId)||!verseIds.has(item.verseId)||!(item.endVerseId===null||integer(item.endVerseId))||typeof item.title!=="string"||typeof item.body!=="string"||typeof item.style!=="string"||item.sourceId!==null)return null;
  notes.push({verseId:item.verseId,endVerseId:item.endVerseId,title:item.title,body:item.body,style:item.style,sourceId:null});
 }
 for(const item of row.translations){
  if(!object(item)||!integer(item.verseId)||!verseIds.has(item.verseId)||typeof item.body!=="string"||typeof item.edited!=="boolean"||!(item.updatedBy===null||typeof item.updatedBy==="string")||typeof item.revision!=="string"||!item.revision||typeof item.hasFootnotes!=="boolean")return null;
  translations.push({verseId:item.verseId,body:item.body,edited:item.edited,updatedBy:item.updatedBy,revision:item.revision,hasFootnotes:item.hasFootnotes});
 }
 for(const item of row.sourceHistory){
  if(!object(item)||typeof item.sourceId!=="string"||!(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/).test(item.sourceId)||!integer(item.verseId)||!(item.kind==="commentary"||item.kind==="translation")||typeof item.fingerprint!=="string"||!(/^[a-f0-9]{64}$/).test(item.fingerprint))return null;
  history.push({sourceId:item.sourceId,verseId:item.verseId,kind:item.kind,fingerprint:item.fingerprint});
 }
 return {projectId,actorId,commentary:notes,translations,sourceHistory:history};
}
export async function readLimitedCsv(request:Request):Promise<Uint8Array|null>{
 const length=request.headers.get("content-length");
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>PROJECT_IMPORT_MAX_BYTES))return null;
 if(!request.body)return null;
 const reader=request.body.getReader(),parts:Uint8Array[]=[];let total=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;if(!value)continue;total+=value.byteLength;if(total>PROJECT_IMPORT_MAX_BYTES){await reader.cancel();return null;}parts.push(value);}
 }catch{return null;}finally{reader.releaseLock();}
 if(!total)return null;
 const data=new Uint8Array(total);let offset=0;for(const part of parts){data.set(part,offset);offset+=part.byteLength;}return data;
}
export async function buildImportReview(db:SupabaseClient,project:{id:number;title:string},actorId:string,bytes:Uint8Array,kind:ProjectImportKind,numbering:VerseNumbering,replaceLines:ReadonlySet<number>=new Set()):Promise<{review:ImportReview;commitRows:unknown[];fileHash:string}|{error:string}>{
 const chapters=requestedImportChapters(bytes,kind,numbering);
 if(chapters.length>1600)return {error:"Split this file into smaller sets of chapters and retry."};
 const {data:rawCatalog,error:catalogError}=await db.rpc("project_import_catalog",{p_project:project.id,p_kind:kind,p_chapters:chapters});
 const catalog=catalogError?null:decodeCatalog(rawCatalog);
 if(!catalog)return {error:"The project verse catalog could not be read. No changes were made."};
 const preview=previewProjectImport(bytes,kind,numbering,catalog);
 let snapshot:ImportSnapshot={projectId:project.id,actorId,commentary:[],translations:[],sourceHistory:[]};
 if(preview.rows.length&&!preview.errors.length){
  const verses=[...new Set(preview.rows.map(r=>r.verse.id))],sources=preview.rows.flatMap(r=>r.sourceId?[r.sourceId]:[]);
  const {data,error}=await db.rpc("project_import_snapshot",{p_project:project.id,p_kind:kind,p_verses:verses,p_sources:sources});
  if(object(data)?.error==="snapshot_limit")return {error:"Too much existing project writing matches this file. Split the CSV into smaller batches."};
  const parsed=error?null:decodeSnapshot(data,project.id,actorId,new Set(verses));if(!parsed)return {error:"Existing project writing could not be reviewed. No changes were made."};
  snapshot=parsed;
 }
 const plan=planProjectImport(preview,snapshot,row=>createHash("sha256").update(projectImportFingerprint(row),"utf8").digest("hex"));
 const byLine=new Map(plan.rows.map(row=>[row.line,row]));
 const rowsFor=(chosen:ReadonlySet<number>)=>preview.rows.filter(row=>byLine.get(row.line)?.selected||chosen.has(row.line)).map(row=>({verse_id:row.verse.id,source_id:row.sourceId,body:row.body,...(row.kind==="commentary"?{title:row.title,style:row.style,end_id:row.end?.id??null,sort_order:row.sortOrder}:{}),...(chosen.has(row.line)?{replaces:byLine.get(row.line)!.revision}:{})}));
 // Each one must still be this person's own edit, at the version they compared.
 for(const line of replaceLines)if(!byLine.get(line)?.replacementAvailable)return {error:"The file or project changed. Review it again before importing. No new writing was changed."};
 const fileHash=createHash("sha256").update(bytes).digest("hex");
 const applyDigest=createHash("sha256").update(JSON.stringify([project.id,actorId,kind,numbering,fileHash,plan.rows,rowsFor(new Set())])).digest("hex");
 const capability=await db.rpc("project_import_commit_available",{p_project:project.id,p_kind:kind});

 return {commitRows:rowsFor(replaceLines),fileHash,review:{kind,numbering,projectTitle:project.title,applyDigest,commitAvailable:process.env.DRASHX_PROJECT_IMPORT_COMMIT_ENABLED==="1"&&capability.data===true,totalRows:preview.totalRows,ready:plan.ready,needsReview:plan.needsReview,invalid:plan.invalid,errors:preview.errors,
  rows:preview.rows.map(row=>{const p=byLine.get(row.line)!;return {line:row.line,book:row.verse.book,source:row.sourceReference??importReviewReference(row),canonical:importReviewReference(row),title:row.kind==="commentary"?row.title:"",body:row.body,kind:row.kind,status:p.status,replacementAvailable:p.replacementAvailable,...(p.previousText!==undefined?{previousText:p.previousText}:{})};})
 }};
}
