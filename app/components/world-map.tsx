"use client";
import {useCallback,useEffect,useId,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent} from "react";
import {fitMapViewport,mapViewportDefault,panMapViewport,worldZoomMax,zoomMapViewport,type MapViewport} from "@/lib/research-map-viewport";
import type {MapRegion} from "@/lib/research-maps";
import {geographyLayers} from "@/lib/world-map";

/** Drag to move, scroll, pinch or double-tap to zoom, as on any map. At its closest, a double tap goes back to the start,
 * so one finger is enough. With the map focused: arrow keys, plus, minus and 0. */
/** `home` is where 0 and a cleared search return. */
export function useWorldViewport(world:MapRegion,initial:MapViewport=mapViewportDefault,home:MapViewport=initial){
 const {width,height}=world;
 const [view,setView]=useState(initial),[markerScale,setMarkerScale]=useState(2);
 const ref=useRef<SVGSVGElement>(null),pointers=useRef(new Map<number,{x:number;y:number;startX:number;startY:number}>()),dragged=useRef(false),lastTap=useRef({at:0,x:0,y:0}),viewZoom=useRef(initial.zoom);
 useEffect(()=>{viewZoom.current=view.zoom;},[view.zoom]);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  const resize=()=>{const box=el.getBoundingClientRect();if(box.width>0)setMarkerScale(width/box.width);};
  const wheel=(e:WheelEvent)=>{
   // Fully zoomed out, scrolling down carries on down the page.
   const zoom=viewZoom.current,out=e.deltaY>0;if(!e.deltaY||(out&&zoom<=1&&!e.ctrlKey))return;
   e.preventDefault();const box=el.getBoundingClientRect();if(!box.width||!box.height)return;
   setView(v=>zoomMapViewport(v,width,height,Math.exp(-Math.max(-60,Math.min(60,e.deltaMode===1?e.deltaY*16:e.deltaY))*(e.ctrlKey?.01:.004)),(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height,worldZoomMax));
  };
  const observer=new ResizeObserver(resize);observer.observe(el);resize();el.addEventListener("wheel",wheel,{passive:false});
  return ()=>{observer.disconnect();el.removeEventListener("wheel",wheel);};
 },[width,height]);
 const zoom=useCallback((factor:number,x=.5,y=.5)=>setView(v=>zoomMapViewport(v,width,height,factor,x,y,worldZoomMax)),[width,height]);
 const pan=useCallback((dx:number,dy:number)=>setView(v=>panMapViewport(v,width,height,dx,dy,worldZoomMax)),[width,height]);
 const fit=useCallback((points:readonly (readonly [number,number])[])=>setView(fitMapViewport(points,width,height)),[width,height]);
 const [start]=useState(home),reset=useCallback(()=>setView(start),[start]);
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
  onKeyDown(e:KeyboardEvent<SVGSVGElement>){
   if(e.target!==e.currentTarget||e.ctrlKey||e.metaKey||e.altKey)return;
   const step={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,-.2],ArrowDown:[0,.2]}[e.key];
   if(step)pan(step[0],step[1]);else if(e.key==="+"||e.key==="=")zoom(1.6);else if(e.key==="-")zoom(1/1.6);else if(e.key==="0")reset();else return;
   e.preventDefault();
  },
  onPointerUp(e:PointerEvent<SVGSVGElement>){
   const held=pointers.current.delete(e.pointerId),box=ref.current?.getBoundingClientRect(),before=lastTap.current;
   // A place marker has its own tap.
   if(!held||dragged.current||(e.target as Element).closest("[data-point],.cursor-pointer")||pointers.current.size||!box?.width||!box.height){lastTap.current={at:0,x:0,y:0};return;}
   if(e.timeStamp-before.at>350||Math.hypot(e.clientX-before.x,e.clientY-before.y)>24){lastTap.current={at:e.timeStamp,x:e.clientX,y:e.clientY};return;}
   lastTap.current={at:0,x:0,y:0};
   if(viewZoom.current>=worldZoomMax)reset();else zoom(3,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height);
  },onPointerCancel:release,
  onPointerLeave(e:PointerEvent<SVGSVGElement>){if(!e.currentTarget.hasPointerCapture(e.pointerId))release(e);},
 };
 return {world,view,ref,zoom,pan,fit,reset,locate,handlers,
  /** Map units per screen pixel. */
  unit:markerScale/view.zoom,screenWidth:width/markerScale,screenHeight:height/markerScale,
  /** True after a pan or pinch, so the click that ends it is not a choice. */
  wasDragged:()=>dragged.current};
}
export type WorldViewport=ReturnType<typeof useWorldViewport>;

export function WorldMapSvg({viewport,regions,label,className="",children,...rest}:{viewport:WorldViewport;regions:MapRegion[];label:string;className?:string;children:React.ReactNode;onClick?:(e:React.MouseEvent<SVGSVGElement>)=>void}){
 const {world,view,ref,handlers}=viewport,clip=useId(),layers=useMemo(()=>geographyLayers(world,regions,view),[world,regions,view]);
 return <svg {...rest} ref={ref} {...handlers} width={world.width} height={world.height} viewBox={`${view.x} ${view.y} ${world.width/view.zoom} ${world.height/view.zoom}`} role="application" tabIndex={0} aria-label={`${label}. Arrow keys move, plus and minus zoom, 0 goes back to the start.`}
  className={`h-auto w-full select-none rounded-xl bg-surface focus-visible:outline-2 focus-visible:outline-focus-ring ${view.zoom>1&&!className?"cursor-grab active:cursor-grabbing":""} ${className}`} style={{touchAction:view.zoom>1?"none":"pan-y"}} data-zoom={view.zoom.toFixed(2)}>
  {layers.map(({region,place,box},index)=><g key={region.id} clipPath={index?`url(#${clip}-${region.id})`:undefined} aria-hidden="true">
   {index>0&&<><clipPath id={`${clip}-${region.id}`}><rect x={box.x+.3} y={box.y+.3} width={box.width-.6} height={box.height-.6}/></clipPath><rect x={box.x} y={box.y} width={box.width} height={box.height} fill="var(--bg-surface)"/></>}
   <g transform={`translate(${place[2]} ${place[3]}) scale(${place[0]} ${place[1]})`} fillRule="evenodd" stroke="var(--border-control)">
    <g fill="var(--md-sys-color-surface-high)">{region.paths.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
    <g fill="var(--bg-surface)">{region.lakes.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
    <g fill="none" stroke="var(--border-control)" strokeOpacity=".7">{region.rivers.map((d,i)=><path key={i} d={d} vectorEffect="non-scaling-stroke"/>)}</g>
   </g>
  </g>)}
  {children}
 </svg>;
}
