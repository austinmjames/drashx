// Measured ground for the atlas (#716): which pictures a view needs, how far it may zoom, and the names on it.
// Pictures, lakes and rivers are built by scripts/build-map-terrain.py from public-domain SRTM heights.
import {viewHeight,worldZoomMax,type MapViewport} from "./research-map-viewport";
import {mapPosition,type MapRegion} from "./research-maps";
import physicalNames from "../data/research/map-physical-names.json";

export const terrainBase="/maps/terrain/v1";
export const regionalTerrainBase="/maps/terrain/regional-v1";
export const regionalTerrainBounds=[-15,5,90,60] as const;
export const regionalTerrainZoomMin=3;
export const terrainSource={title:"SRTM 1 arc-second elevation",attribution:"NASA and USGS",license:"Public domain",url:"https://doi.org/10.5066/F7PR7TFT",delivery:"https://registry.opendata.aws/terrain-tiles/"};
export type TerrainLevel={width:number;height:number;tiles:string[]};
export type TerrainData={bounds:number[];tile:number;levels:Record<string,TerrainLevel>;rivers:{name:string;lines:[number,number][][]}[]};
export const terrainBounds=[34,29,37,34] as const;
/** Terrain is drawn from here on; farther out the region is too small to read. */
export const terrainZoomMin=14;
/** Two arc-second pictures stay clear to about this zoom: a frame some 30 km across. */
export const terrainZoomMax=1200;

type Box={x:number;y:number;width:number;height:number};
export function terrainBox(world:MapRegion,bounds:readonly number[]=terrainBounds):Box{
 const [west,south,east,north]=bounds,a=mapPosition(world,{longitude:west,latitude:north})!,b=mapPosition(world,{longitude:east,latitude:south})!;
 return {x:a[0],y:a[1],width:b[0]-a[0],height:b[1]-a[1]};
}
const meets=(box:Box,v:MapViewport,world:MapRegion)=>box.x<v.x+world.width/v.zoom&&box.y<v.y+viewHeight(v,world.height)&&box.x+box.width>v.x&&box.y+box.height>v.y;
export const terrainInView=(world:MapRegion,v:MapViewport)=>v.zoom>=terrainZoomMin&&meets(terrainBox(world),v,world);
export const regionalTerrainInView=(world:MapRegion,v:MapViewport)=>v.zoom>=regionalTerrainZoomMin&&meets(terrainBox(world,regionalTerrainBounds),v,world);
/** The farthest a view may zoom at a point: only as far as there is measured detail to show. Never less than it already is. */
export function zoomLimitAt(world:MapRegion,v:MapViewport,[x,y]:readonly [number,number]){
 const box=terrainBox(world),inside=x>=box.x&&y>=box.y&&x<=box.x+box.width&&y<=box.y+box.height;
 return inside?terrainZoomMax:Math.max(worldZoomMax,v.zoom);
}
/** Pictures for a view, coarse first, so there is something to see while the sharp ones load. `unit` is map units per screen pixel. */
export function terrainTiles(world:MapRegion,data:TerrainData,v:MapViewport,unit:number,regional=false):(Box&{key:string})[]{
 const box=terrainBox(world,data.bounds),wanted=box.width/unit,order=Object.entries(data.levels).map(([id,level])=>({id,...level})).sort((a,b)=>a.width-b.width);
 const sharp=order.find(l=>l.width>=wanted*.8)??order.at(-1)!,used=regional?[v.zoom<14?order[0]:order.at(-1)!]:sharp===order[0]?[sharp]:[order[0],sharp];
 return used.flatMap(level=>{
  const scale=box.width/level.width,down=box.height/level.height;
  return level.tiles.flatMap(name=>{
   const [column,row]=name.split("-").map(Number),x=column*data.tile,y=row*data.tile;
   const tile={key:`${level.id}/${name}`,x:box.x+x*scale,y:box.y+y*down,width:Math.min(data.tile,level.width-x)*scale,height:Math.min(data.tile,level.height-y)*down};
   return meets(tile,v,world)?[tile]:[];
  });
 });
}

export type ScaleBar={km:number;pixels:number};
/** A round distance about a quarter of the map wide, at the latitude in the middle of the view. */
export function scaleBar(world:MapRegion,v:MapViewport,unit:number,screenWidth:number):ScaleBar|null{
 if(v.zoom<3)return null;
 const [west,south,east,north]=world.bounds,latitude=north-(v.y+viewHeight(v,world.height)/2)/world.height*(north-south);
 const km=unit/world.width*(east-west)*111.32*Math.cos(latitude*Math.PI/180);if(!(km>0))return null;
 const room=km*Math.min(140,screenWidth*.28),power=10**Math.floor(Math.log10(room)),round=[5,2,1].find(n=>n*power<=room)!*power;
 return {km:round,pixels:round/km};
}

export type TerrainName={name:string;at:[number,number];kind:"area"|"peak"|"water";range?:boolean;from:number;to?:number};
/** Areas and waters sit where their name is read, not at a surveyed point; an area has no edge here. Peaks carry a sourced coordinate:
 * W = Wikidata (CC0, as in the place list), N = Natural Earth elevation points (public domain). */
