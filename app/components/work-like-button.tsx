"use client";

import {Heart} from "lucide-react";
import {useRef,useState} from "react";
import {setWorkLike} from "@/app/actions/work-likes";
import {likeCountLabel,type WorkLikeState} from "@/lib/work-likes";
import {actionButtonClass} from "./action-button";
import {showActionToast} from "./action-toast";

/** Press once to like, again to take it back. It answers at once and returns to what was saved if that fails. */
export function WorkLikeButton({id,initial}:{id:string;initial:WorkLikeState}){
 const [state,setState]=useState(initial),[pending,setPending]=useState(false),busy=useRef(false);
 async function change(){
  if(busy.current||(!state.liked&&!state.canLike))return;
  busy.current=true;setPending(true);
  const before=state,liked=!before.liked;
  setState({...before,liked,count:before.count===null?null:Math.max(0,before.count+(liked?1:-1))});
  let saved:WorkLikeState|null=null;
  try{saved=await setWorkLike(id,liked);}catch{/* Same as a refusal. */}
  setState(saved??before);
  if(!saved)showActionToast("Like not saved. Try again.","error");
  else if(saved.limited)showActionToast("You can like 30 works a day.","error");
  busy.current=false;setPending(false);
 }
 return <button type="button" aria-pressed={state.liked} aria-busy={pending||undefined} aria-disabled={!state.liked&&!state.canLike||undefined} onClick={()=>void change()} title={state.liked?"Remove like":"Like"} aria-label={"Like"+(state.count===null?"":", "+likeCountLabel(state.count))} className={actionButtonClass("quiet",state.count===null)}>
  <Heart className={"size-4 shrink-0"+(state.liked?" fill-current":"")} aria-hidden="true"/>{state.count!==null&&<span className="tabular-nums">{state.count.toLocaleString("en-US")}</span>}
 </button>;
}
