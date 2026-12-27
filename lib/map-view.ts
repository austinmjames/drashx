// How a reader last left the research map (#724): what it shows and where it was. Kept in this browser only.
export const mapLayers=[["terrain","Terrain"],["place","Place names"],["area","Regions"],["peak","Mountains"],["water","Water names"]] as const;
export type MapLayer=(typeof mapLayers)[number][0];
/** `at` is the middle of the view and its zoom. Without it the map opens on the whole world. */
export type MapView={off:MapLayer[];panel:boolean;at:{zoom:number;x:number;y:number}|null};
export const mapViewKey="drashx:map-view",mapViewStart:MapView={off:[],panel:true,at:null};
export function parseMapView(raw:string|null):MapView{
 let saved:unknown;try{saved=JSON.parse(raw??"null");}catch{return mapViewStart;}
 if(!saved||typeof saved!=="object")return mapViewStart;
 const {off,panel,at}=saved as Record<string,unknown>,spot=at&&typeof at==="object"?at as Record<string,unknown>:null;
 return {off:Array.isArray(off)?mapLayers.flatMap(([key])=>off.includes(key)?[key]:[]):[],panel:panel!==false,
  at:spot&&[spot.zoom,spot.x,spot.y].every(n=>Number.isFinite(n))&&Number(spot.zoom)>1?{zoom:Number(spot.zoom),x:Number(spot.x),y:Number(spot.y)}:null};
}
