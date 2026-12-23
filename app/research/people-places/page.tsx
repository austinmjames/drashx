import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {PeoplePlacesSearch} from "./results";
import {researchCatalog} from "@/lib/research-entity-catalog";
export const metadata={title:"Biblical people and places · DrashX",robots:{index:false,follow:false}};
async function Content(){
 const {stats,sources}=researchCatalog();
 return <PeoplePlacesSearch people={stats.people} places={stats.places} sourceUrl={sources.step.url}/>;
}
export default function Page(){
 return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-4xl gap-4 p-4"><Skeleton className="h-10 w-56"/><Skeleton className="h-44 w-full"/></main>}><Content/></Suspense>;
}
