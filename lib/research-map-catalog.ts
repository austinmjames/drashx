import "server-only";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import {archaeologicalMapPlaces} from "./archaeological-map-sites";
import {researchCatalog} from "./research-entity-catalog";
import {filterMapPlaces,mapPageSize,mapPlaces,type MapCatalog,type MapRegion} from "./research-maps";

const world=mapWorld.world as MapRegion;
/** Every place on the public map, and the closer coastlines used when it is enlarged. */
export const mapCatalog=():MapCatalog=>({places:[...mapPlaces(researchCatalog().entities),...archaeologicalMapPlaces()],regions:mapLand.regions as MapRegion[]});
/** What the Maps page needs to open: its first page of places, and the asked-for place. The rest follows. */
export function openingMap(asked:string|null){
 const {places}=mapCatalog(),shown=filterMapPlaces(places,world,""),first=new Set(shown.slice(0,mapPageSize));
 return {world,places:places.filter(place=>first.has(place)||place.id===asked),count:shown.length};
}
