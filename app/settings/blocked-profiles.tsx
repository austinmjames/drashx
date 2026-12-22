import { currentUser } from "@/lib/supabase/server";
import { StatusNotice } from "@/app/components/status-notice";
import { BlockedProfileList, type BlockedProfile } from "./blocked-profile-list";

export async function BlockedProfiles(){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return null;
  const available=await supabase.rpc("block_management_available");
  if(available.error||available.data!==true)return null;
  const {data,error}=await supabase.rpc("my_blocked_profiles");
  if(error||!Array.isArray(data))return <StatusNotice tone="error">Blocked accounts could not be loaded. Try refreshing.</StatusNotice>;
  const profiles:BlockedProfile[]=data.filter(row=>row&&typeof row.blocked_id==="string"&&typeof row.blocked_at==="string")
    .map(row=>({id:row.blocked_id,handle:typeof row.handle==="string"?row.handle:null,name:typeof row.public_name==="string"?row.public_name:null,blockedAt:row.blocked_at}));
  return <BlockedProfileList profiles={profiles}/>;
}
