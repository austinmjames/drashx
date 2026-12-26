import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { pageFrame } from "@/app/components/page-frame";
import {Suspense} from "react";
import {Skeleton} from "@/app/components/skeleton";
import {PeoplePlacesSearch} from "./results";
import {researchCatalog} from "@/lib/research-entity-catalog";
export const metadata = noindexPublicMetadata("Biblical people and places · DrashX", "Explore biblical people, places and references in the public research catalog.", "/research/people-places");
async function Content(){
 const {sources}=researchCatalog();
 return <PeoplePlacesSearch sourceUrl={sources.step.url}/>;
}
export default function Page(){
 return <Suspense fallback={<main aria-busy="true" className={pageFrame()}><Skeleton className="h-10 w-56"/><Skeleton className="h-44 w-full"/></main>}><Content/></Suspense>;
}
