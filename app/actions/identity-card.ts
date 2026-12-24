"use server";
import { currentUser } from "@/lib/supabase/server";
import { decodeIdentityCard,identityCardHandle } from "@/lib/identity-card";
import { messageEntryHref } from "@/lib/direct-messages";

export async function readIdentityCard(value:unknown) {
 const handle=identityCardHandle(value);
 if(!handle||process.env.DRASHX_IDENTITY_CARDS_ENABLED!=="1")return null;
 const {supabase,user}=await currentUser();
 if(!supabase)return null;
 const [{data,error},entry]=await Promise.all([supabase.rpc("read_identity_card",{p_handle:handle}),user?supabase.rpc("message_entry",{p_handle:handle}):null]);
 const card=error?null:decodeIdentityCard(data);
 return card?{...card,guest:!user,messageHref:entry&&!entry.error?messageEntryHref(entry.data,handle):null}:null;
}
export async function changeIdentityCard(value:unknown,kind:"follow"|"block",enabled:boolean) {
 const handle=identityCardHandle(value);
 if(!handle||typeof enabled!=="boolean"||!["follow","block"].includes(kind)||process.env.DRASHX_IDENTITY_CARDS_ENABLED!=="1")return null;
 const {supabase,user}=await currentUser();
 if(!supabase||!user)return null;
 const {data,error}=kind==="follow"
  ?await supabase.rpc("set_identity_card_follow",{p_handle:handle,p_following:enabled})
  :await supabase.rpc("set_identity_card_block",{p_handle:handle,p_blocked:enabled});
 return error?null:decodeIdentityCard(data);
}
