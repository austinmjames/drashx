"use client";
import {ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Minus,Plus,RotateCcw,Scan} from "lucide-react";
import {useCallback,useEffect,useId,useMemo,useRef,useState,type PointerEvent} from "react";
import {actionButtonClass} from "./action-button";
import {boundMapViewport,fitMapViewport,mapViewportDefault,panMapViewport,worldZoomMax,zoomMapViewport,type MapViewport} from "@/lib/research-map-viewport";
import type {MapRegion} from "@/lib/research-maps";
import {geographyLayers,regionBox} from "@/lib/world-map";

const button=actionButtonClass("tonal",true);
// Phones have one row for these, so the word gives way to its icon and accessible name.
const labeled=`${actionButtonClass("tonal")} max-sm:w-11 max-sm:px-0`;

/** Pan, zoom, pinch and fit for one world map. One finger scrolls the page up and down; two fingers move the map. */
export function useWorldViewport(world:MapRegion,initial:MapViewport=mapViewportDefault){
 const {width,height}=world;
 const [view,setView]=useState(initial),[markerScale,setMarkerScale]=useState(2);
 const ref=useRef<SVGSVGElement>(null),pointers=useRef(new Map<number,{x:number;y:number;startX:number;startY:number}>()),dragged=useRef(false);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const resize=()=>{const box=el.getBoundingClientRect();if(box.width>0)setMarkerScale(width/box.width);};
  // Plain wheel scrolling always stays with the page.
  const wheel=(e:WheelEvent)=>{
   if(!e.ctrlKey&&!e.metaKey)return;
   e.preventDefault();const box=el.getBoundingClientRect();if(!box.width||!box.height)return;
   setView(v=>zoomMapViewport(v,width,height,e.deltaY<0?1.25:1/1.25,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height,worldZoomMax));
  };
  const observer=new ResizeObserver(resize);observer.observe(el);resize();el.addEventListener("wheel",wheel,{passive:false});
  return ()=>{observer.disconnect();el.removeEventListener("wheel",wheel);};
 },[width,height]);
 const zoom=useCallback((factor:number,x=.5,y=.5)=>setView(v=>zoomMapViewport(v,width,height,factor,x,y,worldZoomMax)),[width,height]);
 const pan=useCallback((dx:number,dy:number)=>setView(v=>panMapViewport(v,width,height,dx,dy,worldZoomMax)),[width,height]);
 const fit=useCallback((points:readonly (readonly [number,number])[])=>setView(fitMapViewport(points,width,height)),[width,height]);
 const show=useCallback((region:MapRegion|null)=>{
  if(!region){setView(mapViewportDefault);return;}
  const box=regionBox(world,region),scale=Math.min(width/box.width,height/box.height);
  setView(boundMapViewport(width,height,scale,box.x+box.width/2-width/scale/2,box.y+box.height/2-height/scale/2,worldZoomMax));
 },[world,width,height]);
 /** Map position under a pointer, or null before layout. */
 const locate=(e:{clientX:number;clientY:number}):[number,number]|null=>{
  const box=ref.current?.getBoundingClientRect();if(!box?.width||!box.height)return null;
  return [view.x+(e.clientX-box.left)/box.width*width/view.zoom,view.y+(e.clientY-box.top)/box.height*height/view.zoom];
 };
 const release=(e:PointerEvent<SVGSVGElement>)=>{pointers.current.delete(e.pointerId);};
 const handlers={
  onPointerDown(e:PointerEvent<SVGSVGElement>){
   if(e.pointerType==="mouse"&&e.button!==0)return;
   if(!pointers.current.size)dragged.current=false;
   pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
  },
  onPointerMove(e:PointerEvent<SVGSVGElement>){
   const old=pointers.current.get(e.pointerId),box=ref.current?.getBoundingClientRect();if(!old||!box?.width||!box.height)return;
   const other=[...pointers.current].find(([key])=>key!==e.pointerId)?.[1],next={...old,x:e.clientX,y:e.clientY};
   pointers.current.set(e.pointerId,next);
   if(other){
    dragged.current=true;ref.current?.setPointerCapture(e.pointerId);
    const before=Math.hypot(old.x-other.x,old.y-other.y),after=Math.hypot(next.x-other.x,next.y-other.y);
    if(before>5&&after>5)zoom(after/before,((next.x+other.x)/2-box.left)/box.width,((next.y+other.y)/2-box.top)/box.height);
    // Each finger reports alone, so half of its travel is the movement of the pair.
    pan((old.x-next.x)/2/box.width,(old.y-next.y)/2/box.height);
   }else if(dragged.current||Math.hypot(next.x-old.startX,next.y-old.startY)>4){
    dragged.current=true;ref.current?.setPointerCapture(e.pointerId);
    pan((old.x-next.x)/box.width,(old.y-next.y)/box.height);
   }
  },
  onPointerUp:release,onPointerCancel:release,
  onPointerLeave(e:PointerEvent<SVGSVGElement>){if(!e.currentTarget.hasPointerCapture(e.pointerId))release(e);},
 };
 return {world,view,ref,zoom,pan,fit,show,locate,handlers,
  /** Map units per screen pixel. */
  unit:markerScale/view.zoom,screenWidth:width/markerScale,screenHeight:height/markerScale,
  /** True after a pan or pinch, so the click that ends it is not a choice. */
  wasDragged:()=>dragged.current};
}
export type WorldViewport=ReturnType<typeof useWorldViewport>;

