import { pageFrame } from "@/app/components/page-frame";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {researchCatalog} from "@/lib/research-entity-catalog";
import {entityIdFromSlug} from "@/lib/research-entities";
import {mapPlaces,type MapRegion} from "@/lib/research-maps";
import {archaeologicalMapPlaces} from "@/lib/archaeological-map-sites";
import {historicalEvents} from "@/lib/research-timelines";
import {findCatalogBook} from "@/lib/scripture";
import {loadAccountShell} from "@/lib/account-shell";
import {readerBookName} from "@/lib/reader-names";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import {shownInventories} from "@/lib/research-events-server";
import {loadOpeningTradition} from "@/lib/timeline-religion-server";
import {inDateOrder,inventoryEvents,linkDates,type TimelineEvent} from "@/lib/timeline-search";
import facetData from "@/data/research/timeline-facets.json";
import {timelineFacets} from "@/lib/timeline-facets";
import {MapsTimelines} from "./workspace";
type Props={searchParams:Promise<{place?:string|string[];view?:string|string[]}>;resource?:"map"|"timeline"};
async function Content({searchParams,resource}:Props){
 const [query,account]=await Promise.all([searchParams,loadAccountShell()]);
 const {entities}=researchCatalog();const places=[...mapPlaces(entities),...(resource==="timeline"?[]:archaeologicalMapPlaces())];
 const place=typeof query.place==="string"?entityIdFromSlug(query.place):null;
 const refs=(ids:readonly string[])=>ids.flatMap(id=>{const [code,ch,verse]=id.split("."),book=findCatalogBook(code);return !book?[]:[{id,href:`/read/${book.slug}/${ch}?v=${verse}&resume=0`,label:`${readerBookName(account.readerNaming,book.slug,book.title)} ${ch}:${verse}`}];});
 const events=resource==="map"?[]:linkDates(inDateOrder<TimelineEvent&{refs:readonly string[];place:string|null}>([...historicalEvents.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:"approximate" in e&&e.approximate,traditional:false,tradition:null,period:e.period,description:e.description,placeName:null,place:e.place,sources:[{label:`${e.citation.attribution}, ${e.citation.title}`,url:e.citation.url,license:e.citation.license}],refs:e.refs as readonly string[]})),
  ...shownInventories().flatMap(inventoryEvents).map(e=>({...e,place:null}))]));
 const tradition=resource==="map"?"":await loadOpeningTradition([...new Set(events.flatMap(e=>e.tradition??[]))]);
 const view=resource??(query.view==="timeline"?"timeline":"map");
 return <MapsTimelines resource={resource} initialTradition={tradition} canAddEvents={process.env.DRASHX_PROJECT_TIMELINES_ENABLED==="1"} canSave={process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"} key={JSON.stringify([view,place,tradition])} world={resource==="timeline"?null:mapWorld.world as MapRegion} regions={resource==="timeline"?[]:mapLand.regions as MapRegion[]} places={resource==="timeline"?[]:places} mapPlaceIds={resource==="timeline"?places.filter(p=>p.locations.length).map(p=>p.id):undefined} initialPlace={resource!=="timeline"&&place&&places.some(p=>p.id===place)?place:null} initialView={view} events={events.map(e=>({...e,...timelineFacets(e,facetData),refs:refs(e.refs)}))}/>;
}
export function ResearchWorkspacePage(props:Props){return <Suspense fallback={<main className={pageFrame("workspace")} aria-busy="true"><Skeleton className="h-11 w-56"/><Skeleton className="aspect-[5/4] w-full sm:aspect-[8/5] lg:aspect-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[30rem]"/></main>}><Content {...props}/></Suspense>;}
