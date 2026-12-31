"use client";
import {useEffect,useState} from "react";
import type {MapCatalog,MapPlace,MapRegion} from "@/lib/research-maps";

/** The places the page opened with, then all of them. `count` is how many there are while the rest load. */
export function useMapPlaces(opening:MapPlace[],regions:MapRegion[],count?:number){
 const [all,setAll]=useState<MapCatalog|null>(null),[attempt,setAttempt]=useState(0),[failed,setFailed]=useState(false),loading=count!==undefined&&!all;
 useEffect(()=>{
  if(!loading)return;
  const stop=new AbortController();
  fetch("/api/research/map-places",{signal:stop.signal,credentials:"omit",referrerPolicy:"no-referrer"}).then(r=>r.ok?r.json() as Promise<MapCatalog>:Promise.reject(new Error("Places unavailable"))).then(setAll).catch(()=>{if(!stop.signal.aborted)setFailed(true);});
  return ()=>stop.abort();
 },[loading,attempt]);
 return {places:all?.places??opening,regions:all?.regions??regions,loading,failed,count:loading?count:undefined,retry:()=>{setFailed(false);setAttempt(n=>n+1);}};
}
export type MapPlaces=ReturnType<typeof useMapPlaces>;
