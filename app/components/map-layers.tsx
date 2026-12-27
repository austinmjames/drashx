"use client";
import {useId,useRef} from "react";
import {Layers} from "lucide-react";
import {mapLayers,type MapLayer} from "@/lib/map-view";
import {useAnchoredPopover} from "./help-popover";
import {MapButton} from "./map-button";
import {Switch} from "./switch";

/** What the map shows (#724). Only the drawing changes; places that were found, chosen or added stay as they are. */
export function MapLayers({off,onChange}:{off:readonly MapLayer[];onChange:(off:MapLayer[])=>void}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null),popup=useRef<HTMLDivElement>(null);
 useAnchoredPopover(trigger,popup);
 return <>
  <MapButton ref={trigger} label="Layers" Icon={Layers} popoverTarget={id}/>
  <div ref={popup} id={id} popover="auto" role="group" aria-label="Layers" style={{visibility:"hidden"}} className="fixed inset-auto m-0 w-56 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-2xl border border-border-subtle bg-md-dialog p-1 text-fg-primary shadow-lg">
   {mapLayers.map(([key,label])=><Switch key={key} grouped label={label} checked={!off.includes(key)} onChange={on=>onChange(on?off.filter(item=>item!==key):[...off,key])}/>)}
  </div>
 </>;
}
