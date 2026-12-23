import { parseInviteIdentity } from "./project-invitations";
/** Server-only adapter; app code imports via project-invite-delivery.
 * No network request occurs unless both feature switches and a scoped
 * credential are configured. Transport is injectable for isolated tests. */
export type MailReservation={attempt:string;email:string;token:string};
export type MailConfig={mode:"production"|"synthetic";key:string;origin:string};
export type MailResult="accepted"|"unconfirmed";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseMailReservation(value:unknown):MailReservation|null{
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const row=value as Record<string,unknown>,email=parseInviteIdentity(row.email);
  if(!email||email.kind!=="email"||typeof row.attempt!=="string"||!uuid.test(row.attempt)||
    typeof row.token!=="string"||! /^[0-9a-f]{64}$/.test(row.token))return null;
  return {attempt:row.attempt,email:email.value,token:row.token};
}
export function inviteMailConfig(env:Record<string,string|undefined>):MailConfig|null{
  if(env.DRASHX_INVITE_EMAIL_ENABLED!=="1")return null;
  const key=env.DRASHX_INVITE_RESEND_API_KEY,mode=env.DRASHX_INVITE_EMAIL_MODE;
  if(!key||key.trim()!==key||!["production","synthetic"].includes(mode??""))return null;
  if(mode==="production"){
    if(env.VERCEL_ENV!=="production")return null;
    return {mode,key,origin:"https://www.drashx.com"};
  }
  // A synthetic preview may only email the provider's test destination;
  // never an actual address or production link.
  try{
    const u=new URL(env.DRASHX_INVITE_EMAIL_TEST_ORIGIN??"");
    if(u.protocol!=="https:"||u.port||u.username||u.password||u.pathname!=="/"||u.search||u.hash||!u.hostname.endsWith(".vercel.app"))return null;
    return {mode:"synthetic",key,origin:u.origin};
  }catch{return null;}
}
export function inviteMailPayload(config:MailConfig,reservation:MailReservation){
  if(config.mode==="synthetic"&&reservation.email!=="delivered@resend.dev")return null;
  return {
    from:"DrashX <support@drashx.com>",
    to:[reservation.email],
    subject:"You have a DrashX project invitation",
    text:`A project owner invited you to collaborate in DrashX. Review the invitation using the link below while signed in with the invited email address.\n\n${config.origin}/invite/${reservation.token}\n\nIf you weren't expecting this invitation, you can ignore this message.`,
  };
}
export async function sendProjectInviteEmail(config:MailConfig,reservation:MailReservation,transport:typeof fetch=fetch):Promise<MailResult>{
  const payload=inviteMailPayload(config,reservation);if(!payload)return "unconfirmed";
  try{
    const response=await transport("https://api.resend.com/emails",{
      method:"POST",
      headers:{Authorization:`Bearer ${config.key}`,"Content-Type":"application/json","Idempotency-Key":`drashx-project-invite/${reservation.attempt}`},
      body:JSON.stringify(payload),cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000),
    });
    if(!response.ok)return "unconfirmed";
    const data=await response.json();
    return typeof data?.id==="string"&&uuid.test(data.id)?"accepted":"unconfirmed";
  }catch{return "unconfirmed";}
}
