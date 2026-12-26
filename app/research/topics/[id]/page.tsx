import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PassageList } from "../../passage-list";
import { TopicSource } from "../topic-source";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { parseSpan } from "@/lib/related-passages";
import { findTopic } from "@/lib/related-passages-server";


type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({params}:Props):Promise<Metadata>{
 const topic=findTopic((await params).id);
 if(!topic)return unavailablePublicMetadata("Topic unavailable · DrashX");
 return noindexPublicMetadata(topic.label+" · DrashX","Explore Scripture passages about "+topic.label+".","/research/topics/"+encodeURIComponent(topic.id));
}

export default function Page({ params }: Props) {
  return <main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 py-5 sm:px-6">
    <Suspense fallback={<div aria-busy="true" className="grid gap-4"><Skeleton className="h-11 w-48" /><Skeleton className="h-96 w-full" /></div>}><Topic params={params} /></Suspense>
  </main>;
}
async function Topic({ params }: Props) {
  const topic = findTopic((await params).id);
  if (!topic) notFound();
  const { readerNaming } = await loadAccountShell();
  return <>
    <PageHeader title={topic.label} back={{ href: "/research/topics", label: "Back to Topics" }} />
    <PassageList label={`Verses about ${topic.label.toLowerCase()}`} naming={readerNaming} passages={topic.passages.flatMap(text => parseSpan(text) ?? [])} />
    <TopicSource />
  </>;
}
