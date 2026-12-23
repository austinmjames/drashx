import { normalizePublicationRole,parsePublicationCredit,type PublicationCredit } from "./publication-credits";

export const PROJECT_CREDIT_MODES=["global","username","custom","withhold"] as const;
export type ProjectCreditMode=typeof PROJECT_CREDIT_MODES[number];
export type InviteCreditMode=ProjectCreditMode|"new-global"|"saved";
export type InviteSavedCredits={revision:number;defaultId:number|null;credits:{id:number;name:string;role:string}[]};
export type InviteCreditOptions={enabled:boolean;pro:boolean;global:PublicationCredit;manager?:InviteSavedCredits};
export type InviteCreditChoice={mode:InviteCreditMode;credit:string;globalRevision:number;expectedName:string|null};
export type ProjectCreditRow={projectId:number;title:string;member:boolean;mode:ProjectCreditMode;credit:string;revision:number;printedName:string|null;creditRole?:string;printedRole?:string|null;slug?:string|null};
export type ProjectCreditSettings=InviteCreditOptions&{projects:ProjectCreditRow[]};
export function normalizeCreditChoice(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const normalized=value.trim().replace(/\s+/gu," ");
 return [...normalized].length<=80&&!/[\p{Cc}\p{Cf}]/u.test(normalized)?normalized:null;
}
export const isProjectCreditMode=(v:unknown):v is ProjectCreditMode=>typeof v==="string"&&(PROJECT_CREDIT_MODES as readonly string[]).includes(v);
function safeInt(v:unknown):v is number{return Number.isSafeInteger(v)&&Number(v)>=0;}
export function decodeInviteCreditOptions(raw:unknown):InviteCreditOptions|null{
 if(!raw||typeof raw!=="object")return null;
 const value=raw as Record<string,unknown>,global=parsePublicationCredit(value.global);
 if(typeof value.enabled!=="boolean"||typeof value.pro!=="boolean"||!global)return null;
 let manager:InviteSavedCredits|undefined;
 if(value.manager!==null&&value.manager!==undefined){
  const m=value.manager as Record<string,unknown>;
  if(!m||typeof m!=="object"||!safeInt(m.revision)||!(m.default_id===null||safeInt(m.default_id)&&m.default_id>0)||!Array.isArray(m.credits)||m.credits.length>100)return null;
  const credits:InviteSavedCredits["credits"]=[];
  for(const row of m.credits){const name=normalizeCreditChoice(row?.name),role=normalizePublicationRole(row?.role);if(!safeInt(row?.id)||row.id<1||!name||role===null||credits.some(c=>c.id===row.id))return null;credits.push({id:row.id,name,role});}
  manager={revision:m.revision,defaultId:m.default_id as number|null,credits};
 }
 return {enabled:value.enabled,pro:value.pro,global,...(manager?{manager}:{})};
}
export function decodeProjectCreditSettings(raw:unknown):ProjectCreditSettings|null{
 const base=decodeInviteCreditOptions(raw);
 if(!base||!raw||typeof raw!=="object")return null;
 const rows=(raw as Record<string,unknown>).projects;
 if(!Array.isArray(rows))return null;
 const projects:ProjectCreditRow[]=[];
 for(const row of rows){
  if(!row||typeof row!=="object"||!safeInt(row.id)||row.id<1||typeof row.title!=="string"||typeof row.member!=="boolean"||!isProjectCreditMode(row.mode)||typeof row.credit!=="string"||!safeInt(row.revision)||!(row.printed_name===null||typeof row.printed_name==="string"))return null;
  const role=row.credit_role===undefined?undefined:normalizePublicationRole(row.credit_role);
  const printed=row.printed_role==null?null:normalizePublicationRole(row.printed_role);
  if(role===null||(row.printed_role!=null&&printed===null))return null;
  projects.push({projectId:row.id,title:row.title,member:row.member,mode:row.mode,credit:row.credit,revision:row.revision,printedName:row.printed_name,...(role!==undefined?{creditRole:role,printedRole:printed}:{}),...(typeof row.slug==="string"||row.slug===null?{slug:row.slug}:{})});
 }
 return {...base,projects};
}
export function defaultInviteCreditChoice(options:InviteCreditOptions):InviteCreditChoice{
 const saved=options.manager?.credits.find(c=>c.id===options.manager?.defaultId);
 return saved?inviteCreditChoice(options,"saved",String(saved.id)):{mode:"withhold",credit:"",globalRevision:options.manager?.revision??options.global.revision,expectedName:null};
}
export function inviteCreditChoice(options:InviteCreditOptions,mode:InviteCreditMode,value=""):InviteCreditChoice{
 if(mode==="saved"){const card=options.manager?.credits.find(c=>String(c.id)===value);return card?{mode,credit:value,globalRevision:options.manager!.revision,expectedName:card.name}:{mode:"withhold",credit:"",globalRevision:options.manager?.revision??options.global.revision,expectedName:null};}
 return {mode,credit:mode==="custom"||mode==="new-global"?value:"",globalRevision:options.manager?.revision??options.global.revision,
 expectedName:mode==="global"?options.global.credit||(options.global.allowUsername?options.global.username:null):mode==="username"?options.global.username:null};
}
export function parseInviteCreditChoice(raw:unknown):InviteCreditChoice|null{
 if(!raw||typeof raw!=="object")return null;
 const v=raw as Record<string,unknown>;
 if(!isProjectCreditMode(v.mode)&&v.mode!=="new-global"&&v.mode!=="saved")return null;
 const credit=normalizeCreditChoice(v.credit);
 if(credit===null||!safeInt(v.globalRevision)||!(v.expectedName===null||typeof v.expectedName==="string")||(typeof v.expectedName==="string"&&v.expectedName.length>80))return null;
 if(v.mode==="saved"?(!/^[1-9]\d{0,15}$/.test(credit)||!v.expectedName):(v.mode==="custom"||v.mode==="new-global")?!credit:credit!=="")return null;
 if((v.mode==="global"||v.mode==="username")&&!v.expectedName)return null;
 return {mode:v.mode,credit,globalRevision:v.globalRevision,expectedName:v.expectedName};
}
export function inviteCreditChoiceFromForm(data:FormData):InviteCreditChoice|null{
 const rev=data.get("creditGlobalRevision");
 if(typeof rev!=="string"||!/^\d{1,15}$/.test(rev))return null;
 return parseInviteCreditChoice({mode:data.get("creditMode"),credit:data.get("creditValue"),globalRevision:Number(rev),expectedName:data.get("creditExpectedName")||null});
}
