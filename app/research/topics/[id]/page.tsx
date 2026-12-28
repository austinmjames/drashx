import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PassageList } from "../../passage-list";
import { TopicSource } from "../topic-source";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { topicDirectoryBack } from "@/lib/topic-directory";
import { parseSpan } from "@/lib/related-passages";
import { findTopic } from "@/lib/related-passages-server";


type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string | string[]; group?: string | string[] }> };
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const topic=findTopic((await params).id);
 if(!topic)return unavailablePublicMetadata("Topic unavailable · DrashX");
 return noindexPublicMetadata(topic.label+" · DrashX","Explore Scripture passages about "+topic.label+".","/research/topics/"+encodeURIComponent(topic.id));
}

export default function Page({ params, searchParams }: Props) {
  return <main className={pageFrame()}>
    <Suspense fallback={<div aria-busy="true" className="grid gap-4"><Skeleton className="h-11 w-48" /><Skeleton className="h-96 w-full" /></div>}><Topic params={params} searchParams={searchParams} /></Suspense>
  </main>;
}
async function Topic({ params,searchParams }: Props) {
  const topic = findTopic((await params).id);
  if (!topic) notFound();
  const { readerNaming } = await loadAccountShell();
  const {q,group}=await searchParams;
  return <>
    <PageHeader title={topic.label} back={{ href: topicDirectoryBack(q,group), label: "Back to Topics" }} />
    <PassageList label={`Verses about ${topic.label.toLowerCase()}`} naming={readerNaming} passages={topic.passages.flatMap(text => parseSpan(text) ?? [])} />
    <TopicSource />
  </>;
}
