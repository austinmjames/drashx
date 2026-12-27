import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {researchCatalog} from "@/lib/research-entity-catalog";
import {entityIdFromSlug} from "@/lib/research-entities";
import {mapPlaces,type MapRegion} from "@/lib/research-maps";
import {historicalEvents,narrativeSections} from "@/lib/research-timelines";
import {findCatalogBook} from "@/lib/scripture";
import {loadAccountShell} from "@/lib/account-shell";
import {readerBookName} from "@/lib/reader-names";
import mapLand from "@/data/research/map-land.json";
import mapWorld from "@/data/research/map-world.json";
import eventInventory from "@/data/research/event-inventory.json";
import jewishEvents from "@/data/research/jewish-events.json";
import moreJewishEvents from "@/data/research/jewish-events-2.json";
import christianEvents from "@/data/research/christian-events.json";
import islamicEvents from "@/data/research/islamic-events.json";
import latterDaySaintEvents from "@/data/research/latter-day-saint-events.json";
import churchHistoryEvents from "@/data/research/church-history-events.json";
import type {EventInventory} from "@/lib/event-inventory";
import {loadOpeningTradition} from "@/lib/timeline-religion-server";
import {inDateOrder,inventoryEvents,linkDates,type TimelineEvent} from "@/lib/timeline-search";
import {MapsTimelines} from "./workspace";
export const metadata = noindexPublicMetadata("Biblical maps and timelines · DrashX", "Explore biblical places and historical events with maps and timelines.", "/research/maps-timelines");
type Props={searchParams:Promise<{place?:string|string[];view?:string|string[]}>};
async function Content({searchParams}:Props){
 const [query,account]=await Promise.all([searchParams,loadAccountShell()]);
 const {entities}=researchCatalog();const places=mapPlaces(entities);
 const place=typeof query.place==="string"?entityIdFromSlug(query.place):null;
 const refs=(ids:readonly string[])=>ids.flatMap(id=>{const [code,ch,verse]=id.split("."),book=findCatalogBook(code);return !book?[]:[{id,href:`/read/${book.slug}/${ch}?v=${verse}&resume=0`,label:`${readerBookName(account.readerNaming,book.slug,book.title)} ${ch}:${verse}`}];});
 // Each new batch stays off until the owner has reviewed it (#695).
 const shown=[eventInventory,jewishEvents,moreJewishEvents,christianEvents,islamicEvents,latterDaySaintEvents,...(process.env.DRASHX_TIMELINE_DRAFTS_ENABLED==="1"?[churchHistoryEvents]:[])] as EventInventory[];
 const events=linkDates(inDateOrder<TimelineEvent&{refs:readonly string[];place:string|null}>([...historicalEvents.map(e=>({id:e.id,title:e.title,startYear:e.startYear,endYear:e.endYear,approximate:"approximate" in e&&e.approximate,traditional:false,tradition:null,period:e.period,description:e.description,placeName:null,place:e.place,sources:[{label:e.citation.attribution,url:e.citation.url}],refs:e.refs as readonly string[]})),
  ...shown.flatMap(inventoryEvents).map(e=>({...e,place:null}))]));
 const tradition=await loadOpeningTradition([...new Set(events.flatMap(e=>e.tradition??[]))]);
 return <MapsTimelines initialTradition={tradition} canSave={process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"} key={JSON.stringify([query.view==="timeline"?"timeline":"map",place,tradition])} world={mapWorld.world as MapRegion} regions={mapLand.regions as MapRegion[]} places={places} initialPlace={place&&places.some(p=>p.id===place)?place:null} initialView={query.view==="timeline"?"timeline":"map"} events={events.map(e=>({...e,refs:refs(e.refs)}))} narratives={narrativeSections.map(e=>({...e,refs:refs(e.refs)}))}/>;
}
export default function Page(props:Props){return <Suspense fallback={<main className={pageFrame("workspace")} aria-busy="true"><Skeleton className="h-11 w-56"/><Skeleton className="aspect-[5/4] w-full sm:aspect-[8/5] lg:aspect-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[30rem]"/></main>}><Content {...props}/></Suspense>;}
