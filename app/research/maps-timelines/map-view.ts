"use client";
import {useEffect,useMemo,useRef,useSyncExternalStore} from "react";
import {mapViewKey,mapViewStart,parseMapView,type MapView} from "@/lib/map-view";
import type {WorldViewport} from "@/app/components/world-map";

// Memory alone when storage is blocked. Another tab keeps its own view, so storage events are not followed.
let memory:string|null=null;const listeners=new Set<()=>void>();
const read=()=>{try{return localStorage.getItem(mapViewKey);}catch{return memory;}};
function change(next:Partial<MapView>){memory=JSON.stringify({...parseMapView(read()),...next});try{localStorage.setItem(mapViewKey,memory);}catch{}listeners.forEach(run=>run());}
const subscribe=(run:()=>void)=>{listeners.add(run);return ()=>{listeners.delete(run);};};

/** The reader's saved map choices. */
export function useMapView(){
 const raw=useSyncExternalStore(subscribe,read,()=>null);
 return {...useMemo(()=>raw?parseMapView(raw):mapViewStart,[raw]),change};
}
/** Opens the map where it was left, unless the page asked for a place, and remembers where it goes. */
export function useRememberedPosition({view,world,middle,show}:WorldViewport,restore:boolean){
 const ready=useRef(false),{width}=world;
 useEffect(()=>{const at=restore?parseMapView(read()).at:null;if(at)show(at);},[restore,show]);
 useEffect(()=>{
  // The first view is the one being restored, not one the reader chose.
  if(!ready.current){ready.current=true;return;}
  const later=setTimeout(()=>{const [x,y]=middle;change({at:view.zoom>1?{zoom:view.zoom,x,y}:null});},300);
  return ()=>clearTimeout(later);
 // eslint-disable-next-line react-hooks/exhaustive-deps -- `middle` is worked out from the view
 },[view.zoom,view.x,view.y,width]);
}
