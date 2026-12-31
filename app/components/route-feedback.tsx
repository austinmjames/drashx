"use client";

import { measureSkeletonPlace, RouteSkeleton, type SkeletonPlace } from "./route-skeleton";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { showActionToast, withdrawActionToast } from "./action-toast";
import { onNavigationStart } from "@/lib/navigation-start";

type RouteOptions = { replace?: boolean; scroll?: boolean; inlineFeedback?: boolean; /** The pressed control, so only the part it changes is drawn as loading. */ trigger?: Element | null };
type RouteFeedback = { navigate:(href:string,options?:RouteOptions)=>boolean; pending:boolean; target:string|null };
type RouteIntent = { target:string; href:string; origin:string; started:number; trigger:Element|null; /** An ordinary link or script: it can end where it began (a redirect back), so its placeholder gives up sooner and quietly. */ plain?:boolean };
const RouteFeedbackContext=createContext<RouteFeedback>({navigate:()=>false,pending:false,target:null});
const feedbackDelayMs=150,longestWaitMs=45000,longestPlainWaitMs=10000;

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
  // The one opening that ran out of time, and the notice offering it again. It
  // belongs to the page it was asked from: once the reader goes anywhere else,
  // goes back, or the page arrives late, the offer is withdrawn.
  const stuck=useRef<{intent:RouteIntent;at:string;notice:number|null;watch?:ReturnType<typeof setInterval>}|null>(null);
  const forgetStuck=useCallback(()=>{
    const old=stuck.current;if(!old)return;
    stuck.current=null;clearInterval(old.watch);withdrawActionToast(old.notice);
  },[]);
  const offerAgain=useCallback((failed:RouteIntent)=>{
    forgetStuck();
    const offer:NonNullable<typeof stuck.current>={intent:failed,at:location.href,notice:null};
    stuck.current=offer;
    // A full page load: asking the same waiting router again would only wait again.
    offer.notice=showActionToast("This page is taking longer than expected.","error",{action:{label:"Try again",onClick:()=>{
      const current=stuck.current===offer&&location.href===offer.at&&!requested.current;
      if(stuck.current===offer)forgetStuck();
      if(!current)return;
      if(offer.at===failed.href)location.reload();else location.assign(failed.href);
    }}});
    offer.watch=setInterval(()=>{if(location.href!==offer.at||offer.at===failed.href&&destinationContentReady())forgetStuck();},200);
  },[forgetStuck]);
  useEffect(()=>{
    window.addEventListener("popstate",forgetStuck);
    return()=>{window.removeEventListener("popstate",forgetStuck);forgetStuck();};
  },[forgetStuck]);
  const [skeleton,setSkeleton]=useState<{intent:RouteIntent;place:SkeletonPlace}|null>(null);
  // A short operation needs no placeholder. Delay only presentation, never the
  // router request or the immediate selected/pending affordance. A newer
  // intent never inherits an earlier operation’s placeholder.
  useEffect(()=>{
    if(!intent)return;
    const timer=setTimeout(()=>{if(requested.current!==intent||location.href!==intent.origin)return;const place=measureSkeletonPlace(intent.trigger);if(place)setSkeleton({intent,place});},Math.max(0,feedbackDelayMs-(performance.now()-intent.started)));
    return()=>clearTimeout(timer);
  },[intent]);
  useEffect(()=>{
    if(!intent)return;
    let timer:ReturnType<typeof setTimeout>,readySince=0,arrivedAt=0;
    const check=()=>{
      if(requested.current!==intent)return;
      const now=performance.now();
      if(now-intent.started>(intent.plain?longestPlainWaitMs:longestWaitMs)){
        requested.current=null;setIntent(null);
        if(!intent.plain)offerAgain(intent);
        return;
      }
      // A URL commit by itself is not completion: the reader or project page
      // can still be streaming its skeleton (including after a redirect).
      const arrived=!transitionPending&&location.href!==intent.origin,ready=arrived&&destinationContentReady();
      // The new page takes over: its content at once, its own placeholder once that has faded in.
      if(arrived&&!arrivedAt)arrivedAt=now;
      if(ready||arrivedAt&&now-arrivedAt>=200)setSkeleton(null);
      if(ready){
        if(!readySince)readySince=now;
        if(now-readySince>=80){requested.current=null;setIntent(null);return;}
      }else readySince=0;
      timer=setTimeout(check,50);
    };
    timer=setTimeout(check,50);
    const cancel=()=>{if(requested.current===intent){requested.current=null;setIntent(null);}};
    window.addEventListener("popstate",cancel);
    return()=>{clearTimeout(timer);window.removeEventListener("popstate",cancel);};
  },[intent,transitionPending,offerAgain]);
  useEffect(()=>onNavigationStart(url=>{
    const target=new URL(url,location.href);
    // Links that report here themselves are already under way, and a change within the page has its own feedback.
    if(target.origin!==location.origin||target.pathname===location.pathname||requested.current?.href===target.href)return;
    forgetStuck();
    const next={target:target.pathname+target.search+target.hash,href:target.href,origin:location.href,started:performance.now(),trigger:null,plain:true};
    requested.current=next;setIntent(next);
  }),[forgetStuck]);
  const navigate=useCallback((href:string, options:RouteOptions={})=>{
    const target=new URL(href,location.href);
    if(target.origin!==location.origin)return false;
    const path=target.pathname+target.search+target.hash;
    if(requested.current?.href===target.href)return false;
    forgetStuck();
    // Same-document anchors have no asynchronous page transition.
    if(target.pathname===location.pathname&&target.search===location.search){
      try{router[options.replace?"replace":"push"](path,{scroll:options.scroll});return true;}
      catch{showActionToast("Could not open that page. Try again.","error");return false;}
    }
    const next={target:path,href:target.href,origin:location.href,started:performance.now(),trigger:options.inlineFeedback&&target.pathname===location.pathname?options.trigger??null:null};
    requested.current=next;setIntent(next);
    start(()=>{
      try{router[options.replace?"replace":"push"](path,{scroll:options.scroll});}
      catch{
        if(requested.current===next){requested.current=null;setIntent(null);}
        showActionToast("Could not open that page. Try again.","error");
      }
    });
    return true;
  },[router,forgetStuck]);
  const wait=skeleton&&skeleton.intent===intent?skeleton:null;
  return <RouteFeedbackContext.Provider value={{navigate,pending:!!intent,target:intent?.target??null}}>
    {children}
    <div data-dx-route-feedback><span role="status" aria-atomic="true" className="sr-only">{wait?wait.place.part==="page"?"Opening page…":"Updating view…":""}</span>
      {wait&&<RouteSkeleton path={wait.intent.target.split(/[?#]/)[0]} place={wait.place}/>}</div>
  </RouteFeedbackContext.Provider>;
}
export function useRouteFeedback(){return useContext(RouteFeedbackContext);}
