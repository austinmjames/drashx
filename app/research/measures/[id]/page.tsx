import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PassageList } from "@/app/research/passage-list";
import { pageFrame } from "@/app/components/page-frame";
import { PageHeader } from "@/app/components/page-header";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { basisLabels, findMeasure, measureGroups, measureHref, measureSources, measureSpan } from "@/lib/ancient-measures";
import { sizeIsMetric, ukEquivalent, usEquivalent } from "@/lib/measure-equivalents";
import { MeasureDrawing } from "../measure-drawing";
import { noindexPublicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string | string[]; group?: string | string[] }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const entry = findMeasure((await params).id);
  return entry ? noindexPublicMetadata(`${entry.name} · DrashX`, `${entry.name}: ${entry.size}. ${entry.text}`.slice(0, 200), measureHref(entry.id)) : unavailablePublicMetadata("Entry unavailable · DrashX");
}
export default function Page(props: Props) {
  return <main className={pageFrame()}>
    <Suspense fallback={<div aria-busy="true" className="grid gap-4"><Skeleton className="h-11 w-48" /><Skeleton className="h-96 w-full" /></div>}><Measure {...props} /></Suspense>
  </main>;
}

const outside = "underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring";
async function Measure({ params, searchParams }: Props) {
  const entry = findMeasure((await params).id);
  if (!entry) notFound();
  const [{ q, group }, { readerNaming }] = await Promise.all([searchParams, loadAccountShell()]);
  const back = typeof q === "string" && q.trim() ? `?q=${encodeURIComponent(q.trim().slice(0, 100))}`
    : typeof group === "string" && measureGroups.some(item => item.id === group) ? `?group=${group}` : "";
  const us = usEquivalent(entry.range), uk = ukEquivalent(entry.range);
  const facts = [
    ...(sizeIsMetric(entry) ? [] : [[entry.kind === "month" ? "Season" : entry.basis === "calendar" ? "When" : "Size", entry.size]]),
    ...(us && uk ? [["US", us], ["UK and metric", uk]] : []),
    ...(entry.relation && entry.relation !== entry.size ? [["Equals", entry.relation]] : []),
    ["Basis", basisLabels[entry.basis]], ["Period", entry.period], ["Place", entry.region],
  ];
  return <>
    <PageHeader title={entry.name} back={{ href: `/research/measures${back}`, label: "Back to Weights, money and calendar" }} />
    {entry.forms.length > 0 && <p className="flex flex-wrap gap-x-4 gap-y-1 text-lg">{entry.forms.map(form => <bdi key={form.text} lang={form.lang} dir={form.lang === "grc" ? "ltr" : "rtl"}>{form.text}</bdi>)}</p>}
    <p className="max-w-prose leading-relaxed">{entry.text}</p>
    <MeasureDrawing entry={entry} />
    <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 rounded-2xl bg-md-surface-container p-4 text-sm">
      {facts.map(([label, value]) => <div key={label} className="contents"><dt className="text-fg-secondary">{label}</dt><dd className="wrap-anywhere">{value}</dd></div>)}
    </dl>
    <section aria-labelledby="passages" className="grid min-w-0 gap-2">
      <h2 id="passages" className="text-sm font-medium text-fg-secondary">Passages</h2>
      <PassageList label={`Passages for ${entry.name}`} naming={readerNaming} passages={entry.refs.flatMap(ref => measureSpan(ref) ?? [])} />
    </section>
    {entry.quotes.length + entry.notes.length > 0 && <section aria-labelledby="sources" className="grid min-w-0 gap-2">
      <h2 id="sources" className="text-sm font-medium text-fg-secondary">Sources</h2>
      <ul className="grid min-w-0 gap-3 text-sm leading-relaxed">
        {entry.quotes.map(quote => { const source = measureSources[quote.source]; return <li key={quote.text}>
          <q>{quote.text}</q> <a className={outside} href={source.url} target="_blank" rel="noreferrer">{source.title}</a> ({source.year}), “{quote.article}”
        </li>; })}
        {entry.notes.map(note => <li key={note.url}>{note.text} <a className={outside} href={note.url} target="_blank" rel="noreferrer">{note.source}</a></li>)}
      </ul>
    </section>}
  </>;
}
