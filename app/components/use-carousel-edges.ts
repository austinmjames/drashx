"use client";

import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";

/** Logical overflow edges; navigation never modifies a selected option. */
export function useCarouselEdges(children:ReactNode){
 const trackRef=useRef<HTMLDivElement>(null);
 const previousRef=useRef<HTMLButtonElement>(null),nextRef=useRef<HTMLButtonElement>(null);
 const pendingFocus=useRef(false);
 const [edges,setEdges]=useState({previous:false,next:false});
 const measure=useCallback(()=>{
  const track=trackRef.current;
  if(!track)return;
  const first=track.firstElementChild,last=track.lastElementChild;
  if(!first||!last)return;
  // Use visible tile boundaries rather than scrollWidth: scroll-snap can end
  // with a few pixels of trailing padding remaining and no further options.
  const bounds=track.getBoundingClientRect(),left=bounds.left,right=bounds.right;
  const start=first.getBoundingClientRect(),end=last.getBoundingClientRect();
  const rtl=getComputedStyle(track).direction==="rtl";
  const previous=rtl?start.right>right+2:start.left<left-2;
  const next=rtl?end.left<left-2:end.right>right+2;
  if((!previous&&previousRef.current===document.activeElement)||(!next&&nextRef.current===document.activeElement))pendingFocus.current=true;
  setEdges(old=>old.previous===previous&&old.next===next?old:{previous,next});
 },[]);
 useEffect(()=>{
  const track=trackRef.current;
  if(!track)return;
  const observer=new ResizeObserver(measure);
  observer.observe(track);
  Array.from(track.children).forEach(child=>observer.observe(child));
  return()=>observer.disconnect();
 },[children,measure]);
 useLayoutEffect(()=>{
  if(!pendingFocus.current)return;
  pendingFocus.current=false;
  const fallback=trackRef.current?.querySelector<HTMLElement>('[aria-pressed="true"]:not(:disabled), [aria-selected="true"]:not(:disabled)')??trackRef.current?.querySelector<HTMLElement>('button:not(:disabled), [tabindex="0"]');
  (edges.previous?previousRef.current:edges.next?nextRef.current:fallback)?.focus({preventScroll:true});
 },[edges.previous,edges.next]);
 function move(forward:boolean){
  const track=trackRef.current;
  if(!track||!(forward?edges.next:edges.previous))return;
  const rtl=getComputedStyle(track).direction==="rtl";
  track.scrollBy({left:(forward!==rtl?1:-1)*Math.max(96,track.clientWidth-24),behavior:"auto"});
 }
 return {trackRef,previousRef,nextRef,edges,measure,move};
}
