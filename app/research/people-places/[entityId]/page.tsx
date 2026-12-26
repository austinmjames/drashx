import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { pageTitleClass } from "@/app/components/page-header";
import {actionButtonClass} from "@/app/components/action-button";
import {Suspense} from "react";
import {researchNameLabel,researchReferenceLabel} from "@/lib/research-display";
import Link from "next/link";
import {notFound} from "next/navigation";
import {connection} from "next/server";
import {ChevronLeft,ChevronRight,MapPin,UserRound,ExternalLink} from "lucide-react";
import {Skeleton} from "@/app/components/skeleton";
import {readResearchEntity,researchCatalog} from "@/lib/research-entity-catalog";
import {additionalJerusalemPoint,jerusalemCoordinateSource} from "@/lib/research-maps";
import {entityHref,entityIdFromSlug} from "@/lib/research-entities";
import {findCatalogBook} from "@/lib/scripture";
import {readerBookName} from "@/lib/reader-names";
import {loadAccountShell} from "@/lib/account-shell";
const size=24,nav=actionButtonClass("tonal");

type Props={params:Promise<{entityId:string}>;searchParams:Promise<{page?:string|string[]}>};
export async function generateMetadata({params}:Props){
 const entity=readResearchEntity(entityIdFromSlug((await params).entityId));
 if(!entity)return unavailablePublicMetadata("Biblical entity unavailable · DrashX");
 const name=researchNameLabel(entity.name);
 return noindexPublicMetadata(name+" · DrashX", "Explore public biblical references for "+name+".",entityHref(entity.id));
}
async function Content({params,searchParams}:Props){
 await connection();
 const [{entityId},query,account]=await Promise.all([params,searchParams,loadAccountShell()]);
 const entity=readResearchEntity(entityIdFromSlug(entityId));if(!entity)notFound();
 const page=query.page===undefined?1:typeof query.page==="string"&&/^[1-9][0-9]{0,3}$/.test(query.page)?Number(query.page):0;
 if(page<1||page>Math.max(1,Math.ceil(entity.references.length/size)))notFound();
 const {sources}=researchCatalog(),Icon=entity.kind==="person"?UserRound:MapPin;
 const path=entityHref(entity.id),geo=entity.geography,extra=additionalJerusalemPoint(entity);
 const refs=entity.references.slice((page-1)*size,page*size);
 return <main className="mx-auto flex min-w-0 w-full max-w-4xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
  <Link href="/research/people-places" className="flex min-h-11 w-fit items-center gap-2 text-sm font-medium text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"><ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180"/>People and places</Link>
  <header className="grid gap-2"><div className="flex min-w-0 items-center gap-3"><Icon className="size-6 shrink-0 text-fg-secondary" aria-hidden="true"/><h1 dir="auto" className={pageTitleClass}>{researchNameLabel(entity.name)}</h1></div><p className="text-sm text-fg-secondary">{entity.description||entity.region||entity.sourceType||(entity.kind==="place"?"Biblical place":"Biblical person/group")}</p></header>
  <section className="grid gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Source names">
   {entity.aliases.length>0&&<div><h2 className="text-sm font-medium">Recorded names and variants</h2><p className="mt-1 text-sm [overflow-wrap:anywhere]">{entity.aliases.filter(alias=>alias!=="[ ]").map((alias,index)=><span key={alias+index}>{index>0?" · ":""}<bdi>{researchNameLabel(alias)}</bdi></span>)}</p></div>}
   {entity.forms.length>0&&<div><h2 className="text-sm font-medium">Original-language forms</h2><ul className="mt-1 flex flex-wrap gap-2">{entity.forms.map(form=><li key={form.lang+form.text} lang={form.lang} dir={form.lang==="he"?"rtl":"ltr"} className={"rounded-lg bg-surface px-2 py-1 text-lg [overflow-wrap:anywhere] "+(form.lang==="he"?"font-hebrew":"font-greek")}>{form.text}</li>)}</ul></div>}
   <details className="text-xs text-fg-secondary"><summary className="min-h-11 cursor-pointer py-3 font-medium">Source identity</summary><bdi>{entity.sourceKey}</bdi></details>
  </section>
  {entity.kind==="place"&&<section className="grid gap-2 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label="Possible modern locations">
   <h2 className="font-medium">Possible modern locations</h2>
   {geo?<><p className="text-sm text-fg-secondary">{researchNameLabel(geo.name)} · {geo.identificationCount} modern {geo.identificationCount===1?"association":"associations"} in OpenBible. Ancient locations can be uncertain.</p>
   {geo.locations.length?<ul className="divide-y divide-border-subtle">{geo.locations.map(location=><li key={location.modernId} className="grid gap-1 py-2"><span className="font-medium">{researchNameLabel(location.name)}</span><span className="text-sm text-fg-secondary">{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)} · Approximate modern point</span><a className="text-xs text-md-primary underline" href={"https://www.wikidata.org/wiki/"+location.wikidataId} target="_blank" rel="noreferrer">Coordinate source</a></li>)}</ul>:<p className="text-sm text-fg-secondary">{extra?<>Supplemental modern point: {extra.name} · {extra.latitude.toFixed(5)}, {extra.longitude.toFixed(5)}. <a className="text-md-primary underline" href={jerusalemCoordinateSource} target="_blank" rel="noreferrer">Coordinate source (CC0)</a>.</>:"No eligible point coordinates are included in this catalog."}</p>}
   <a href={"https://www.openbible.info/geo/ancient/"+geo.id+"/"+geo.slug} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-md-primary underline">OpenBible location evidence <ExternalLink className="size-4" aria-hidden="true"/></a></>:<p className="text-sm text-fg-secondary">No unambiguous licensed geography crosswalk is included for this entry.</p>}
  {(geo?.locations.length||extra)&&<Link href={"/research/maps-timelines?place="+entity.id.replace(":","-")} className={nav+" w-fit"}><MapPin className="size-4" aria-hidden="true"/>View on map</Link>}
  </section>}
  <section className="grid gap-2" aria-label="Verse references"><h2 className="font-medium">Verse references ({entity.references.length.toLocaleString()})</h2>
   <p className="text-sm text-fg-secondary">Source references are mapped to the existing canonical anchors, not inferred from name matching.</p>
   {!refs.length?<p className="rounded-xl bg-md-surface-container p-3 text-sm">No verified canonical anchor is available for this entry.</p>:<ul className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container p-1">{refs.map(([source,osis])=>{
    const [code,chapter,verse]=osis.split("."),book=findCatalogBook(code);if(!book)return null;
    return <li key={osis}><Link prefetch={false} href={`/read/${book.slug}/${chapter}?v=${verse}&resume=0`} className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl px-3 py-2 hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring"><span className="min-w-0"><span className="font-medium text-fg-primary">{readerBookName(account.readerNaming,book.slug,book.title)} {chapter}:{verse}</span><span className="ms-2 text-xs text-fg-secondary">Source: <span title={source}>{researchReferenceLabel(source)}</span></span></span><ChevronRight className="size-4 shrink-0 rtl:rotate-180" aria-hidden="true"/></Link></li>;
   })}</ul>}
   {entity.references.length>size&&<nav aria-label="Verse reference pages" className="flex flex-wrap items-center justify-between gap-2">{page>1?<Link href={path+"?page="+(page-1)} className={nav}><ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true"/>Previous</Link>:<span/>}<span className="text-sm text-fg-secondary">Page {page} of {Math.ceil(entity.references.length/size)}</span>{page*size<entity.references.length?<Link href={path+"?page="+(page+1)} className={nav}>Next<ChevronRight className="size-4 rtl:rotate-180" aria-hidden="true"/></Link>:<span/>}</nav>}
   {entity.unmappedReferences>0&&<details className="rounded-xl bg-md-surface-container p-3"><summary className="min-h-11 cursor-pointer text-sm font-medium">{entity.unmappedReferences} source references could not be anchored</summary><p className="text-xs text-fg-secondary">Edition differences, ambiguous numbers or missing canonical verses were not linked.</p><p className="text-sm [overflow-wrap:anywhere]">{entity.unmappedSourceReferences.map(researchReferenceLabel).join(" · ")}</p></details>}
  </section>
  <footer className="grid gap-1 border-t border-border-subtle pt-3 text-xs text-fg-secondary"><p>Adapted from <a href={sources.step.url} target="_blank" rel="noreferrer" className="text-md-primary underline">STEPBible TIPNR</a> — {sources.step.attribution}, CC BY 4.0. Source assertions are not independent historical proof.</p>{geo&&<p>Place crosswalk: <a href={sources.geography.url} target="_blank" rel="noreferrer" className="text-md-primary underline">OpenBible.info</a>, CC BY 4.0; eligible point coordinates from <a href={sources.coordinates.url} target="_blank" rel="noreferrer" className="text-md-primary underline">Wikidata structured data</a>, CC0.</p>}</footer>
 </main>;
}
export default function Page(props:Props){return <Suspense fallback={<main aria-busy="true" className="mx-auto grid w-full max-w-4xl gap-4 p-4"><Skeleton className="h-10 w-56"/><Skeleton className="h-44 w-full"/></main>}><Content {...props}/></Suspense>;}
