import {countFeatureUse} from "@/lib/feature-use-server";
import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata } from "@/lib/public-page-metadata";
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
import { filterTopicPassages, topicDirectory, topicDirectoryIds, topicDirectoryBack } from "@/lib/topic-directory";
import { searchTopics } from "@/lib/related-passages-server";
import { CollectionFilter } from "../collection-filter";
import { loadOpeningTradition } from "@/lib/timeline-religion-server";
import { collectionForTradition, hasRelatedCollectionData, parseRelatedCollection, relatedCollectionLabel, relatedTraditions, type RelatedCollection } from "@/lib/related-passage-collection";

export const metadata: Metadata = publicMetadata("Bible verses by topic · DrashX", "Browse Scripture passages by subject, from faith and prayer to justice, grief and wisdom.", "/research/topics");
type Props = { searchParams: Promise<{ q?: string | string[]; group?: string | string[]; collection?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return <main className={pageFrame()}>
    <PageHeader title="Topics" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={<div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-64 w-full" /></div>}><Topics searchParams={searchParams} /></Suspense>
  </main>;
}
function TopicRows({ topics, group, query, collection }: {topics:readonly Topic[];group?:string;query?:string;collection:RelatedCollection|null}) {
  const Chevron = semanticIcons.drillDown;
  return <ul aria-label={query?"Matching topics":"Topics in this subject"} className="min-w-0 divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
    {topics.map(topic=><li key={topic.id} className="min-w-0">
      <Link data-topic-row href={{pathname:`/research/topics/${topic.id}`, query:{...(query?{q:query}:group?{group}:{}),...(collection?{collection}:{})}}} prefetch={false}
        className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="min-w-0 flex-1 wrap-anywhere font-medium">{topic.label}</span>
        <span className="shrink-0 text-xs text-fg-secondary tabular-nums">{topic.passages.length} {topic.passages.length===1?"passage":"passages"}</span>
        <Chevron aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180"/>
      </Link>
    </li>)}
  </ul>;
}
async function Topics({ searchParams }: Props) {
  const { q,group,collection:rawCollection } = await searchParams, query = typeof q === "string" ? q.trim().slice(0,100) : "";
  const explicit=parseRelatedCollection(rawCollection);
  await countFeatureUse("research");
  const collection=explicit??collectionForTradition(await loadOpeningTradition(relatedTraditions));
  const topics=searchTopics(query).map(topic=>filterTopicPassages(topic,collection)).filter(topic=>topic.passages.length);
  const empty=hasRelatedCollectionData(collection)?"No matching topic. Try another word.":`Topic links for ${relatedCollectionLabel(collection)} have not been added yet.`;
  const selected = typeof group==="string" && topicDirectoryIds.includes(group) ? group : null;
  return <>
    <div className="flex min-w-0 items-center gap-1"><Form key={query} action="/research/topics" role="search" aria-label="Topics" className="min-w-0 flex-1">
      {explicit&&<input type="hidden" name="collection" value={explicit}/>}
      <SearchField name="q" label="Find a topic" defaultValue={query} />
    </Form><CollectionFilter label="topics" path="/research/topics" collection={collection} explicit={explicit} query={query?{q:query}:selected?{group:selected}:{}}/></div>
    {query ? <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3">
        <p role="status" className="min-w-0 text-sm text-fg-secondary">{topics.length ? `${topics.length} ${topics.length === 1 ? "topic" : "topics"}` : <>{empty}{collection!=="all"&&<> <Link className="underline" href={topicDirectoryBack(query,undefined,"all")}>Show all collections</Link>.</>}</>}</p>
        <Link href={topicDirectoryBack(undefined,undefined,explicit)} className={actionButtonClass("quiet")}>Clear search</Link>
      </div>
      {topics.length > 0 && <TopicRows topics={topics} query={query} collection={explicit}/>}
    </> : <section aria-label="Browse topics by subject" className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium text-fg-secondary">Browse by subject</h2>
        <p className="text-xs text-fg-secondary">{topics.length} topics</p>
      </div>
      <div className="grid min-w-0 gap-2">
        {!topics.length&&<p role="status" className="text-sm text-fg-secondary">{empty} <Link className="underline" href={topicDirectoryBack(q,group,"all")}>Show all collections</Link>.</p>}
        {topicDirectory(topics).map(category=><details key={category.id} data-topic-group={category.id} open={selected===category.id||undefined} className="min-w-0 rounded-xl bg-md-surface-container px-3">
          <DisclosureSummary className="min-h-12">
            <span className="flex min-w-0 items-center justify-between gap-3">
              <span className="wrap-anywhere">{category.label}</span>
              <span className="shrink-0 text-xs font-normal text-fg-secondary tabular-nums">{category.topics.length} topics</span>
            </span>
          </DisclosureSummary>
          <div className="min-w-0 pb-2"><TopicRows topics={category.topics} group={category.id} collection={explicit}/></div>
        </details>)}
      </div>
    </section>}
  </>;
}
