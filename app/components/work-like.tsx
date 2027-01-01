import {Heart} from "lucide-react";
import Link from "next/link";
import {currentUser} from "@/lib/supabase/server";
import {publicWorkPath} from "@/lib/public-work-publication";
import {decodeWorkLikeState,likeCountLabel} from "@/lib/work-likes";
import {actionButtonClass} from "./action-button";
import {WorkLikeButton} from "./work-like-button";

/** The heart on a published work (#271). Nothing at all while likes are off or not installed. */
export async function WorkLike({id}:{id:string}){
 const {supabase,user}=await currentUser();if(!supabase)return null;
 const {data,error}=await supabase.rpc("work_like_state",{p_public_id:id});
 const state=error?null:decodeWorkLikeState(data);if(!state)return null;
 if(state.mine)return <p className="flex min-h-11 items-center gap-2 text-sm text-fg-secondary"><Heart className="size-4 shrink-0" aria-hidden="true"/>{likeCountLabel(state.count??0)}</p>;
 if(!user)return <Link href={"/login?next="+encodeURIComponent(publicWorkPath(id))} prefetch={false} aria-label={"Sign in to like"+(state.count===null?"":", "+likeCountLabel(state.count))} title="Sign in to like" className={actionButtonClass("quiet",state.count===null)}><Heart className="size-4 shrink-0" aria-hidden="true"/>{state.count!==null&&<span className="tabular-nums">{state.count.toLocaleString("en-US")}</span>}</Link>;
 return state.liked||state.canLike?<WorkLikeButton id={id} initial={state}/>:null;
}
