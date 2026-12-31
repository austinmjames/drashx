"use client";

import { Reply, X } from "lucide-react";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { ReplyFormHome, type ReplyPlace } from "@/app/components/reply-slot";
import type { MentionTarget } from "@/lib/personal-review";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { ReplyComposer } from "./reply-composer";
import type { StudioResult } from "./studio-actions";
import { StudioActionForm } from "./studio-action-form";

type Target={id:number;label:string};
type ThreadContext={
  target:Target|null;
  choose:(target:Target,trigger?:HTMLElement)=>void;
  clear:(focus?:boolean,returnToTarget?:boolean)=>void;
  place:ReplyPlace;
  pending:boolean;
  setPending:(value:boolean)=>void;
};
const Context=createContext<ThreadContext|null>(null);
export function useReplyTarget(){return useContext(Context);}

export function ReplyThreadProvider({children,enabled}:{children:ReactNode;enabled:boolean}){
  const [target,setTarget]=useState<Target|null>(null);
  const [pending,setPending]=useState(false);
  const composer=useRef<HTMLDivElement>(null),home=useRef<HTMLDivElement>(null);
  const lastTrigger=useRef<HTMLElement|null>(null);
  function focusComposer(){requestAnimationFrame(()=>focusInCommentaryPane(composer.current?.querySelector("textarea")??null));}
  function choose(next:Target,trigger?:HTMLElement){if(pending)return;lastTrigger.current=trigger??null;setTarget(next);focusComposer();}
  function clear(focus=false,returnToTarget=false){
    setTarget(null);
    if(!focus)return;
    if(returnToTarget)requestAnimationFrame(()=>{
      const trigger=lastTrigger.current;
      if(trigger?.isConnected)focusInCommentaryPane(trigger);
      else focusInCommentaryPane(composer.current?.closest("[data-commentary-thread]")?.querySelector<HTMLElement>("button[aria-expanded=true]")??null);
    });else focusComposer();
  }
  return <Context.Provider value={enabled?{target,choose,clear,place:{home,form:composer},pending,setPending}:null}>{children}</Context.Provider>;
}

export function ThreadReplyComposer({action,verse,entry,mentionCandidates,rootReplyAllowed=true,hasEligibleNested=false}:{
  action:(form:FormData)=>Promise<StudioResult>;verse:number;entry:number;mentionCandidates:readonly MentionTarget[];rootReplyAllowed?:boolean;hasEligibleNested?:boolean;
}){
  const context=useReplyTarget();
  const target=context?.target;
  const enabled=rootReplyAllowed||Boolean(target);
  const form=<>
    {!enabled&&<p className="py-2 text-sm text-fg-secondary">{hasEligibleNested?"Choose an available reply in this thread.":"Replies to this commentary are unavailable."}</p>}
    <div hidden={!enabled}>
    <StudioActionForm action={action} reset className="mt-1" onSaved={()=>context?.clear(Boolean(target)||!rootReplyAllowed,true)} onPendingChange={context?.setPending}>
      <input type="hidden" name="op" value="comment"/><input type="hidden" name="verse" value={verse}/><input type="hidden" name="entry" value={entry}/>
      {target&&<><input type="hidden" name="replyTo" value={target.id}/>
        <div className="flex min-w-0 items-center gap-2 rounded-xl bg-md-surface-container px-3">
          <Reply aria-hidden="true" className="size-4 shrink-0 text-fg-secondary"/><p role="status" className="min-w-0 flex-1 wrap-anywhere text-xs text-fg-secondary">Replying to {target.label}</p>
          <button type="button" aria-label="Cancel reply target" title="Cancel reply target" onClick={()=>context?.clear(true,true)} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring"><X aria-hidden="true" className="size-4"/></button>
        </div></>}
      <fieldset disabled={!enabled} className="min-w-0"><ReplyComposer candidates={mentionCandidates}/></fieldset>
    </StudioActionForm>
    </div>
  </>;
  return context?<ReplyFormHome {...context.place}>{form}</ReplyFormHome>:<div>{form}</div>;
}
