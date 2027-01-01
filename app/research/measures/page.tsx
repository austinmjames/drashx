import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { SearchField } from "@/app/components/search-field";
import { semanticIcons } from "@/app/components/semantic-icons";
import { Skeleton } from "@/app/components/skeleton";
import { ancientMeasures, measureGroups, measureHref, searchMeasures, type AncientMeasure } from "@/lib/ancient-measures";
import { noindexPublicMetadata } from "@/lib/public-page-metadata";

export const metadata: Metadata = noindexPublicMetadata("Weights, money and calendar · DrashX", "What the weights, coins, measures, months and festivals in Scripture mean.", "/research/measures");
type Props = { searchParams: Promise<{ q?: string | string[]; group?: string | string[] }> };

export default function Page({ searchParams }: Props) {
  return <main className={pageFrame()}>
    <PageHeader title="Weights, money and calendar" back={{ href: "/research/resources", label: "Back to Resources" }} />
    <Suspense fallback={<div aria-busy="true" className="grid gap-3"><Skeleton className="h-11 w-full" /><Skeleton className="h-96 w-full" /></div>}><Measures searchParams={searchParams} /></Suspense>
  </main>;
}

function Rows({ entries, label, query }: { entries: readonly AncientMeasure[]; label: string; query: Record<string, string> }) {
  const Chevron = semanticIcons.drillDown;
  return <ul aria-label={label} className="min-w-0 divide-y divide-border-subtle rounded-xl bg-md-surface-container p-1">
    {entries.map(entry => <li key={entry.id} className="min-w-0">
      <Link data-measure-row={entry.id} href={{ pathname: measureHref(entry.id), query }} prefetch={false} className="flex min-h-12 min-w-0 items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring">
        <span className="min-w-0 flex-1 wrap-anywhere font-medium">{entry.name}</span>
        <span className="min-w-0 max-w-1/2 text-end text-xs text-fg-secondary tabular-nums">{entry.size}</span>
        <Chevron aria-hidden="true" className="size-4 shrink-0 text-fg-secondary rtl:rotate-180" />
      </Link>
    </li>)}
  </ul>;
}

async function Measures({ searchParams }: Props) {
  const { q, group } = await searchParams, query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const found = query ? searchMeasures(query) : [];
  return <>
    <Form key={query} action="/research/measures" role="search" aria-label="Weights, money and calendar" className="min-w-0">
      <SearchField name="q" label="Find a unit, coin or month" defaultValue={query} />
    </Form>
    {query ? <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3">
        <p role="status" className="min-w-0 text-sm text-fg-secondary">{found.length ? `${found.length} ${found.length === 1 ? "entry" : "entries"}` : "No matching entry. Try another word."}</p>
        <Link href="/research/measures" className={actionButtonClass("quiet")}>Clear search</Link>
      </div>
      {found.length > 0 && <Rows entries={found} label="Matching entries" query={{ q: query }} />}
    </> : <div className="grid min-w-0 gap-2">
      {measureGroups.map(({ id, label, kinds }) => {
        const entries = ancientMeasures.filter(entry => kinds.includes(entry.kind));
        return <details key={id} data-measure-group={id} open={group === id || undefined} className="min-w-0 rounded-xl bg-md-surface-container px-3">
          <DisclosureSummary className="min-h-12"><span className="flex min-w-0 items-center justify-between gap-3">
            <span className="wrap-anywhere">{label}</span>
            <span className="shrink-0 text-xs font-normal text-fg-secondary tabular-nums">{entries.length}</span>
          </span></DisclosureSummary>
          <div className="min-w-0 pb-2"><Rows entries={entries} label={label} query={{ group: id }} /></div>
        </details>;
      })}
    </div>}
  </>;
}
