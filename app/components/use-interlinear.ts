"use client";
import {useSyncExternalStore} from "react";
import {interlinearPreferenceKey} from "@/lib/interlinear";
const memory=new Map<string,boolean>();
const eventName="dx-interlinear-preference";
const subscribe=(callback:()=>void)=>{
 window.addEventListener(eventName,callback);window.addEventListener("storage",callback);
 return ()=>{window.removeEventListener(eventName,callback);window.removeEventListener("storage",callback);};
};
function read(key:string|null){
 if(!key||typeof window==="undefined")return false;
 try{return window.localStorage.getItem(key)==="1";}catch{return memory.get(key)===true;}
}
export function useInterlinear(project:string|null|undefined,book:string){
 const key=interlinearPreferenceKey(project,book);
 return useSyncExternalStore(subscribe,()=>read(key),()=>false);
}
export function setInterlinear(project:string|null|undefined,book:string,enabled:boolean){
 const key=interlinearPreferenceKey(project,book);if(!key)return;
 memory.set(key,enabled);
 try{if(enabled)window.localStorage.setItem(key,"1");else window.localStorage.removeItem(key);}catch{/* session memory fallback */}
 window.dispatchEvent(new Event(eventName));
}
