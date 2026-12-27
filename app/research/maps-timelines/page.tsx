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
import {MapsTimelines} from "./workspace";
export const metadata = noindexPublicMetadata("Biblical maps and timelines · DrashX", "Explore biblical places and historical events with maps and timelines.", "/research/maps-timelines");
type Props={searchParams:Promise<{place?:string|string[];view?:string|string[]}>};
async function Content({searchParams}:Props){
 const [query,account]=await Promise.all([searchParams,loadAccountShell()]);
 const {entities}=researchCatalog();const places=mapPlaces(entities);
 const place=typeof query.place==="string"?entityIdFromSlug(query.place):null;
 const refs=(ids:readonly string[])=>ids.flatMap(id=>{const [code,ch,verse]=id.split("."),book=findCatalogBook(code);return !book?[]:[{id,href:`/read/${book.slug}/${ch}?v=${verse}&resume=0`,label:`${readerBookName(account.readerNaming,book.slug,book.title)} ${ch}:${verse}`}];});
 return <MapsTimelines canSave={process.env.DRASHX_PROJECT_MAPS_ENABLED==="1"} key={JSON.stringify([query.view==="timeline"?"timeline":"map",place])} world={mapWorld.world as MapRegion} regions={mapLand.regions as MapRegion[]} places={places} initialPlace={place&&places.some(p=>p.id===place)?place:null} initialView={query.view==="timeline"?"timeline":"map"} events={historicalEvents.map(e=>({...e,refs:refs(e.refs)}))} narratives={narrativeSections.map(e=>({...e,refs:refs(e.refs)}))}/>;
}
export default function Page(props:Props){return <Suspense fallback={<main className={pageFrame("workspace")} aria-busy="true"><Skeleton className="h-11 w-56"/><Skeleton className="aspect-[5/4] w-full sm:aspect-[8/5] lg:aspect-auto lg:h-[calc(100dvh-13rem)] lg:min-h-[30rem]"/></main>}><Content {...props}/></Suspense>;}
