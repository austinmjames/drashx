import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {researchCatalog} from "@/lib/research-entity-catalog";
import {entityIdFromSlug} from "@/lib/research-entities";
import {mapPlaces,type MapRegion} from "@/lib/research-maps";
import {archaeologicalMapPlaces} from "@/lib/archaeological-map-sites";
import {loadAccountShell} from "@/lib/account-shell";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import {loadOpeningTradition} from "@/lib/timeline-religion-server";
import {openingMap} from "@/lib/research-map-catalog";
import {timelineList} from "@/lib/timeline-server";
import {MapsTimelines} from "./workspace";
type Props={searchParams:Promise<{place?:string|string[];view?:string|string[]}>;resource?:"map"|"timeline"};
async function Content({searchParams,resource}:Props){
 const [query,account]=await Promise.all([searchParams,loadAccountShell()]);
 await countFeatureUse(resource==="timeline"||!resource&&query.view==="timeline"?"timeline":"maps");
 const place=typeof query.place==="string"?entityIdFromSlug(query.place):null;
 // The Maps page opens on its first places; the rest follow in the background.
 if(resource==="map"){
  const {world,places:first,count}=openingMap(place);
  return <MapsTimelines resource="map" initialTradition="" canSave={process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"} key={JSON.stringify(["map",place])} world={world} regions={[]} places={first} placeCount={count} initialPlace={first.some(p=>p.id===place)?place:null} initialView="map" events={[]} naming={account.readerNaming}/>;
 }
 const events=timelineList();
 const tradition=await loadOpeningTradition([...new Set(events.flatMap(e=>e.tradition??[]))]);
 const {entities}=researchCatalog();const places=[...mapPlaces(entities),...(resource==="timeline"?[]:archaeologicalMapPlaces())];
 const view=resource??(query.view==="timeline"?"timeline":"map");
 return <MapsTimelines resource={resource} initialTradition={tradition} canAddEvents={process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1"} canSave={process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"} key={JSON.stringify([view,place,tradition])} world={resource==="timeline"?null:mapWorld.world as MapRegion} regions={resource==="timeline"?[]:mapLand.regions as MapRegion[]} places={resource==="timeline"?[]:places} mapPlaceIds={resource==="timeline"?places.flatMap(p=>p.locations.length&&events.some(e=>e.place===p.id)?[p.id]:[]):undefined} initialPlace={resource!=="timeline"&&place&&places.some(p=>p.id===place)?place:null} initialView={view} events={events} naming={account.readerNaming}/>;
}
export function ResearchWorkspacePage(props:Props){return <Suspense fallback={<main className={pageFrame("workspace")} aria-busy="true"><Skeleton className="h-11 w-56"/><Skeleton className="aspect-[5/4] w-full sm:aspect-[8/5] lg:aspect-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[30rem]"/></main>}><Content {...props}/></Suspense>;}
