"use client";

import { PendingIndicator } from "./pending-indicator";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { showActionToast } from "./action-toast";

type RouteOptions = { replace?: boolean; scroll?: boolean; inlineFeedback?: boolean };
type RouteFeedback = { navigate:(href:string,options?:RouteOptions)=>boolean; pending:boolean; target:string|null; delayed:boolean; inline:boolean };
type RouteIntent = { target:string; href:string; origin:string; started:number; inline:boolean };
const RouteFeedbackContext=createContext<RouteFeedback>({navigate:()=>false,pending:false,target:null,delayed:false,inline:false});
const feedbackDelayMs=300;

function destinationContentReady(){
  const content=document.querySelector<HTMLElement>("[data-dx-route-content]");
  if(!content)return false;
  const visible=(node:Element)=>node.getClientRects().length>0&&!node.closest("[hidden]");
  // Next's streamed / PPR fallback may commit the URL and end the React
  // transition before any destination content exists. Wait for the page
  // boundary, not for unrelated controls with their own local busy state.
  const main=[...content.querySelectorAll("main,[role=main]")].find(visible);
  const fallback=[...content.querySelectorAll("main[aria-busy=true],[role=main][aria-busy=true],[data-reader-workspace][aria-busy=true]")].some(visible);
  if(fallback)return false;
  if(main)return true;
  if([...content.querySelectorAll("[aria-busy=true]")].some(visible))return false;
  return [...content.children].some(node=>!["SCRIPT","TEMPLATE","STYLE"].includes(node.tagName)&&visible(node)&&node.getBoundingClientRect().height>0&&node.textContent?.trim());
}

/** A shared intent survives a menu closing and also survives an early URL
 * commit to a streamed fallback. The destination's real content is the
 * completion signal; unrelated operations keep their own local feedback. */
export function RouteFeedbackProvider({children}:{children:ReactNode}) {
  const router=useRouter();
  const [transitionPending,start]=useTransition();
  const requested=useRef<RouteIntent|null>(null);
  const [intent,setIntent]=useState<RouteIntent|null>(null);
  const [delayedIntent,setDelayedIntent]=useState<RouteIntent|null>(null);
  // A short operation needs no spinner. Delay only presentation, never the
  // router request or the immediate selected/pending affordance. A newer
  // intent never inherits an earlier operation’s spinner.
  useEffect(()=>{
    if(!intent)return;
    const timer=setTimeout(()=>{if(requested.current===intent)setDelayedIntent(intent);},Math.max(0,feedbackDelayMs-(performance.now()-intent.started)));
    return()=>clearTimeout(timer);
  },[intent]);
  useEffect(()=>{
    if(!intent)return;
    let timer:ReturnType<typeof setTimeout>,readySince=0;
    const check=()=>{
      if(requested.current!==intent)return;
      const now=performance.now();
      if(now-intent.started>45000){
        requested.current=null;setIntent(null);
        showActionToast("This page is taking longer than expected. Try opening it again.","error");
        return;
      }
      // A URL commit by itself is not completion: the reader or project page
      // can still be streaming its skeleton (including after a redirect).
      if(!transitionPending&&location.href!==intent.origin&&destinationContentReady()){
        if(!readySince)readySince=now;
        if(now-readySince>=80){requested.current=null;setIntent(null);return;}
      }else readySince=0;
      timer=setTimeout(check,50);
    };
    timer=setTimeout(check,50);
    const cancel=()=>{if(requested.current===intent){requested.current=null;setIntent(null);}};
    window.addEventListener("popstate",cancel);
    return()=>{clearTimeout(timer);window.removeEventListener("popstate",cancel);};
  },[intent,transitionPending]);
  const navigate=useCallback((href:string, options:RouteOptions={})=>{
    const target=new URL(href,location.href);
    if(target.origin!==location.origin)return false;
    const path=target.pathname+target.search+target.hash;
    if(requested.current?.href===target.href)return false;
    // Same-document anchors have no asynchronous page transition.
    if(target.pathname===location.pathname&&target.search===location.search){
      try{router[options.replace?"replace":"push"](path,{scroll:options.scroll});return true;}
      catch{showActionToast("Could not open that page. Try again.","error");return false;}
    }
    const next={target:path,href:target.href,origin:location.href,started:performance.now(),inline:!!options.inlineFeedback&&target.pathname===location.pathname};
    requested.current=next;setIntent(next);
    start(()=>{
      try{router[options.replace?"replace":"push"](path,{scroll:options.scroll});}
      catch{
        if(requested.current===next){requested.current=null;setIntent(null);}
        showActionToast("Could not open that page. Try again.","error");
      }
    });
    return true;
  },[router]);
  const delayed=!!intent&&delayedIntent===intent;
  return <RouteFeedbackContext.Provider value={{navigate,pending:!!intent,target:intent?.target??null,delayed,inline:!!intent?.inline}}>
    {children}
    <div data-dx-route-feedback><PendingIndicator active={delayed&&!intent?.inline} label="Opening page…" className="pointer-events-none fixed inset-x-0 top-[calc(var(--site-header-height,5rem)+0.5rem)] z-40 flex justify-center px-3"/></div>
  </RouteFeedbackContext.Provider>;
}
export function useRouteFeedback(){return useContext(RouteFeedbackContext);}
