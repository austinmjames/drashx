import {normalizePublicationRole} from "./publication-credits";
import {normalizeCreditChoice} from "./project-credit-choices";
export type SavedBookCredit={id:number;name:string;role:string};
export type BookCreditProject={id:number;title:string;member:boolean;revision:number;savedId:number|null;name:string|null;role:string|null};
export type BookCreditManager={enabled:boolean;pro:boolean;initialized:boolean;revision:number;defaultId:number|null;credits:SavedBookCredit[];projects:BookCreditProject[]};
export function creditId(value:unknown):number|null{
 const n=typeof value==="string"&&/^[1-9]\d{0,15}$/.test(value)?Number(value):value;
 return typeof n==="number"&&Number.isSafeInteger(n)&&n>0?n:null;
}
const revision=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
export function decodeSavedBookCredits(raw:unknown):SavedBookCredit[]|null{
 if(!Array.isArray(raw)||raw.length>100)return null;
 const result:SavedBookCredit[]=[];
 for(const row of raw){
   const id=creditId(row?.id),name=normalizeCreditChoice(row?.name),role=normalizePublicationRole(row?.role);
   if(!id||!name||role===null||result.some(x=>x.id===id))return null;
   result.push({id,name,role});
 }
 return result;
}
export function decodeBookCreditManager(raw:unknown):BookCreditManager|null{
 if(!raw||typeof raw!=="object")return null;
 const r=raw as Record<string,unknown>,credits=decodeSavedBookCredits(r.credits),defaultId=r.default_id===null?null:creditId(r.default_id);
 if(typeof r.enabled!=="boolean"||typeof r.pro!=="boolean"||typeof r.initialized!=="boolean"||!revision(r.revision)||!credits||
  (r.default_id!==null&&(!defaultId||!credits.some(c=>c.id===defaultId)))||!Array.isArray(r.projects))return null;
 const projects:BookCreditProject[]=[];
 for(const row of r.projects){
  const id=creditId(row?.id),savedId=row?.saved_credit_id===null?null:creditId(row?.saved_credit_id);
  const name=row?.name===null?null:normalizeCreditChoice(row?.name),role=row?.role===null?null:normalizePublicationRole(row?.role);
  if(!id||typeof row.title!=="string"||!row.title.trim()||typeof row.member!=="boolean"||!revision(row.revision)||
   (row.saved_credit_id!==null&&(!savedId||!credits.some(c=>c.id===savedId)))||(row.name!==null&&!name)||(row.role!==null&&role===null)||projects.some(x=>x.id===id))return null;
  projects.push({id,title:row.title,member:row.member,revision:row.revision,savedId,name,role});
 }
 return {enabled:r.enabled,pro:r.pro,initialized:r.initialized,revision:r.revision,defaultId,credits,projects};
}
export const BOOK_CREDIT_OPS=["create","edit","default","assign","apply","withdraw-all","withdraw-project"] as const;
export function bookCreditForm(form:FormData){
 const op=form.get("operation"),rawRevision=form.get("revision"),rawCount=form.get("count"),rawProjectRev=form.get("project_revision");
 if(typeof op!=="string"||!(BOOK_CREDIT_OPS as readonly string[]).includes(op)||typeof rawRevision!=="string"||!/^\d{1,15}$/.test(rawRevision))return null;
 const card=form.get("card"),project=form.get("project"),id=card?creditId(card):null,pid=project?creditId(project):null;
 if(card&&!id||project&&!pid)return null;
 const name=normalizeCreditChoice(form.get("name")??""),role=normalizePublicationRole(form.get("role")??"");
 if(name===null||role===null)return null;
 const apply=form.get("apply_all")==="1",count=typeof rawCount==="string"&&/^\d{1,10}$/.test(rawCount)?Number(rawCount):null;
 const projectRevision=typeof rawProjectRev==="string"&&/^\d{1,15}$/.test(rawProjectRev)?Number(rawProjectRev):null;
 return {p_operation:op,p_revision:Number(rawRevision),p_card:id,p_name:name,p_role:role,
  p_default:form.get("make_default")==="1",p_apply_all:apply,p_confirm:String(form.get("confirm")??""),p_count:count,p_project:pid,p_project_revision:projectRevision,p_consent:form.get("consent")==="1"};
}
