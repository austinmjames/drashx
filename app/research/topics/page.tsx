import { pageFrame } from "@/app/components/page-frame";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";
import { SearchField } from "@/app/components/search-field";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { actionButtonClass } from "@/app/components/action-button";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { semanticIcons } from "@/app/components/semantic-icons";
import type { Topic } from "@/lib/related-passages";
import { topicDirectory, topicDirectoryIds } from "@/lib/topic-directory";
import { searchTopics } from "@/lib/related-passages-server";

export const metadata: Metadata = noindexPublicMetadata("Topics · DrashX", "Explore Scripture topics and associated passages.", "/research/topics");
type Props = { searchParams: Promise<{ q?: string | string[]; group?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return <main className={pageFrame()}>
    <PageHeader title="Topics" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={<div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-64 w-full" /></div>}><Topics searchParams={searchParams} /></Suspense>
  </main>;
}
function TopicRows({ topics, group, query }: {topics:readonly Topic[];group?:string;query?:string}) {
  const Chevron = semanticIcons.drillDown;
  return <ul aria-label={query?"Matching topics":"Topics in this subject"} className="min-w-0 divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
    {topics.map(topic=><li key={topic.id} className="min-w-0">
      <Link data-topic-row href={{pathname:`/research/topics/${topic.id}`, query:query?{q:query}:group?{group}:undefined}} prefetch={false}
        className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="min-w-0 flex-1 wrap-anywhere font-medium">{topic.label}</span>
        <span className="shrink-0 text-xs text-fg-secondary tabular-nums">{topic.passages.length} {topic.passages.length===1?"passage":"passages"}</span>
        <Chevron aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </Link>
    </li>)}
  </ul>;
}
async function Topics({ searchParams }: Props) {
  const { q,group } = await searchParams, query = typeof q === "string" ? q.trim().slice(0,100) : "", topics = searchTopics(query);
  const selected = typeof group==="string" && topicDirectoryIds.includes(group) ? group : null;
  return <>
    <Form key={query} action="/research/topics" role="search" aria-label="Topics" className="min-w-0">
      <SearchField name="q" label="Find a topic" defaultValue={query} />
    </Form>
    {query ? <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3">
        <p role="status" className="min-w-0 text-sm text-fg-secondary">{topics.length ? `${topics.length} ${topics.length === 1 ? "topic" : "topics"}` : "No matching topic. Try another word."}</p>
        <Link href="/research/topics" className={actionButtonClass("quiet")}>Clear search</Link>
      </div>
      {topics.length > 0 && <TopicRows topics={topics} query={query}/>}
    </> : <section aria-label="Browse topics by subject" className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-fg-secondary">Browse by subject</h2>
        <p className="text-xs text-fg-secondary">{topics.length} topics</p>
      </div>
      <div className="grid min-w-0 gap-2">
        {topicDirectory(topics).map(category=><details key={category.id} data-topic-group={category.id} open={selected===category.id||undefined} className="min-w-0 rounded-xl bg-md-surface-container px-3">
          <DisclosureSummary className="min-h-12">
            <span className="flex min-w-0 items-center justify-between gap-3">
              <span className="wrap-anywhere">{category.label}</span>
              <span className="shrink-0 text-xs font-normal text-fg-secondary tabular-nums">{category.topics.length} topics</span>
            </span>
          </DisclosureSummary>
          <div className="min-w-0 pb-2"><TopicRows topics={category.topics} group={category.id}/></div>
        </details>)}
      </div>
    </section>}
  </>;
}
