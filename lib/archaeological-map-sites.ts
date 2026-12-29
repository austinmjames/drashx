import reviewed from "../data/research/archaeological-sites.json";
import type {MapPlace} from "./research-maps";

/** Distinct, map-only IDs: not scripture entities or eligible project catalog IDs.
 * Evidence dates are not a comprehensive site lifetime. No synthetic verse links. */
export function archaeologicalMapPlaces():MapPlace[]{
 return reviewed.records.map(site=>({
  id:"archaeology:"+site.qid,
  name:site.name,description:"Archaeological site",aliases:[],
  referenceCount:0,associationCount:1,geographyId:null,geographySlug:null,supplemental:false,
  locations:[{modernId:site.qid,name:site.name,longitude:site.geometry.coordinates[0],latitude:site.geometry.coordinates[1],wikidataId:site.qid,score:null}],
  archaeology:{coordinateSource:site.coordinateSource,phases:site.phases}
 })).sort((a,b)=>a.name.localeCompare(b.name));
}
