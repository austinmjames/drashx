"use client";
import {useEffect,useId,useMemo,useState} from "react";
import {Mountain} from "lucide-react";
import type {WorldViewport} from "@/app/components/world-map";
import {placeTerrainNames,scaleBar,terrainBase,terrainBox,terrainInView,terrainSource,terrainTiles,type TerrainData} from "@/lib/map-terrain";
import {viewHeight} from "@/lib/research-map-viewport";
import {mapPosition} from "@/lib/research-maps";

/** Measured hills, valleys, lakes and rivers under the pins. Nothing downloads until the view is close to the region. */
export function useMapTerrain(viewport:WorldViewport){
 const {world,view}=viewport,[on,setOn]=useState(true),[data,setData]=useState<TerrainData|null>(null),[failed,setFailed]=useState(false);
 const near=terrainInView(world,view),wanted=near&&on&&!data&&!failed;
 useEffect(()=>{
  if(!wanted)return;
  const stop=new AbortController();
  fetch(`${terrainBase}/terrain.json`,{signal:stop.signal}).then(r=>r.ok?r.json():Promise.reject(new Error("Terrain unavailable"))).then(setData).catch(()=>{if(!stop.signal.aborted)setFailed(true);});
  return ()=>stop.abort();
 },[wanted]);
 return {viewport,near:near&&!failed,on,toggle:()=>setOn(value=>!value),data:near&&on?data:null};
}
export type MapTerrain=ReturnType<typeof useMapTerrain>;

export function TerrainToggle({terrain}:{terrain:MapTerrain}){
 return terrain.near&&<button type="button" aria-label="Terrain" title="Terrain" aria-pressed={terrain.on} onClick={terrain.toggle} className="group grid size-11 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-focus-ring">
  <span className="grid size-8 place-items-center rounded-full bg-surface text-fg-secondary group-hover:bg-md-surface-high group-aria-pressed:bg-inverted group-aria-pressed:text-fg-inverted"><Mountain className="size-4" strokeWidth={1.5} aria-hidden="true"/></span>
 </button>;
}

export function TerrainCredit({terrain}:{terrain:MapTerrain}){
 return terrain.data&&<> Hills and shorelines are modern, measured by <a className="text-md-primary underline" href={terrainSource.url} target="_blank" rel="noreferrer">{terrainSource.attribution}</a>. Rivers are approximate modern drainage traced from those heights, not ancient routes. Area names have no exact borders.</>;
}

export function TerrainLayer({terrain}:{terrain:MapTerrain}){
 const {viewport,data}=terrain,{world,view,unit}=viewport,id=useId(),box=terrainBox(world);
 const rivers=useMemo(()=>data?.rivers.map(river=>({name:river.name,d:river.lines.map(line=>"M"+line.map(([longitude,latitude])=>mapPosition(world,{longitude,latitude})!.map(n=>n.toFixed(4)).join(",")).join("L")).join("")}))??[],[data,world]);
 if(!data)return null;
 const edge=box.width*.06,wide=Math.min(2.5,1+view.zoom/160);
 return <g aria-hidden="true" data-terrain="">
  <defs>
   {[["n",0,1,0,0],["s",0,0,0,1],["w",1,0,0,0],["e",0,0,1,0]].map(([side,x1,y1,x2,y2])=><linearGradient key={side} id={`${id}-${side}`} x1={x1} y1={y1} x2={x2} y2={y2}><stop offset="0" stopColor="black" stopOpacity="0"/><stop offset="1" stopColor="black"/></linearGradient>)}
   <mask id={`${id}-fade`} maskUnits="userSpaceOnUse" x={box.x} y={box.y} width={box.width} height={box.height}>
    <rect {...box} fill="white"/>
    <rect x={box.x} y={box.y} width={box.width} height={edge} fill={`url(#${id}-n)`}/><rect x={box.x} y={box.y+box.height-edge} width={box.width} height={edge} fill={`url(#${id}-s)`}/>
    <rect x={box.x} y={box.y} width={edge} height={box.height} fill={`url(#${id}-w)`}/><rect x={box.x+box.width-edge} y={box.y} width={edge} height={box.height} fill={`url(#${id}-e)`}/>
   </mask>
  </defs>
  <g mask={`url(#${id}-fade)`}>
   <rect {...box} fill="var(--map-water)"/>
   <g className="dx-map-terrain">{terrainTiles(world,data,view,unit).map(({key,x,y,width,height})=><image key={key} href={`${terrainBase}/${key}.webp`} x={x} y={y} width={width*1.002} height={height*1.002} preserveAspectRatio="none"/>)}</g>
   <g fill="none" strokeLinejoin="round" strokeLinecap="round">{rivers.map(river=><path key={river.name} d={river.d} vectorEffect="non-scaling-stroke" stroke="var(--map-water-line)" strokeWidth={wide}/>)}</g>
  </g>
 </g>;
}

/** Physical names and the distance bar, drawn at screen size. */
export function TerrainLabels({terrain,markers}:{terrain:MapTerrain;markers:readonly (readonly [number,number])[]}){
 const {viewport,data}=terrain,{world,view,unit,screenWidth}=viewport,bar=scaleBar(world,view,unit,screenWidth),height=viewHeight(view,world.height)/unit;
 const halo={paintOrder:"stroke",stroke:"var(--bg-surface)",strokeWidth:3,strokeOpacity:.85,strokeLinejoin:"round"} as const;
 return <g aria-hidden="true" transform={`translate(${view.x} ${view.y}) scale(${unit})`} fontSize="12" className="pointer-events-none">
  {data&&placeTerrainNames(world,view,unit,markers).map(({name,x,y,kind})=><g key={name} transform={`translate(${x} ${y})`} data-terrain-name={name}>
   {kind==="peak"&&<path d="M0,-5L5,4H-5Z" fill="var(--text-primary)" {...halo} strokeWidth={2}/>}
   <text y={kind==="peak"?18:4} textAnchor="middle" fill={kind==="peak"?"var(--text-primary)":"var(--text-secondary)"} fontWeight={kind==="area"?600:500} fontStyle={kind==="water"?"italic":undefined} {...halo}>{name}</text>
  </g>)}
  {bar&&<g transform={`translate(12 ${height-12})`} data-map-scale={bar.km}><path d={`M0,-5V0H${bar.pixels}V-5`} fill="none" stroke="var(--bg-surface)" strokeWidth="4"/><path d={`M0,-5V0H${bar.pixels}V-5`} fill="none" stroke="var(--text-primary)" strokeWidth="1.5"/><text x={bar.pixels/2} y="-7" textAnchor="middle" fill="var(--text-primary)" {...halo}>{bar.km} km</text></g>}
 </g>;
}
