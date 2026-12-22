import { currentUser } from "@/lib/supabase/server";
import { safePrivateCount } from "@/lib/profile-follow";
import { StatusNotice } from "@/app/components/status-notice";
import { FollowConnectionsList, type FollowingProfile } from "./follow-connections-list";

export async function FollowConnections(){
  const {supabase,user}=await currentUser();
  if(!supabase||!user)return null;
  const available=await supabase.rpc("my_follow_management_available");
  if(available.error||available.data!==true)return null;
  const [counts,following]=await Promise.all([supabase.rpc("my_follow_counts"),supabase.rpc("my_following_profiles")]);
  const count=Array.isArray(counts.data)?counts.data[0]:null;
  const followers=safePrivateCount(count?.followers),followed=safePrivateCount(count?.following);
  if(counts.error||following.error||followers===null||followed===null||!Array.isArray(following.data))return <StatusNotice tone="error">Your connections could not be loaded. Try refreshing.</StatusNotice>;
  const profiles:FollowingProfile[]=following.data.filter(row=>row&&typeof row.followed_id==="string"&&typeof row.followed_at==="string").map(row=>({
    id:row.followed_id,handle:typeof row.handle==="string"?row.handle:null,name:typeof row.public_name==="string"?row.public_name:null,followedAt:row.followed_at,mutual:row.mutual===true,
  }));
  return <FollowConnectionsList followers={followers} following={followed} profiles={profiles}/>;
}
