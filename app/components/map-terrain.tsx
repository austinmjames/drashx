"use client";
import {useEffect,useId,useMemo,useState} from "react";
import type {WorldViewport} from "@/app/components/world-map";
import {placeMapNames,scaleBar,regionalTerrainBase,regionalTerrainInView,terrainBase,terrainBox,terrainInView,terrainSource,terrainTiles,type TerrainData,type TerrainName} from "@/lib/map-terrain";
import {viewHeight} from "@/lib/research-map-viewport";
import {mapPosition} from "@/lib/research-maps";

/** Measured hills, valleys, lakes and rivers under the pins. Nothing downloads until the view is close to the region. */
function useTerrainData(base:string,wanted:boolean){
 const [data,setData]=useState<TerrainData|null>(null);
 const load=wanted&&!data;
 useEffect(()=>{
  if(!load)return;
  const stop=new AbortController();
  fetch(`${base}/terrain.json`,{signal:stop.signal}).then(r=>r.ok?r.json():Promise.reject(new Error("Terrain unavailable"))).then(setData).catch(()=>{/* base map remains available; leaving/reopening coverage retries */});
  return ()=>stop.abort();
 },[base,load]);
 return wanted?data:null;
}
export function useMapTerrain(viewport:WorldViewport,on=true){
 const {world,view}=viewport,near=terrainInView(world,view),regionalNear=regionalTerrainInView(world,view);
 const data=useTerrainData(terrainBase,near&&on),regionalData=useTerrainData(regionalTerrainBase,regionalNear&&on);
 return {viewport,near,data,regionalData};
}
export type MapTerrain=ReturnType<typeof useMapTerrain>;

export function TerrainCredit({terrain,areas=true}:{terrain:MapTerrain;areas?:boolean}){
 return <>{terrain.data&&<> Hills and shorelines are modern, measured by <a className="text-md-primary underline" href={terrainSource.url} target="_blank" rel="noreferrer">{terrainSource.attribution}</a>. Rivers are approximate modern drainage traced from those heights, not ancient routes.</>}{terrain.regionalData&&<> Regional shaded relief: <a className="text-md-primary underline" href="https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/" target="_blank" rel="noreferrer">Natural Earth</a> (modern, generalized).</>}{areas&&" Physical names are modern; area names have no exact borders."}</>;
}

export function TerrainLayer({terrain}:{terrain:MapTerrain}){
 const {viewport,data,regionalData}=terrain,{world,view,unit}=viewport,id=useId(),box=terrainBox(world);
 const rivers=useMemo(()=>data?.rivers.map(river=>({name:river.name,d:river.lines.map(line=>"M"+line.map(([longitude,latitude])=>mapPosition(world,{longitude,latitude})!.map(n=>n.toFixed(4)).join(",")).join("L")).join("")}))??[],[data,world]);
 const regional=regionalData&&<g aria-hidden="true" data-regional-terrain="" className="dx-map-regional-terrain">{terrainTiles(world,regionalData,view,unit,true).map(({key,x,y,width,height})=><image key={key} href={`${regionalTerrainBase}/${key}.webp`} x={x} y={y} width={width*1.002} height={height*1.002} preserveAspectRatio="none"/>)}</g>;
 if(!data)return regional;
 const edge=box.width*.06,wide=Math.min(2.5,1+view.zoom/160);
 return <>{regional}<g aria-hidden="true" data-terrain="">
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
 </g></>;
}

/** Names and the distance bar, drawn at screen size. `places` are named under their markers, most important first. */
export function TerrainLabels({terrain,markers,kinds,places=[]}:{terrain:MapTerrain;markers:readonly (readonly [number,number])[];kinds?:readonly TerrainName["kind"][];places?:readonly {name:string;xy:readonly [number,number]}[]}){
 const {viewport}=terrain,{world,view,unit,screenWidth}=viewport,bar=scaleBar(world,view,unit,screenWidth),height=viewHeight(view,world.height)/unit;
 const halo={paintOrder:"stroke",stroke:"var(--bg-surface)",strokeWidth:3,strokeOpacity:.85,strokeLinejoin:"round"} as const;
 return <g aria-hidden="true" transform={`translate(${view.x} ${view.y}) scale(${unit})`} fontSize="12" className="pointer-events-none">
  {placeMapNames(world,view,unit,markers,places,kinds).map(({name,x,y,kind})=><g key={`${name} ${x} ${y}`} transform={`translate(${x} ${y})`} {...{[kind==="place"?"data-place-name":"data-terrain-name"]:name}} data-physical-kind={kind}>
   {kind==="peak"&&<path d="M0,-5L5,4H-5Z" fill="var(--text-primary)" {...halo} strokeWidth={2}/>}
   <text y={kind==="peak"?18:4} textAnchor="middle" fill={kind==="peak"||kind==="place"?"var(--text-primary)":"var(--text-secondary)"} fontWeight={kind==="area"||kind==="range"?600:500} fontStyle={kind==="water"?"italic":undefined} {...halo}>{name}</text>
  </g>)}
  {bar&&<g transform={`translate(12 ${height-12})`} data-map-scale={bar.km}><path d={`M0,-5V0H${bar.pixels}V-5`} fill="none" stroke="var(--bg-surface)" strokeWidth="4"/><path d={`M0,-5V0H${bar.pixels}V-5`} fill="none" stroke="var(--text-primary)" strokeWidth="1.5"/><text x={bar.pixels/2} y="-7" textAnchor="middle" fill="var(--text-primary)" {...halo}>{bar.km} km</text></g>}
 </g>;
}