export function WorldMapSvg({viewport,regions,label,className="",children,...rest}:{viewport:WorldViewport;regions:MapRegion[];label:string;className?:string;children:React.ReactNode;onClick?:(e:React.MouseEvent<SVGSVGElement>)=>void}){
 const {world,view,ref,handlers}=viewport,clip=useId(),layers=useMemo(()=>geographyLayers(world,regions,view),[world,regions,view]);
 return <svg {...rest} ref={ref} {...handlers} width={world.width} height={world.height} viewBox={`${view.x} ${view.y} ${world.width/view.zoom} ${world.height/view.zoom}`} role="img" aria-label={label}
  className={`h-auto w-full select-none rounded-xl bg-md-primary-container ${className}`} style={{touchAction:"pan-y"}} data-zoom={view.zoom.toFixed(2)}>
  {layers.map(({region,place,box},index)=><g key={region.id} clipPath={index?`url(#${clip}-${region.id})`:undefined} aria-hidden="true">
   {index>0&&<><clipPath id={`${clip}-${region.id}`}><rect x={box.x+.3} y={box.y+.3} width={box.width-.6} height={box.height-.6}/></clipPath><rect x={box.x} y={box.y} width={box.width} height={box.height} fill="var(--md-sys-color-primary-container)"/></>}
   <g transform={`translate(${place[2]} ${place[3]}) scale(${place[0]} ${place[1]})`} fillRule="evenodd" stroke="var(--border-control)">
    <g fill="var(--md-sys-color-surface-high)">{region.paths.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
    <g fill="var(--md-sys-color-primary-container)">{region.lakes.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
    <g fill="none" stroke="var(--md-sys-color-primary)" strokeOpacity=".5">{region.rivers.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
   </g>
  </g>)}
  {children}
 </svg>;
}

/** Zoom, fit, reset and pan. Every gesture on the map has a button here. */
export function WorldMapControls({viewport,points,zoomBy}:{viewport:WorldViewport;points:readonly (readonly [number,number])[];zoomBy?:(factor:number)=>void}){
 const {view,zoom,pan,fit,show}=viewport,change=zoomBy??zoom;
 return <div role="group" aria-label="Map zoom and pan" className="flex flex-wrap items-center gap-1">
  <button type="button" className={button} disabled={view.zoom<=1} aria-label="Zoom out" title="Zoom out" onClick={()=>change(1/1.6)}><Minus className="size-4" aria-hidden="true"/></button>
  <button type="button" className={button} disabled={view.zoom>=worldZoomMax} aria-label="Zoom in" title="Zoom in" onClick={()=>change(1.6)}><Plus className="size-4" aria-hidden="true"/></button>
  <button type="button" className={labeled} disabled={!points.length} aria-label="Fit all" title="Fit all points" onClick={()=>fit(points)}><Scan className="size-4" aria-hidden="true"/><span className="max-sm:hidden">Fit all</span></button>
  <button type="button" className={labeled} disabled={view.zoom===1} aria-label="World" title="Show the whole world" onClick={()=>show(null)}><RotateCcw className="size-4" aria-hidden="true"/><span className="max-sm:hidden">World</span></button>
  {view.zoom>1&&<>
   <button type="button" className={button} aria-label="Pan left" title="Pan left" onClick={()=>pan(-.2,0)}><ChevronLeft className="size-4" aria-hidden="true"/></button>
   <button type="button" className={button} aria-label="Pan right" title="Pan right" onClick={()=>pan(.2,0)}><ChevronRight className="size-4" aria-hidden="true"/></button>
   <button type="button" className={button} aria-label="Pan up" title="Pan up" onClick={()=>pan(0,-.2)}><ChevronUp className="size-4" aria-hidden="true"/></button>
   <button type="button" className={button} aria-label="Pan down" title="Pan down" onClick={()=>pan(0,.2)}><ChevronDown className="size-4" aria-hidden="true"/></button>
  </>}
 </div>;
}
