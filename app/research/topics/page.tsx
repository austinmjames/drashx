import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { inputClass } from "@/app/components/form-field";
import { PageHeader } from "@/app/components/page-header";
import { ResearchSearchAction } from "@/app/components/research-search-action";
import { Skeleton } from "@/app/components/skeleton";
import { actionButtonClass } from "@/app/components/action-button";
import { searchTopics } from "@/lib/related-passages-server";
import { TopicSource } from "./topic-source";

export const metadata: Metadata = { title: "Topics · DrashX", robots: { index: false, follow: false } };
type Props = { searchParams: Promise<{ q?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return <main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 py-5 sm:px-6">
    <PageHeader title="Topics" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={<div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-64 w-full" /></div>}><Topics searchParams={searchParams} /></Suspense>
    <TopicSource />
  </main>;
}
async function Topics({ searchParams }: Props) {
  const { q } = await searchParams, query = typeof q === "string" ? q.trim() : "", topics = searchTopics(query);
  return <>
    <Form key={query} action="/research/topics" role="search" aria-label="Topics" className="flex min-w-0 items-center gap-2">
      <input className={`${inputClass} flex-1`} type="search" name="q" dir="auto" maxLength={100} autoComplete="off" aria-label="Find a topic" placeholder="Hope, forgiveness, שלום" defaultValue={query} />
      <ResearchSearchAction />
    </Form>
    {query && <p role="status" className="text-sm text-fg-secondary">{topics.length ? `${topics.length} ${topics.length === 1 ? "topic" : "topics"}` : "No matching topic. Try another word."}</p>}
    {topics.length > 0 && <ul aria-label="Topics" className="flex min-w-0 flex-wrap gap-2">{topics.map(topic => <li key={topic.id}><Link href={`/research/topics/${topic.id}`} prefetch={false} className={actionButtonClass("tonal")}>{topic.label}</Link></li>)}</ul>}
  </>;
}
