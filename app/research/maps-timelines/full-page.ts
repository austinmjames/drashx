"use client";
import {useEffect,useEffectEvent,type RefObject} from "react";

/** While `on`, only this part of the page can be reached, and Escape leaves. The page stays where it was behind it.
 * Not the browser's own full screen, which iPhones do not offer to a page. */
export function useFullPage(ref:RefObject<HTMLElement|null>,on:boolean,leave:()=>void){
 const exit=useEffectEvent(leave);
 useEffect(()=>{
  const part=ref.current;if(!on||!part)return;
  const hidden:HTMLElement[]=[];
  for(let at:HTMLElement=part;at.parentElement&&at!==document.body;at=at.parentElement)for(const other of at.parentElement.children)if(other!==at&&other instanceof HTMLElement&&!other.inert){other.toggleAttribute("inert",true);hidden.push(other);}
  const root=document.documentElement,before=root.style.overflow;root.style.overflow="hidden";
  // An open menu or dialog closes first.
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!e.defaultPrevented&&!document.querySelector(":popover-open,dialog[open]"))exit();};
  document.addEventListener("keydown",key);
  return ()=>{document.removeEventListener("keydown",key);root.style.overflow=before;for(const other of hidden)other.removeAttribute("inert");};
 },[on,ref]);
}