export const terrainNames:TerrainName[]=[
 {name:"Galilee",at:[35.33,32.87],kind:"area",from:26,to:260},
 {name:"Samaria",at:[35.2,32.27],kind:"area",from:26,to:200},
 {name:"Judean Mountains",range:true,at:[35.06,31.62],kind:"area",from:40,to:300},
 {name:"Judean Desert",at:[35.31,31.55],kind:"area",from:120,to:600},
 {name:"Shephelah",at:[34.87,31.62],kind:"area",from:70,to:400},
 {name:"Coastal Plain",at:[34.78,31.95],kind:"area",from:40,to:300},
 {name:"Sharon",at:[34.9,32.35],kind:"area",from:90,to:400},
 {name:"Jezreel Valley",range:true,at:[35.27,32.6],kind:"area",from:70,to:500},
 {name:"Jordan Valley",range:true,at:[35.55,32.25],kind:"area",from:40,to:500},
 {name:"Negev",at:[34.75,30.85],kind:"area",from:14,to:200},
 {name:"Arabah",range:true,at:[35.2,30.45],kind:"area",from:26,to:300},
 {name:"Gilead",at:[35.8,32.3],kind:"area",from:26,to:250},
 {name:"Moab",at:[35.78,31.3],kind:"area",from:26,to:250},
 {name:"Edom",at:[35.6,30.5],kind:"area",from:26,to:250},
 {name:"Bashan",at:[36.1,32.85],kind:"area",from:26,to:250},
 {name:"Sea of Galilee",at:[35.59,32.82],kind:"water",from:26},
 {name:"Dead Sea",at:[35.485,31.55],kind:"water",from:14},
 {name:"Mediterranean Sea",at:[34.2,32.5],kind:"water",from:14,to:200},
 {name:"Mount Hermon",at:[35.85,33.4],kind:"peak",from:26},// W Q215471
 {name:"Mount Tabor",at:[35.393,32.686],kind:"peak",from:60},// W Q193785
 {name:"Mount Meron",at:[35.41,33],kind:"peak",from:120},// N
 {name:"Mount Ebal",at:[35.273,32.234],kind:"peak",from:120},// W Q1975866
 {name:"Mount Gerizim",at:[35.273,32.199],kind:"peak",from:120},// W Q1288751
 {name:"Mount of Olives",at:[35.246,31.778],kind:"peak",from:250},// W Q205976
 {name:"Pisgah",at:[35.726,31.768],kind:"peak",from:120},// W Q680161
];
export type PlacedName={name:string;kind:TerrainName["kind"]|"place"|"range";x:number;y:number};
const everyKind:readonly TerrainName["kind"][]=["area","peak","water"];
type PhysicalName={name:string;kind:"water"|"peak"|"range";from:number;to?:number;rank:number;anchors:number[][]};
const regionalNames=physicalNames.entries as PhysicalName[];
/** Names with clear room, in screen pixels: never over a marker, an edge or each other. Marked places come first, then waters and peaks, then areas, which can be read anywhere inside them. */
export function placeMapNames(world:MapRegion,v:MapViewport,unit:number,markers:readonly (readonly [number,number])[],places:readonly {name:string;xy:readonly [number,number]}[]=[],kinds:readonly TerrainName["kind"][]=everyKind):PlacedName[]{
 const width=world.width/v.zoom/unit,height=viewHeight(v,world.height)/unit,screen=([x,y]:readonly [number,number])=>[(x-v.x)/unit,(y-v.y)/unit] as const;
 const taken=markers.map(m=>{const [x,y]=screen(m);return {x:x-14,y:y-14,width:28,height:28};});
 taken.push({x:width-46,y:0,width:46,height:132});
 const place=(name:string,kind:PlacedName["kind"],at:readonly [number,number]):PlacedName[]=>{
  // A place is named just under its marker.
  const [x,top]=screen(at),y=kind==="place"?top+23:top,w=name.length*7.2+8,box={x:x-w/2,y:y-(kind==="peak"?6:9),width:w,height:kind==="peak"?28:18};
  if(box.x<4||box.y<44||box.x+w>width-4||box.y+box.height>height-30||taken.some(o=>o.x<box.x+box.width&&box.x<o.x+o.width&&o.y<box.y+box.height&&box.y<o.y+o.height))return [];
  taken.push(box);return [{name,kind,x,y}];
 };
 const marked=places.flatMap(item=>place(item.name,"place",item.xy));
 const first=(item:TerrainName)=>item.kind==="area"?1:0;
 const local=[...terrainNames].sort((a,b)=>first(a)-first(b)).flatMap(item=>
  !kinds.includes(item.range?"peak":item.kind)||v.zoom<item.from||(item.to&&v.zoom>item.to)?[]:place(item.name,item.range?"range":item.kind,mapPosition(world,{longitude:item.at[0],latitude:item.at[1]})!));
 // Retain the selected-place priority, then local detail, and place each
 // sourced region/water only once. Range labels share the Mountains toggle,
 // not the separate historic/geographical Regions toggle.
 const selectedNames=new Set(local.map(n=>n.name.toLowerCase()));
 for(const item of regionalNames){
  if(!kinds.includes(item.kind==="range"?"peak":item.kind)||v.zoom<item.from||(item.to&&v.zoom>item.to)||selectedNames.has(item.name.toLowerCase()))continue;
  const candidates=item.anchors.flatMap(([longitude,latitude])=>{const xy=mapPosition(world,{longitude,latitude});return xy?[xy]:[];})
   .filter(xy=>{const [x,y]=screen(xy);return x>=0&&x<=width&&y>=0&&y<=height;})
   .sort((a,b)=>{const [ax,ay]=screen(a),[bx,by]=screen(b);return Math.hypot(ax-width/2,ay-height/2)-Math.hypot(bx-width/2,by-height/2);});
  for(const xy of candidates){const found=place(item.name,item.kind,xy);if(found.length){local.push(...found);selectedNames.add(item.name.toLowerCase());break;}}
 }
 return [...marked,...local];
}
