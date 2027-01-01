import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata, publicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PassageList } from "../../passage-list";
import { TopicSource } from "../topic-source";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { filterTopicPassages, topicDirectoryBack, topicDirectoryIds } from "@/lib/topic-directory";
import { parseSpan, spanLabel } from "@/lib/related-passages";
import { isIndexableResearch } from "@/lib/indexable-research";
import { findCatalogBook } from "@/lib/scripture";
import { findTopic } from "@/lib/related-passages-server";
import { CollectionFilter } from "../../collection-filter";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";
import { collectionForTradition, hasRelatedCollectionData, parseRelatedCollection, relatedCollectionLabel, relatedTraditions } from "@/lib/related-passage-collection";


type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string | string[]; group?: string | string[]; collection?: string | string[] }> };
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const topic=findTopic((await params).id);
 if(!topic)return unavailablePublicMetadata("Topic unavailable · DrashX");
 const path="/research/topics/"+encodeURIComponent(topic.id);
 if(isIndexableResearch(path)){
  const [first,second]=topic.passages.flatMap(text=>{const at=parseSpan(text),book=at&&findCatalogBook(at.osis);return at&&book?[spanLabel(at,book.title)]:[];});
  return publicMetadata("Bible verses about "+topic.label.toLowerCase()+" · DrashX",`Read ${topic.passages.length} Bible passages about ${topic.label.toLowerCase()}, including ${first} and ${second}.`,path);
 }
 return noindexPublicMetadata(topic.label+" · DrashX","Explore Scripture passages about "+topic.label+".",path);
}

export default function Page({ params, searchParams }: Props) {
  return <main className={pageFrame()}>
    <Suspense fallback={<div aria-busy="true" className="grid gap-4"><Skeleton className="h-11 w-48" /><Skeleton className="h-96 w-full" /></div>}><Topic params={params} searchParams={searchParams} /></Suspense>
  </main>;
}
async function Topic({ params,searchParams }: Props) {
  const topic = findTopic((await params).id);
  if (!topic) notFound();
  const {q,group,collection:rawCollection}=await searchParams;
  const explicit=parseRelatedCollection(rawCollection);
  await countFeatureUse("research");
  const [{readerNaming},tradition]=await Promise.all([loadAccountShell(),explicit?Promise.resolve(""):loadOpeningTradition(relatedTraditions)]);
  const collection=explicit??collectionForTradition(tradition), filtered=filterTopicPassages(topic,collection);
  const query:Record<string,string>={};
  if(typeof q==="string"&&q.trim())query.q=q.trim().slice(0,100);
  else if(typeof group==="string"&&topicDirectoryIds.includes(group))query.group=group;
  const path="/research/topics/"+encodeURIComponent(topic.id);
  return <>
    <PageHeader title={topic.label} back={{ href: topicDirectoryBack(q,group,explicit), label: "Back to Topics" }} actions={<CollectionFilter label="topic passages" path={path} query={query} collection={collection} explicit={explicit}/>}/>
    {filtered.passages.length ? <PassageList label={`Verses about ${topic.label.toLowerCase()}`} naming={readerNaming} passages={filtered.passages.flatMap(text => parseSpan(text) ?? [])} /> : <p role="status" className="text-sm text-fg-secondary">{hasRelatedCollectionData(collection)?`No verses on this topic in ${relatedCollectionLabel(collection)}.`:`Topic links for ${relatedCollectionLabel(collection)} have not been added yet.`} <Link className="underline" href={path+"?"+new URLSearchParams({...query,collection:"all"})}>Show all collections</Link>.</p>}
    <TopicSource />
  </>;
}
